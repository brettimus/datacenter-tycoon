// Datacenter Tycoon — Hand-authored WebAudio SFX & Jazzy Chip Lounge Music
// Zero dependencies. Both SFX and Music are opt-in by UI, unlock on user gesture,
// stop cleanly when hidden or disabled, use smooth volume ramps, and prevent runaway timers.

type WebAudioWindow = typeof globalThis & {
  webkitAudioContext?: typeof AudioContext;
};

interface ActiveVoice {
  stop: (fadeSec?: number) => void;
}

interface ChordSpec {
  root: number;
  walk: readonly [number, number, number, number];
  voicing: readonly number[];
  pad: readonly number[];
}

interface MelodyStep {
  step: number; // 0..7 eighth-note slot in bar
  midi: number;
  durSteps: number; // duration in eighth-note steps
  vel?: number;
  grace?: number; // optional quick grace note semitone offset
}

interface BarSpec {
  chords: readonly [ChordSpec] | readonly [ChordSpec, ChordSpec]; // 1 full-bar or 2 half-bar chords
  lead?: readonly MelodyStep[];
  vibe?: readonly MelodyStep[];
  compStyle: 'sparse' | 'bossa' | 'swing' | 'arp' | 'hold';
  drumStyle: 'intro' | 'groove' | 'bridge' | 'full' | 'breakdown' | 'outro';
  padLevel: number; // 0..1
  bassStyle: 'walk' | 'twoFeel' | 'pedal' | 'sparse';
}

// ============================================================================
// Constants & Tuning
// ============================================================================

const MASTER_GAIN = 0.85;
const SFX_BUS_GAIN = 0.38;
const MUSIC_BUS_GAIN = 0.25;

const BPM = 94;
const BEAT_SEC = 60 / BPM;
const SWING_RATIO = 0.59; // Warm, relaxed lounge swing on 8th notes
const STEPS_PER_BAR = 8; // 8th-note grid per 4/4 bar

const SCHEDULE_AHEAD_SEC = 0.14;
const SCHEDULER_INTERVAL_MS = 45;
const MAX_STEPS_PER_TICK = 8;

const MAX_ACTIVE_SFX = 16;
const SFX_MIN_INTERVAL_MS = 28;
const UNLOCK_SFX_GRACE_MS = 220;

const UNLOCK_EVENTS: readonly (keyof WindowEventMap)[] = [
  'pointerdown',
  'click',
  'keydown',
  'touchstart',
];

// ============================================================================
// Module State
// ============================================================================

let audioEnabled = false;
let musicEnabled = false;

let ctx: AudioContext | null = null;
let masterBus: GainNode | null = null;
let sfxBus: GainNode | null = null;
let musicBus: GainNode | null = null;
let sfxVerbSend: GainNode | null = null;
let musicVerbSend: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

// Custom warm PeriodicWaves (created once per AudioContext)
let epWave: PeriodicWave | null = null;
let chipLeadWave: PeriodicWave | null = null;
let bassWave: PeriodicWave | null = null;
let padWave: PeriodicWave | null = null;
let vibeWave: PeriodicWave | null = null;

// Lifecycle & timers
let lifecycleBound = false;
let unlockBound = false;
let schedulerTimer: ReturnType<typeof setTimeout> | null = null;
let musicStopTimer: ReturnType<typeof setTimeout> | null = null;
let sfxStopTimer: ReturnType<typeof setTimeout> | null = null;
let suspendTimer: ReturnType<typeof setTimeout> | null = null;

// Music transport state
let musicGeneration = 0;
let musicRunning = false;
let currentBar = 0;
let currentStep = 0;
let loopCount = 0;
let nextStepTime = 0;

// Voice tracking & rate-limiting
const activeMusicVoices = new Set<ActiveVoice>();
const activeSfxVoices = new Set<ActiveVoice>();
const lastSfxTime = new Map<string, number>();

// ============================================================================
// Math & Utility Helpers
// ============================================================================

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function stepDurationSec(stepInBar: number): number {
  // Swung 8th notes: even slots slightly longer, odd slots slightly shorter
  return stepInBar % 2 === 0 ? BEAT_SEC * SWING_RATIO : BEAT_SEC * (1 - SWING_RATIO);
}

function stepsToSec(startStep: number, count: number): number {
  let total = 0;
  for (let i = 0; i < count; i++) {
    total += stepDurationSec((startStep + i) % STEPS_PER_BAR);
  }
  return total;
}

function isPageHidden(): boolean {
  return typeof document !== 'undefined' && Boolean(document.hidden);
}

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof globalThis === 'undefined') return null;
  const w = globalThis as WebAudioWindow;
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function rampGain(param: AudioParam, target: number, durationSec: number, startTime?: number): void {
  if (!ctx) return;
  const now = startTime ?? ctx.currentTime;
  const safeDur = Math.max(0.004, durationSec);
  param.cancelScheduledValues(now);
  param.setValueAtTime(param.value, now);
  param.linearRampToValueAtTime(target, now + safeDur);
}

function clearTimer(handle: ReturnType<typeof setTimeout> | null): null {
  if (handle !== null) {
    clearTimeout(handle);
  }
  return null;
}

// Deterministic PRNG for warm noise & reverb impulse buffers
function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function trackVoice(
  bucket: Set<ActiveVoice>,
  voice: ActiveVoice,
  maxVoices?: number,
): ActiveVoice {
  if (maxVoices !== undefined && bucket.size >= maxVoices) {
    const oldest = bucket.values().next().value;
    if (oldest) {
      bucket.delete(oldest);
      oldest.stop(0.012);
    }
  }
  bucket.add(voice);
  return voice;
}

function stopVoices(bucket: Set<ActiveVoice>, fadeSec = 0.03): void {
  const snapshot = Array.from(bucket);
  bucket.clear();
  for (const voice of snapshot) {
    voice.stop(fadeSec);
  }
}

// ============================================================================
// AudioContext Initialization & Wave/Buffer Synthesis
// ============================================================================

function buildCustomWaves(audioCtx: AudioContext): void {
  // 1. Warm Rhodes / 16-bit Electric Piano: rich fundamental + warm 2nd/3rd + soft bell overtones
  epWave = audioCtx.createPeriodicWave(
    new Float32Array([0, 0, 0, 0, 0, 0, 0, 0]),
    new Float32Array([0, 1.0, 0.34, 0.14, 0.05, 0.035, 0.015, 0.008]),
  );

  // 2. Cozy Chip Lead: rounded ~30% pulse feel with gently rolled-off upper harmonics
  chipLeadWave = audioCtx.createPeriodicWave(
    new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    new Float32Array([0, 1.0, 0.52, 0.28, 0.08, 0.14, 0.06, 0.04, 0.015, 0.01]),
  );

  // 3. Rounded Upright / Chip Bass: strong warm fundamental + soft wood harmonics
  bassWave = audioCtx.createPeriodicWave(
    new Float32Array([0, 0, 0, 0, 0, 0]),
    new Float32Array([0, 1.0, 0.42, 0.16, 0.05, 0.02]),
  );

  // 4. Silky Organ / Lounge Pad
  padWave = audioCtx.createPeriodicWave(
    new Float32Array([0, 0, 0, 0, 0, 0, 0]),
    new Float32Array([0, 1.0, 0.48, 0.22, 0.14, 0.04, 0.02]),
  );

  // 5. Vibraphone / Soft Bell
  vibeWave = audioCtx.createPeriodicWave(
    new Float32Array([0, 0, 0, 0, 0, 0, 0, 0]),
    new Float32Array([0, 1.0, 0.08, 0.14, 0.22, 0.03, 0.02, 0.01]),
  );
}

function buildNoiseBuffer(audioCtx: AudioContext): AudioBuffer {
  const length = Math.floor(audioCtx.sampleRate * 2.0);
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  const rand = createSeededRandom(0x51a7c0de);
  // Subtle pink-ish tilt mixed with white for warm tactile percussion/brushes
  let b0 = 0;
  let b1 = 0;
  for (let i = 0; i < length; i++) {
    const white = rand() * 2 - 1;
    b0 = 0.86 * b0 + white * 0.14;
    b1 = 0.65 * b1 + white * 0.35;
    data[i] = Math.max(-1, Math.min(1, white * 0.55 + b1 * 0.3 + b0 * 0.15));
  }
  return buffer;
}

function buildLoungeImpulse(audioCtx: AudioContext): AudioBuffer {
  const duration = 0.92;
  const length = Math.floor(audioCtx.sampleRate * duration);
  const buffer = audioCtx.createBuffer(2, length, audioCtx.sampleRate);
  const rand = createSeededRandom(0xda7ace47);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // Soft pre-delay fade-in + warm exponential tail
      const attack = i < 420 ? i / 420 : 1;
      const decay = Math.pow(1 - t, 2.75);
      const sample = (rand() * 2 - 1) * attack * decay;
      // One-pole lowpass to keep reverb cozy and dark
      lp = lp * 0.72 + sample * 0.28;
      data[i] = lp * 0.45;
    }
  }
  return buffer;
}

function ensureContext(): AudioContext | null {
  if (ctx && ctx.state !== 'closed') return ctx;
  ctx = null;
  masterBus = null;
  sfxBus = null;
  musicBus = null;
  sfxVerbSend = null;
  musicVerbSend = null;
  noiseBuffer = null;

  const Ctor = getAudioContextCtor();
  if (!Ctor) return null;

  try {
    const audioCtx = new Ctor();
    const compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-10, audioCtx.currentTime);
    compressor.knee.setValueAtTime(14, audioCtx.currentTime);
    compressor.ratio.setValueAtTime(3.2, audioCtx.currentTime);
    compressor.attack.setValueAtTime(0.008, audioCtx.currentTime);
    compressor.release.setValueAtTime(0.16, audioCtx.currentTime);

    const mBus = audioCtx.createGain();
    mBus.gain.setValueAtTime(0, audioCtx.currentTime);

    const sBus = audioCtx.createGain();
    sBus.gain.setValueAtTime(0, audioCtx.currentTime);

    const muBus = audioCtx.createGain();
    muBus.gain.setValueAtTime(0, audioCtx.currentTime);

    // Separate convolvers sharing one impulse buffer so music & SFX buses fade wet + dry cleanly
    const impulse = buildLoungeImpulse(audioCtx);

    const musicVerb = audioCtx.createConvolver();
    musicVerb.buffer = impulse;
    const musicVerbFilter = audioCtx.createBiquadFilter();
    musicVerbFilter.type = 'lowpass';
    musicVerbFilter.frequency.setValueAtTime(2300, audioCtx.currentTime);
    const mVerbSend = audioCtx.createGain();
    mVerbSend.gain.setValueAtTime(0.24, audioCtx.currentTime);
    mVerbSend.connect(musicVerb);
    musicVerb.connect(musicVerbFilter);
    musicVerbFilter.connect(muBus);

    const sfxVerb = audioCtx.createConvolver();
    sfxVerb.buffer = impulse;
    const sfxVerbFilter = audioCtx.createBiquadFilter();
    sfxVerbFilter.type = 'lowpass';
    sfxVerbFilter.frequency.setValueAtTime(2800, audioCtx.currentTime);
    const sVerbSend = audioCtx.createGain();
    sVerbSend.gain.setValueAtTime(0.12, audioCtx.currentTime);
    sVerbSend.connect(sfxVerb);
    sfxVerb.connect(sfxVerbFilter);
    sfxVerbFilter.connect(sBus);

    sBus.connect(mBus);
    muBus.connect(mBus);
    mBus.connect(compressor);
    compressor.connect(audioCtx.destination);

    buildCustomWaves(audioCtx);
    noiseBuffer = buildNoiseBuffer(audioCtx);

    ctx = audioCtx;
    masterBus = mBus;
    sfxBus = sBus;
    musicBus = muBus;
    musicVerbSend = mVerbSend;
    sfxVerbSend = sVerbSend;

    return ctx;
  } catch {
    return null;
  }
}

// ============================================================================
// Unlock & Visibility Lifecycle
// ============================================================================

function bindLifecycleListeners(): void {
  if (lifecycleBound) return;
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', handlePageHide);
  }
  lifecycleBound = true;
}

function armUnlockListeners(): void {
  if (unlockBound || typeof window === 'undefined') return;
  for (const evt of UNLOCK_EVENTS) {
    window.addEventListener(evt, handleUserGestureUnlock, { capture: true, passive: true });
  }
  unlockBound = true;
}

function disarmUnlockListeners(): void {
  if (!unlockBound || typeof window === 'undefined') return;
  for (const evt of UNLOCK_EVENTS) {
    window.removeEventListener(evt, handleUserGestureUnlock, { capture: true });
  }
  unlockBound = false;
}

function handleUserGestureUnlock(): void {
  if (!audioEnabled && !musicEnabled) {
    disarmUnlockListeners();
    return;
  }
  if (isPageHidden()) return;
  attemptUnlockAndSync();
}

function handleVisibilityChange(): void {
  if (isPageHidden()) {
    haltAllForHideOrDisable();
  } else if (audioEnabled || musicEnabled) {
    attemptUnlockAndSync();
  }
}

function handlePageHide(): void {
  haltAllForHideOrDisable();
}

function haltAllForHideOrDisable(): void {
  musicGeneration++;
  musicRunning = false;
  schedulerTimer = clearTimer(schedulerTimer);
  musicStopTimer = clearTimer(musicStopTimer);
  sfxStopTimer = clearTimer(sfxStopTimer);
  suspendTimer = clearTimer(suspendTimer);

  if (!ctx || !masterBus || !sfxBus || !musicBus) return;

  const fadeSec = 0.035;
  rampGain(masterBus.gain, 0, fadeSec);
  rampGain(sfxBus.gain, 0, fadeSec);
  rampGain(musicBus.gain, 0, fadeSec);

  stopVoices(activeMusicVoices, fadeSec);
  stopVoices(activeSfxVoices, fadeSec);

  const localCtx = ctx;
  suspendTimer = setTimeout(() => {
    suspendTimer = null;
    if (!audioEnabled && !musicEnabled) {
      localCtx.suspend().catch(() => {});
    } else if (isPageHidden()) {
      localCtx.suspend().catch(() => {});
    }
  }, 55);
}

function syncBusesAndTransport(): void {
  if (!ctx || !masterBus || !sfxBus || !musicBus) return;
  if (isPageHidden() || (!audioEnabled && !musicEnabled)) return;
  if (ctx.state !== 'running') {
    armUnlockListeners();
    return;
  }

  disarmUnlockListeners();
  suspendTimer = clearTimer(suspendTimer);

  rampGain(masterBus.gain, MASTER_GAIN, 0.06);

  if (audioEnabled) {
    sfxStopTimer = clearTimer(sfxStopTimer);
    rampGain(sfxBus.gain, SFX_BUS_GAIN, 0.045);
  } else {
    rampGain(sfxBus.gain, 0, 0.035);
  }

  if (musicEnabled) {
    musicStopTimer = clearTimer(musicStopTimer);
    rampGain(musicBus.gain, MUSIC_BUS_GAIN, 0.28);
    if (!musicRunning) {
      startMusicScheduler();
    }
  } else {
    stopMusicEngine();
  }
}

function attemptUnlockAndSync(): void {
  if (!audioEnabled && !musicEnabled) return;
  if (isPageHidden()) return;

  const audioCtx = ensureContext();
  if (!audioCtx) return;

  if (audioCtx.state === 'running') {
    syncBusesAndTransport();
    return;
  }

  armUnlockListeners();

  try {
    const resumeResult = audioCtx.resume();
    if (resumeResult && typeof resumeResult.then === 'function') {
      resumeResult
        .then(() => {
          if (audioCtx === ctx && audioCtx.state === 'running') {
            syncBusesAndTransport();
          }
        })
        .catch(() => {
          // Stay armed for the next user click
          if (audioEnabled || musicEnabled) {
            armUnlockListeners();
          }
        });
    }
  } catch {
    if (audioEnabled || musicEnabled) {
      armUnlockListeners();
    }
  }
}

function scheduleSuspendIfIdle(): void {
  if (audioEnabled || musicEnabled) return;
  disarmUnlockListeners();
  if (!ctx || !masterBus) return;

  rampGain(masterBus.gain, 0, 0.06);
  suspendTimer = clearTimer(suspendTimer);
  const localCtx = ctx;
  suspendTimer = setTimeout(() => {
    suspendTimer = null;
    if (!audioEnabled && !musicEnabled) {
      localCtx.suspend().catch(() => {});
    }
  }, 140);
}

// ============================================================================
// Hand-Authored Tactile Retro Sound Effects
// ============================================================================

function playOscVoice(opts: {
  bucket: Set<ActiveVoice>;
  dest: AudioNode;
  verbDest?: AudioNode | null | undefined;
  verbGain?: number | undefined;
  type?: OscillatorType | undefined;
  wave?: PeriodicWave | null | undefined;
  freqStart: number;
  freqEnd?: number | undefined;
  freqRampType?: 'exp' | 'lin' | undefined;
  freqRampDur?: number | undefined;
  startTime: number;
  attack: number;
  hold?: number | undefined;
  release: number;
  gain: number;
  filterFreq?: number | undefined;
  filterEndFreq?: number | undefined;
  filterType?: BiquadFilterType | undefined;
  filterQ?: number | undefined;
  detuneCents?: number | undefined;
  vibratoHz?: number | undefined;
  vibratoCents?: number | undefined;
  vibratoDelay?: number | undefined;
}): void {
  if (!ctx) return;
  const audioCtx = ctx;

  const osc = audioCtx.createOscillator();
  if (opts.wave) {
    osc.setPeriodicWave(opts.wave);
  } else {
    osc.type = opts.type ?? 'triangle';
  }

  const t0 = opts.startTime;
  const attack = Math.max(0.003, opts.attack);
  const hold = Math.max(0, opts.hold ?? 0);
  const release = Math.max(0.01, opts.release);
  const endTime = t0 + attack + hold + release;

  osc.frequency.setValueAtTime(Math.max(20, opts.freqStart), t0);
  if (opts.freqEnd !== undefined) {
    const fDur = Math.max(0.005, opts.freqRampDur ?? attack + hold + release);
    if (opts.freqRampType === 'lin') {
      osc.frequency.linearRampToValueAtTime(Math.max(20, opts.freqEnd), t0 + fDur);
    } else {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), t0 + fDur);
    }
  }
  if (opts.detuneCents) {
    osc.detune.setValueAtTime(opts.detuneCents, t0);
  }

  let lfo: OscillatorNode | null = null;
  let lfoGain: GainNode | null = null;
  if (opts.vibratoHz && opts.vibratoCents) {
    lfo = audioCtx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(opts.vibratoHz, t0);
    lfoGain = audioCtx.createGain();
    const vibStart = t0 + (opts.vibratoDelay ?? 0.12);
    lfoGain.gain.setValueAtTime(0, t0);
    lfoGain.gain.setValueAtTime(0, vibStart);
    lfoGain.gain.linearRampToValueAtTime(opts.vibratoCents, vibStart + 0.14);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.detune);
    lfo.start(t0);
    lfo.stop(endTime + 0.03);
  }

  const safeGain = Math.max(0.0002, opts.gain);
  const env = audioCtx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(safeGain, t0 + attack);
  if (hold > 0) {
    env.gain.setValueAtTime(safeGain, t0 + attack + hold);
  }
  env.gain.exponentialRampToValueAtTime(0.0001, endTime);

  let tailNode: AudioNode = osc;
  let filter: BiquadFilterNode | null = null;
  if (opts.filterFreq !== undefined) {
    filter = audioCtx.createBiquadFilter();
    filter.type = opts.filterType ?? 'lowpass';
    filter.frequency.setValueAtTime(Math.max(40, opts.filterFreq), t0);
    if (opts.filterEndFreq !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.filterEndFreq), endTime);
    }
    if (opts.filterQ !== undefined) {
      filter.Q.setValueAtTime(opts.filterQ, t0);
    }
    tailNode.connect(filter);
    tailNode = filter;
  }

  tailNode.connect(env);
  env.connect(opts.dest);

  let sendNode: GainNode | null = null;
  if (opts.verbDest && opts.verbGain && opts.verbGain > 0) {
    sendNode = audioCtx.createGain();
    sendNode.gain.setValueAtTime(opts.verbGain, t0);
    env.connect(sendNode);
    sendNode.connect(opts.verbDest);
  }

  let stopped = false;
  const voice: ActiveVoice = {
    stop(fadeSec = 0.025) {
      if (stopped) return;
      stopped = true;
      const now = audioCtx.currentTime;
      try {
        rampGain(env.gain, 0.0001, fadeSec, now);
        const stopAt = Math.max(t0 + 0.001, now + fadeSec + 0.01);
        osc.stop(stopAt);
        lfo?.stop(stopAt);
      } catch {
        // Already stopped
      }
    },
  };

  const maxBucket = opts.bucket === activeSfxVoices ? MAX_ACTIVE_SFX : undefined;
  trackVoice(opts.bucket, voice, maxBucket);

  osc.onended = () => {
    stopped = true;
    opts.bucket.delete(voice);
    osc.disconnect();
    filter?.disconnect();
    env.disconnect();
    sendNode?.disconnect();
    lfo?.disconnect();
    lfoGain?.disconnect();
  };

  osc.start(t0);
  osc.stop(endTime + 0.025);
}

function playNoiseVoice(opts: {
  bucket: Set<ActiveVoice>;
  dest: AudioNode;
  startTime: number;
  attack: number;
  release: number;
  gain: number;
  filterType: BiquadFilterType;
  filterFreq: number;
  filterEndFreq?: number;
  filterQ?: number;
  offsetSec?: number;
}): void {
  if (!ctx || !noiseBuffer) return;
  const audioCtx = ctx;

  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;

  const t0 = opts.startTime;
  const attack = Math.max(0.002, opts.attack);
  const release = Math.max(0.008, opts.release);
  const endTime = t0 + attack + release;

  const filter = audioCtx.createBiquadFilter();
  filter.type = opts.filterType;
  filter.frequency.setValueAtTime(opts.filterFreq, t0);
  if (opts.filterEndFreq !== undefined) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, opts.filterEndFreq), endTime);
  }
  if (opts.filterQ !== undefined) {
    filter.Q.setValueAtTime(opts.filterQ, t0);
  }

  const safeGain = Math.max(0.0002, opts.gain);
  const env = audioCtx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(safeGain, t0 + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, endTime);

  src.connect(filter);
  filter.connect(env);
  env.connect(opts.dest);

  let stopped = false;
  const voice: ActiveVoice = {
    stop(fadeSec = 0.02) {
      if (stopped) return;
      stopped = true;
      const now = audioCtx.currentTime;
      try {
        rampGain(env.gain, 0.0001, fadeSec, now);
        const stopAt = Math.max(t0 + 0.001, now + fadeSec + 0.01);
        src.stop(stopAt);
      } catch {
        // Already stopped
      }
    },
  };

  const maxBucket = opts.bucket === activeSfxVoices ? MAX_ACTIVE_SFX : undefined;
  trackVoice(opts.bucket, voice, maxBucket);

  src.onended = () => {
    stopped = true;
    opts.bucket.delete(voice);
    src.disconnect();
    filter.disconnect();
    env.disconnect();
  };

  const offset = (opts.offsetSec ?? Math.random() * 1.5) % Math.max(0.1, noiseBuffer.duration - 0.1);
  src.start(t0, offset);
  src.stop(endTime + 0.02);
}

function triggerSfx(name: string): void {
  if (!ctx || !sfxBus) return;
  const t = ctx.currentTime + 0.004;
  // Tiny organic pitch variance so repeated clicks/builds feel tactile and alive
  const jitter = 1 + (Math.random() - 0.5) * 0.04;

  switch (name) {
    case 'click': {
      // Crisp mechanical micro-switch / keycap tap
      playNoiseVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        startTime: t,
        attack: 0.002,
        release: 0.018,
        gain: 0.24,
        filterType: 'bandpass',
        filterFreq: 2500 * jitter,
        filterQ: 1.8,
      });
      playOscVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        type: 'triangle',
        freqStart: 780 * jitter,
        freqEnd: 340 * jitter,
        freqRampDur: 0.026,
        startTime: t,
        attack: 0.002,
        release: 0.028,
        gain: 0.22,
        filterFreq: 3200,
      });
      break;
    }

    case 'launch': {
      for (let i = 0; i < 6; i++) {
        playNoiseVoice({
          bucket: activeSfxVoices, dest: sfxBus, startTime: t + i * 0.39,
          attack: 0.27, release: 0.62, gain: 0.42 - 0.045 * i,
          filterType: 'lowpass', filterFreq: 740 + 125 * i, filterQ: 0.9,
        });
        playOscVoice({
          bucket: activeSfxVoices, dest: sfxBus, startTime: t + i * 0.39,
          type: 'triangle', freqStart: 52 + i * 12, freqEnd: 84 + 18 * i,
          freqRampDur: 0.61, attack: 0.22, release: 0.53, gain: 0.14 - 0.018 * i,
        });
      }
      break;
    }
    case 'build': {
      // Weighty server-rack placement thump + mechanical latch + uplifting retro lock-in fifth
      playOscVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        type: 'sine',
        freqStart: 165 * jitter,
        freqEnd: 56,
        freqRampDur: 0.095,
        startTime: t,
        attack: 0.004,
        release: 0.105,
        gain: 0.36,
      });
      playNoiseVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        startTime: t + 0.015,
        attack: 0.003,
        release: 0.042,
        gain: 0.2,
        filterType: 'bandpass',
        filterFreq: 1650 * jitter,
        filterQ: 1.4,
      });
      playOscVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        verbDest: sfxVerbSend,
        verbGain: 0.2,
        wave: chipLeadWave,
        freqStart: midiToFreq(67), // G4
        startTime: t + 0.032,
        attack: 0.005,
        hold: 0.025,
        release: 0.075,
        gain: 0.16,
        filterFreq: 2100,
      });
      playOscVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        verbDest: sfxVerbSend,
        verbGain: 0.22,
        wave: chipLeadWave,
        freqStart: midiToFreq(74), // D5
        startTime: t + 0.088,
        attack: 0.005,
        hold: 0.03,
        release: 0.13,
        gain: 0.18,
        filterFreq: 2400,
      });
      break;
    }

    case 'remove': {
      // Tactile unbolt + descending deconstruct pop
      playNoiseVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        startTime: t,
        attack: 0.004,
        release: 0.095,
        gain: 0.18,
        filterType: 'bandpass',
        filterFreq: 1500,
        filterEndFreq: 360,
        filterQ: 1.3,
      });
      playOscVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        type: 'triangle',
        freqStart: 420 * jitter,
        freqEnd: 155,
        freqRampDur: 0.11,
        startTime: t,
        attack: 0.004,
        release: 0.115,
        gain: 0.25,
        filterFreq: 1600,
      });
      playOscVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        wave: epWave,
        freqStart: 220,
        freqEnd: 120,
        freqRampDur: 0.06,
        startTime: t + 0.055,
        attack: 0.004,
        release: 0.065,
        gain: 0.14,
        filterFreq: 900,
      });
      break;
    }

    case 'success': {
      // Warm celebratory Fmaj9 retro arpeggio chime
      const notes = [65, 69, 72, 76, 79]; // F4, A4, C5, E5, G5
      notes.forEach((midi, idx) => {
        const start = t + idx * 0.056;
        const isLast = idx === notes.length - 1;
        playOscVoice({
          bucket: activeSfxVoices,
          dest: sfxBus!,
          verbDest: sfxVerbSend,
          verbGain: isLast ? 0.42 : 0.26,
          wave: vibeWave,
          freqStart: midiToFreq(midi),
          startTime: start,
          attack: 0.006,
          hold: isLast ? 0.06 : 0.015,
          release: isLast ? 0.36 : 0.18,
          gain: isLast ? 0.22 : 0.17,
          filterFreq: 3400,
        });
        if (isLast) {
          playOscVoice({
            bucket: activeSfxVoices,
            dest: sfxBus!,
            verbDest: sfxVerbSend,
            verbGain: 0.35,
            wave: chipLeadWave,
            freqStart: midiToFreq(midi + 12),
            startTime: start + 0.012,
            attack: 0.01,
            release: 0.28,
            gain: 0.075,
            filterFreq: 3800,
          });
        }
      });
      break;
    }

    case 'error': {
      // Polite, unmistakable muted retro double-bonk
      const bonks = [
        { offset: 0, freq: 233.08, end: 215 }, // Bb3
        { offset: 0.085, freq: 185.0, end: 158 }, // F#3 -> D#3
      ];
      for (const b of bonks) {
        playOscVoice({
          bucket: activeSfxVoices,
          dest: sfxBus,
          wave: chipLeadWave,
          freqStart: b.freq,
          freqEnd: b.end,
          freqRampDur: 0.085,
          startTime: t + b.offset,
          attack: 0.005,
          hold: 0.025,
          release: 0.075,
          gain: 0.22,
          filterFreq: 760,
          filterEndFreq: 420,
        });
        playOscVoice({
          bucket: activeSfxVoices,
          dest: sfxBus,
          type: 'triangle',
          freqStart: b.freq * 0.5,
          freqEnd: b.end * 0.5,
          freqRampDur: 0.085,
          startTime: t + b.offset,
          attack: 0.005,
          release: 0.08,
          gain: 0.18,
        });
      }
      break;
    }

    case 'ring': {
      // A desk phone clapper alternates between two metal bells, twice.
      for (const offset of [0, 0.41]) {
        playNoiseVoice({
          bucket: activeSfxVoices,
          dest: sfxBus,
          startTime: t + offset,
          attack: 0.003,
          release: 0.037,
          gain: 0.13,
          filterType: 'bandpass',
          filterFreq: 1580,
          filterQ: 1.6,
        });
        for (let strike = 0; strike < 6; strike++) {
          const bell = strike % 2 ? 1176 : 882;
          playOscVoice({
            bucket: activeSfxVoices,
            dest: sfxBus,
            verbDest: sfxVerbSend,
            verbGain: 0.3,
            wave: vibeWave,
            freqStart: bell * 1.015,
            freqEnd: bell,
            freqRampDur: 0.012,
            startTime: t + offset + 0.012 + strike * 0.041,
            attack: 0.003,
            hold: 0.012,
            release: strike === 5 ? 0.225 : 0.152,
            gain: strike % 2 ? 0.145 : 0.17,
            filterFreq: 3900,
            filterEndFreq: 1950,
          });
        }
      }
      break;
    }

    case 'alert': {
      // Tasteful datacenter dispatch / town-hall pager two-pulse alert
      const pulses = [
        { offset: 0, f1: midiToFreq(79), f2: midiToFreq(74) }, // G5 -> D5
        { offset: 0.165, f1: midiToFreq(79), f2: midiToFreq(81) }, // G5 -> A5
      ];
      for (const p of pulses) {
        playOscVoice({
          bucket: activeSfxVoices,
          dest: sfxBus,
          verbDest: sfxVerbSend,
          verbGain: 0.22,
          wave: chipLeadWave,
          freqStart: p.f1,
          startTime: t + p.offset,
          attack: 0.006,
          hold: 0.04,
          release: 0.065,
          gain: 0.18,
          filterFreq: 2200,
        });
        playOscVoice({
          bucket: activeSfxVoices,
          dest: sfxBus,
          verbDest: sfxVerbSend,
          verbGain: 0.25,
          wave: epWave,
          freqStart: p.f2,
          startTime: t + p.offset + 0.055,
          attack: 0.006,
          hold: 0.045,
          release: 0.095,
          gain: 0.19,
          filterFreq: 2400,
        });
      }
      break;
    }

    case 'cash': {
      // Crisp register snap + sparkling two-note coin chime (B5 -> E6)
      playNoiseVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        startTime: t,
        attack: 0.002,
        release: 0.016,
        gain: 0.14,
        filterType: 'highpass',
        filterFreq: 4200,
      });
      playOscVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        verbDest: sfxVerbSend,
        verbGain: 0.28,
        wave: vibeWave,
        freqStart: midiToFreq(83), // B5
        startTime: t + 0.004,
        attack: 0.004,
        hold: 0.032,
        release: 0.095,
        gain: 0.22,
        filterFreq: 4800,
      });
      playOscVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        verbDest: sfxVerbSend,
        verbGain: 0.36,
        wave: vibeWave,
        freqStart: midiToFreq(88), // E6
        startTime: t + 0.066,
        attack: 0.004,
        hold: 0.045,
        release: 0.28,
        gain: 0.24,
        filterFreq: 5200,
      });
      // Subtle high sparkle harmonic
      playOscVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        verbDest: sfxVerbSend,
        verbGain: 0.3,
        type: 'sine',
        freqStart: midiToFreq(100), // E7
        startTime: t + 0.07,
        attack: 0.005,
        release: 0.18,
        gain: 0.055,
      });
      break;
    }

    case 'wire': {
      // Patch-cable plug snap + quick fiber-link data chirrup
      playNoiseVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        startTime: t,
        attack: 0.002,
        release: 0.018,
        gain: 0.22,
        filterType: 'bandpass',
        filterFreq: 3200 * jitter,
        filterQ: 2.2,
      });
      playOscVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        type: 'triangle',
        freqStart: 540 * jitter,
        freqEnd: 1280 * jitter,
        freqRampDur: 0.048,
        startTime: t + 0.008,
        attack: 0.004,
        release: 0.058,
        gain: 0.19,
        filterFreq: 3400,
      });
      playOscVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        verbDest: sfxVerbSend,
        verbGain: 0.18,
        wave: vibeWave,
        freqStart: 988 * jitter,
        startTime: t + 0.052,
        attack: 0.004,
        release: 0.085,
        gain: 0.14,
        filterFreq: 3000,
      });
      break;
    }

    case 'open': {
      // Cozy rising UI panel / ledger open
      playNoiseVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        startTime: t,
        attack: 0.008,
        release: 0.042,
        gain: 0.07,
        filterType: 'bandpass',
        filterFreq: 1100,
        filterEndFreq: 2400,
        filterQ: 1.2,
      });
      playOscVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        verbDest: sfxVerbSend,
        verbGain: 0.16,
        wave: epWave,
        freqStart: midiToFreq(62), // D4
        startTime: t,
        attack: 0.006,
        release: 0.065,
        gain: 0.16,
        filterFreq: 1100,
        filterEndFreq: 2200,
      });
      playOscVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        verbDest: sfxVerbSend,
        verbGain: 0.2,
        wave: epWave,
        freqStart: midiToFreq(69), // A4
        startTime: t + 0.042,
        attack: 0.006,
        release: 0.1,
        gain: 0.18,
        filterFreq: 1800,
        filterEndFreq: 2600,
      });
      break;
    }

    case 'close': {
      // Complementary soft descending UI fold/close
      playNoiseVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        startTime: t,
        attack: 0.004,
        release: 0.036,
        gain: 0.06,
        filterType: 'bandpass',
        filterFreq: 1900,
        filterEndFreq: 800,
        filterQ: 1.2,
      });
      playOscVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        wave: epWave,
        freqStart: midiToFreq(69), // A4
        startTime: t,
        attack: 0.005,
        release: 0.055,
        gain: 0.15,
        filterFreq: 1900,
        filterEndFreq: 900,
      });
      playOscVoice({
        bucket: activeSfxVoices,
        dest: sfxBus,
        wave: epWave,
        freqStart: midiToFreq(62), // D4
        startTime: t + 0.038,
        attack: 0.005,
        release: 0.085,
        gain: 0.14,
        filterFreq: 1200,
        filterEndFreq: 550,
      });
      break;
    }

    default:
      break;
  }
}

// ============================================================================
// Original Composition: "Main Street Rack Room" (64-Bar Jazzy Chip Lounge)
// Key: F Major / D Dorian • 94 BPM • Warm Swung 8ths
// ============================================================================

const CHORDS = {
  Fmaj9:  { root: 41, walk: [41, 45, 48, 45], voicing: [57, 60, 64, 67], pad: [53, 60, 64] },
  F69:    { root: 41, walk: [41, 45, 48, 43], voicing: [57, 62, 65, 67], pad: [53, 57, 62] },
  FmajA:  { root: 45, walk: [45, 48, 50, 45], voicing: [57, 60, 64, 67], pad: [57, 60, 64] },
  FmajC:  { root: 48, walk: [48, 45, 48, 50], voicing: [57, 60, 64, 67], pad: [60, 64, 67] },
  Fsdim7: { root: 42, walk: [42, 45, 48, 42], voicing: [57, 60, 63, 66], pad: [54, 60, 63] },
  D9:     { root: 50, walk: [50, 45, 48, 45], voicing: [54, 60, 64, 69], pad: [54, 60, 64] },
  D7b9:   { root: 50, walk: [50, 48, 45, 44], voicing: [54, 60, 63, 69], pad: [54, 60, 63] },
  D13:    { root: 50, walk: [50, 47, 45, 44], voicing: [54, 59, 60, 64], pad: [54, 60, 64] },
  Gm9:    { root: 43, walk: [43, 46, 50, 47], voicing: [58, 62, 65, 69], pad: [55, 58, 65] },
  C13:    { root: 48, walk: [48, 43, 46, 40], voicing: [58, 62, 64, 69], pad: [58, 62, 64] },
  C9sus4: { root: 48, walk: [48, 43, 46, 48], voicing: [58, 62, 65, 67], pad: [58, 62, 65] },
  C7s5:   { root: 48, walk: [48, 46, 44, 43], voicing: [58, 62, 64, 68], pad: [58, 64, 68] },
  Am9:    { root: 45, walk: [45, 48, 52, 49], voicing: [55, 59, 60, 64], pad: [57, 60, 67] },
  Am7:    { root: 45, walk: [45, 48, 52, 47], voicing: [55, 60, 64, 67], pad: [57, 60, 64] },
  Abdim7: { root: 44, walk: [44, 47, 50, 44], voicing: [56, 59, 62, 65], pad: [56, 59, 65] },
  Bbmaj9: { root: 46, walk: [46, 50, 53, 50], voicing: [57, 60, 62, 65], pad: [58, 62, 65] },
  Bb69:   { root: 46, walk: [46, 50, 53, 47], voicing: [55, 60, 62, 65], pad: [58, 62, 67] },
  Bbm6:   { root: 46, walk: [46, 49, 53, 47], voicing: [55, 58, 61, 65], pad: [58, 61, 67] },
  Bm7b5:  { root: 47, walk: [47, 50, 53, 46], voicing: [57, 59, 62, 65], pad: [59, 62, 65] },
  Ebmaj9: { root: 51, walk: [51, 46, 50, 46], voicing: [55, 58, 62, 65], pad: [55, 58, 62] },
  Eb9:    { root: 51, walk: [51, 46, 49, 43], voicing: [55, 58, 61, 65], pad: [55, 61, 65] },
  Dm9:    { root: 50, walk: [50, 45, 48, 45], voicing: [57, 60, 64, 65], pad: [57, 60, 64] },
  G13:    { root: 43, walk: [43, 47, 50, 49], voicing: [59, 64, 65, 69], pad: [59, 64, 65] },
  Cmaj9:  { root: 48, walk: [48, 43, 47, 45], voicing: [55, 59, 62, 64], pad: [55, 59, 64] },
  A7b13:  { root: 45, walk: [45, 49, 52, 49], voicing: [55, 58, 61, 65], pad: [55, 61, 65] },
} as const satisfies Record<string, ChordSpec>;

const ARRANGEMENT: readonly BarSpec[] = [
  // --------------------------------------------------------------------------
  // SECTION 1 (Bars 0–7): "Morning Coffee" — Sparse warm EP, bass & soft brush
  // --------------------------------------------------------------------------
  { chords: [CHORDS.Fmaj9], compStyle: 'sparse', drumStyle: 'intro', padLevel: 0, bassStyle: 'twoFeel',
    vibe: [{ step: 5, midi: 76, durSteps: 3, vel: 0.48 }] },
  { chords: [CHORDS.D9], compStyle: 'sparse', drumStyle: 'intro', padLevel: 0, bassStyle: 'twoFeel' },
  { chords: [CHORDS.Gm9], compStyle: 'sparse', drumStyle: 'intro', padLevel: 0, bassStyle: 'twoFeel',
    vibe: [{ step: 6, midi: 74, durSteps: 2, vel: 0.45 }] },
  { chords: [CHORDS.C13], compStyle: 'sparse', drumStyle: 'intro', padLevel: 0, bassStyle: 'twoFeel',
    vibe: [{ step: 0, midi: 76, durSteps: 3, vel: 0.5 }, { step: 5, midi: 72, durSteps: 2, vel: 0.42 }] },
  { chords: [CHORDS.Am9, CHORDS.D7b9], compStyle: 'sparse', drumStyle: 'intro', padLevel: 0, bassStyle: 'walk' },
  { chords: [CHORDS.Gm9], compStyle: 'sparse', drumStyle: 'intro', padLevel: 0, bassStyle: 'walk' },
  { chords: [CHORDS.Bbmaj9, CHORDS.Bbm6], compStyle: 'sparse', drumStyle: 'intro', padLevel: 0.2, bassStyle: 'twoFeel',
    vibe: [{ step: 4, midi: 73, durSteps: 4, vel: 0.52 }] },
  { chords: [CHORDS.C9sus4, CHORDS.C13], compStyle: 'sparse', drumStyle: 'intro', padLevel: 0.15, bassStyle: 'walk',
    vibe: [{ step: 0, midi: 72, durSteps: 3, vel: 0.48 }, { step: 5, midi: 76, durSteps: 2, vel: 0.46 }] },

  // --------------------------------------------------------------------------
  // SECTION 2 (Bars 8–15): "Main Street Theme" — Chip Lead introduces the melody
  // --------------------------------------------------------------------------
  { chords: [CHORDS.Fmaj9], compStyle: 'swing', drumStyle: 'groove', padLevel: 0, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 72, durSteps: 2, vel: 0.78 },
      { step: 2, midi: 76, durSteps: 2, vel: 0.85 },
      { step: 4, midi: 79, durSteps: 3, vel: 0.9, grace: -1 },
      { step: 7, midi: 76, durSteps: 1, vel: 0.72 },
    ] },
  { chords: [CHORDS.D9], compStyle: 'swing', drumStyle: 'groove', padLevel: 0, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 74, durSteps: 3, vel: 0.82 },
      { step: 3, midi: 72, durSteps: 2, vel: 0.74 },
      { step: 6, midi: 69, durSteps: 2, vel: 0.7 },
    ] },
  { chords: [CHORDS.Gm9], compStyle: 'swing', drumStyle: 'groove', padLevel: 0, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 70, durSteps: 2, vel: 0.78 },
      { step: 2, midi: 74, durSteps: 2, vel: 0.84 },
      { step: 4, midi: 77, durSteps: 2, vel: 0.88 },
      { step: 6, midi: 76, durSteps: 2, vel: 0.76 },
    ] },
  { chords: [CHORDS.C13], compStyle: 'swing', drumStyle: 'groove', padLevel: 0, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 74, durSteps: 4, vel: 0.82 },
      { step: 6, midi: 72, durSteps: 2, vel: 0.72 },
    ],
    vibe: [{ step: 4, midi: 81, durSteps: 3, vel: 0.45 }] },
  { chords: [CHORDS.Am9, CHORDS.D7b9], compStyle: 'swing', drumStyle: 'groove', padLevel: 0, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 76, durSteps: 2, vel: 0.82 },
      { step: 2, midi: 79, durSteps: 2, vel: 0.88 },
      { step: 4, midi: 78, durSteps: 2, vel: 0.84 },
      { step: 6, midi: 75, durSteps: 2, vel: 0.78 },
    ] },
  { chords: [CHORDS.Gm9], compStyle: 'swing', drumStyle: 'groove', padLevel: 0, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 74, durSteps: 3, vel: 0.84 },
      { step: 3, midi: 72, durSteps: 2, vel: 0.75 },
      { step: 5, midi: 70, durSteps: 3, vel: 0.72 },
    ] },
  { chords: [CHORDS.C9sus4, CHORDS.C13], compStyle: 'swing', drumStyle: 'groove', padLevel: 0.12, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 72, durSteps: 2, vel: 0.76 },
      { step: 2, midi: 74, durSteps: 2, vel: 0.82 },
      { step: 4, midi: 76, durSteps: 3, vel: 0.85 },
    ] },
  { chords: [CHORDS.Fmaj9, CHORDS.C13], compStyle: 'swing', drumStyle: 'groove', padLevel: 0.12, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 77, durSteps: 4, vel: 0.86 },
    ],
    vibe: [{ step: 4, midi: 79, durSteps: 2, vel: 0.5 }, { step: 6, midi: 76, durSteps: 2, vel: 0.48 }] },

  // --------------------------------------------------------------------------
  // SECTION 3 (Bars 16–23): "Server Room Hum" — Bridge lift, Organ Pad + Vibe Lead
  // --------------------------------------------------------------------------
  { chords: [CHORDS.Bbmaj9], compStyle: 'bossa', drumStyle: 'bridge', padLevel: 0.75, bassStyle: 'pedal',
    vibe: [
      { step: 0, midi: 77, durSteps: 3, vel: 0.82 },
      { step: 3, midi: 74, durSteps: 2, vel: 0.74 },
      { step: 5, midi: 72, durSteps: 3, vel: 0.78 },
    ] },
  { chords: [CHORDS.Bb69, CHORDS.Bm7b5], compStyle: 'bossa', drumStyle: 'bridge', padLevel: 0.75, bassStyle: 'pedal',
    vibe: [
      { step: 0, midi: 74, durSteps: 3, vel: 0.78 },
      { step: 4, midi: 77, durSteps: 2, vel: 0.82 },
      { step: 6, midi: 79, durSteps: 2, vel: 0.85 },
    ] },
  { chords: [CHORDS.Am9], compStyle: 'bossa', drumStyle: 'bridge', padLevel: 0.8, bassStyle: 'twoFeel',
    vibe: [
      { step: 0, midi: 81, durSteps: 3, vel: 0.84 },
      { step: 3, midi: 79, durSteps: 2, vel: 0.76 },
      { step: 5, midi: 76, durSteps: 3, vel: 0.78 },
    ] },
  { chords: [CHORDS.D13], compStyle: 'bossa', drumStyle: 'bridge', padLevel: 0.75, bassStyle: 'twoFeel',
    vibe: [
      { step: 0, midi: 74, durSteps: 4, vel: 0.76 },
    ],
    lead: [{ step: 5, midi: 72, durSteps: 1, vel: 0.62 }, { step: 6, midi: 74, durSteps: 2, vel: 0.68 }] },
  { chords: [CHORDS.Gm9], compStyle: 'bossa', drumStyle: 'bridge', padLevel: 0.8, bassStyle: 'walk',
    vibe: [
      { step: 0, midi: 77, durSteps: 2, vel: 0.8 },
      { step: 2, midi: 74, durSteps: 2, vel: 0.74 },
      { step: 4, midi: 77, durSteps: 2, vel: 0.82 },
      { step: 6, midi: 81, durSteps: 2, vel: 0.86 },
    ] },
  { chords: [CHORDS.Ebmaj9], compStyle: 'bossa', drumStyle: 'bridge', padLevel: 0.88, bassStyle: 'twoFeel',
    vibe: [
      { step: 0, midi: 79, durSteps: 4, vel: 0.85 },
      { step: 4, midi: 77, durSteps: 2, vel: 0.76 },
      { step: 6, midi: 74, durSteps: 2, vel: 0.72 },
    ] },
  { chords: [CHORDS.Gm9, CHORDS.C9sus4], compStyle: 'bossa', drumStyle: 'bridge', padLevel: 0.65, bassStyle: 'walk',
    vibe: [
      { step: 0, midi: 72, durSteps: 3, vel: 0.76 },
      { step: 4, midi: 74, durSteps: 4, vel: 0.78 },
    ] },
  { chords: [CHORDS.C13, CHORDS.C7s5], compStyle: 'bossa', drumStyle: 'bridge', padLevel: 0.5, bassStyle: 'walk',
    vibe: [{ step: 0, midi: 76, durSteps: 3, vel: 0.76 }],
    lead: [{ step: 4, midi: 76, durSteps: 2, vel: 0.7 }, { step: 6, midi: 79, durSteps: 2, vel: 0.78 }] },

  // --------------------------------------------------------------------------
  // SECTION 4 (Bars 24–31): "Town Hall Groove" — Full ensemble + chromatic passing
  // --------------------------------------------------------------------------
  { chords: [CHORDS.Fmaj9], compStyle: 'swing', drumStyle: 'full', padLevel: 0.45, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 81, durSteps: 2, vel: 0.88, grace: -1 },
      { step: 2, midi: 79, durSteps: 2, vel: 0.84 },
      { step: 4, midi: 76, durSteps: 2, vel: 0.8 },
      { step: 6, midi: 79, durSteps: 2, vel: 0.84 },
    ] },
  { chords: [CHORDS.Fsdim7], compStyle: 'swing', drumStyle: 'full', padLevel: 0.45, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 78, durSteps: 3, vel: 0.84 },
      { step: 3, midi: 75, durSteps: 2, vel: 0.76 },
      { step: 5, midi: 72, durSteps: 3, vel: 0.74 },
    ] },
  { chords: [CHORDS.Gm9], compStyle: 'swing', drumStyle: 'full', padLevel: 0.45, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 74, durSteps: 2, vel: 0.82 },
      { step: 2, midi: 77, durSteps: 2, vel: 0.86 },
      { step: 4, midi: 81, durSteps: 3, vel: 0.9, grace: -1 },
      { step: 7, midi: 79, durSteps: 1, vel: 0.75 },
    ] },
  { chords: [CHORDS.C13], compStyle: 'swing', drumStyle: 'full', padLevel: 0.4, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 76, durSteps: 3, vel: 0.84 },
      { step: 3, midi: 74, durSteps: 2, vel: 0.76 },
    ],
    vibe: [{ step: 5, midi: 81, durSteps: 3, vel: 0.56 }] },
  { chords: [CHORDS.FmajA, CHORDS.Abdim7], compStyle: 'swing', drumStyle: 'full', padLevel: 0.5, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 72, durSteps: 2, vel: 0.8 },
      { step: 2, midi: 76, durSteps: 2, vel: 0.84 },
      { step: 4, midi: 77, durSteps: 2, vel: 0.86 },
      { step: 6, midi: 74, durSteps: 2, vel: 0.8 },
    ] },
  { chords: [CHORDS.Gm9], compStyle: 'swing', drumStyle: 'full', padLevel: 0.45, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 70, durSteps: 2, vel: 0.78 },
      { step: 2, midi: 74, durSteps: 2, vel: 0.82 },
      { step: 4, midi: 76, durSteps: 2, vel: 0.84 },
      { step: 6, midi: 74, durSteps: 2, vel: 0.78 },
    ] },
  { chords: [CHORDS.C13], compStyle: 'swing', drumStyle: 'full', padLevel: 0.35, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 72, durSteps: 2, vel: 0.78 },
      { step: 2, midi: 69, durSteps: 2, vel: 0.74 },
      { step: 4, midi: 72, durSteps: 2, vel: 0.8 },
      { step: 6, midi: 74, durSteps: 2, vel: 0.82 },
    ] },
  { chords: [CHORDS.F69, CHORDS.A7b13], compStyle: 'swing', drumStyle: 'full', padLevel: 0.35, bassStyle: 'walk',
    lead: [{ step: 0, midi: 72, durSteps: 4, vel: 0.82 }],
    vibe: [{ step: 4, midi: 79, durSteps: 2, vel: 0.52 }, { step: 6, midi: 77, durSteps: 2, vel: 0.5 }] },

  // --------------------------------------------------------------------------
  // SECTION 5 (Bars 32–39): "Night Shift Breakdown" — Stripped back, atmospheric
  // --------------------------------------------------------------------------
  { chords: [CHORDS.Dm9], compStyle: 'arp', drumStyle: 'breakdown', padLevel: 0.85, bassStyle: 'sparse',
    vibe: [{ step: 3, midi: 76, durSteps: 4, vel: 0.55 }] },
  { chords: [CHORDS.G13], compStyle: 'arp', drumStyle: 'breakdown', padLevel: 0.85, bassStyle: 'sparse',
    vibe: [{ step: 5, midi: 81, durSteps: 3, vel: 0.52 }] },
  { chords: [CHORDS.Dm9], compStyle: 'arp', drumStyle: 'breakdown', padLevel: 0.9, bassStyle: 'sparse',
    vibe: [{ step: 2, midi: 77, durSteps: 3, vel: 0.54 }, { step: 6, midi: 76, durSteps: 2, vel: 0.48 }] },
  { chords: [CHORDS.G13], compStyle: 'arp', drumStyle: 'breakdown', padLevel: 0.9, bassStyle: 'sparse',
    vibe: [{ step: 0, midi: 74, durSteps: 4, vel: 0.52 }, { step: 6, midi: 76, durSteps: 2, vel: 0.46 }] },
  { chords: [CHORDS.Bbmaj9], compStyle: 'arp', drumStyle: 'breakdown', padLevel: 0.95, bassStyle: 'sparse',
    vibe: [{ step: 0, midi: 77, durSteps: 3, vel: 0.58 }, { step: 4, midi: 74, durSteps: 4, vel: 0.52 }] },
  { chords: [CHORDS.Am9], compStyle: 'arp', drumStyle: 'breakdown', padLevel: 0.85, bassStyle: 'sparse',
    vibe: [{ step: 2, midi: 76, durSteps: 3, vel: 0.55 }] },
  { chords: [CHORDS.Gm9], compStyle: 'arp', drumStyle: 'breakdown', padLevel: 0.75, bassStyle: 'twoFeel',
    vibe: [{ step: 0, midi: 74, durSteps: 3, vel: 0.54 }, { step: 4, midi: 77, durSteps: 3, vel: 0.56 }] },
  { chords: [CHORDS.A7b13], compStyle: 'hold', drumStyle: 'breakdown', padLevel: 0.65, bassStyle: 'twoFeel',
    vibe: [{ step: 0, midi: 76, durSteps: 4, vel: 0.58 }, { step: 5, midi: 73, durSteps: 3, vel: 0.52 }] },

  // --------------------------------------------------------------------------
  // SECTION 6 (Bars 40–47): "Patch Panel Soliloquy" — Call & Response (C-major lift!)
  // --------------------------------------------------------------------------
  { chords: [CHORDS.Dm9, CHORDS.G13], compStyle: 'swing', drumStyle: 'groove', padLevel: 0.25, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 74, durSteps: 2, vel: 0.8 },
      { step: 2, midi: 76, durSteps: 2, vel: 0.84 },
      { step: 4, midi: 79, durSteps: 2, vel: 0.86 },
      { step: 6, midi: 81, durSteps: 2, vel: 0.88 },
    ] },
  { chords: [CHORDS.Cmaj9, CHORDS.A7b13], compStyle: 'swing', drumStyle: 'groove', padLevel: 0.25, bassStyle: 'walk',
    lead: [{ step: 0, midi: 79, durSteps: 3, vel: 0.84 }],
    vibe: [
      { step: 4, midi: 76, durSteps: 2, vel: 0.72 },
      { step: 6, midi: 79, durSteps: 2, vel: 0.76 },
    ] },
  { chords: [CHORDS.Dm9, CHORDS.G13], compStyle: 'swing', drumStyle: 'groove', padLevel: 0.3, bassStyle: 'walk',
    vibe: [
      { step: 0, midi: 81, durSteps: 2, vel: 0.78 },
      { step: 2, midi: 77, durSteps: 2, vel: 0.74 },
      { step: 4, midi: 76, durSteps: 2, vel: 0.78 },
      { step: 6, midi: 74, durSteps: 2, vel: 0.74 },
    ] },
  { chords: [CHORDS.Cmaj9, CHORDS.C13], compStyle: 'swing', drumStyle: 'groove', padLevel: 0.35, bassStyle: 'walk',
    vibe: [{ step: 0, midi: 72, durSteps: 3, vel: 0.76 }],
    lead: [
      { step: 4, midi: 74, durSteps: 2, vel: 0.78 },
      { step: 6, midi: 76, durSteps: 2, vel: 0.82 },
    ] },
  { chords: [CHORDS.Bbmaj9], compStyle: 'bossa', drumStyle: 'groove', padLevel: 0.45, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 77, durSteps: 3, vel: 0.86 },
      { step: 3, midi: 74, durSteps: 2, vel: 0.78 },
      { step: 5, midi: 77, durSteps: 3, vel: 0.84 },
    ] },
  { chords: [CHORDS.Eb9], compStyle: 'bossa', drumStyle: 'groove', padLevel: 0.45, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 79, durSteps: 2, vel: 0.86 },
      { step: 2, midi: 77, durSteps: 2, vel: 0.82 },
      { step: 4, midi: 73, durSteps: 3, vel: 0.8 },
    ],
    vibe: [{ step: 6, midi: 79, durSteps: 2, vel: 0.56 }] },
  { chords: [CHORDS.Am9, CHORDS.D9], compStyle: 'swing', drumStyle: 'groove', padLevel: 0.35, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 76, durSteps: 2, vel: 0.82 },
      { step: 2, midi: 79, durSteps: 2, vel: 0.86 },
      { step: 4, midi: 78, durSteps: 2, vel: 0.84 },
      { step: 6, midi: 76, durSteps: 2, vel: 0.8 },
    ] },
  { chords: [CHORDS.Gm9, CHORDS.C13], compStyle: 'swing', drumStyle: 'groove', padLevel: 0.3, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 74, durSteps: 3, vel: 0.82 },
      { step: 4, midi: 76, durSteps: 2, vel: 0.82 },
      { step: 6, midi: 79, durSteps: 2, vel: 0.86 },
    ] },

  // --------------------------------------------------------------------------
  // SECTION 7 (Bars 48–55): "Golden Hour Reprise" — Lush harmonized main theme
  // --------------------------------------------------------------------------
  { chords: [CHORDS.Fmaj9], compStyle: 'swing', drumStyle: 'full', padLevel: 0.75, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 81, durSteps: 2, vel: 0.88, grace: -1 },
      { step: 2, midi: 79, durSteps: 2, vel: 0.85 },
      { step: 4, midi: 76, durSteps: 3, vel: 0.86 },
      { step: 7, midi: 74, durSteps: 1, vel: 0.74 },
    ],
    vibe: [{ step: 0, midi: 76, durSteps: 4, vel: 0.52 }] },
  { chords: [CHORDS.D9], compStyle: 'swing', drumStyle: 'full', padLevel: 0.75, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 72, durSteps: 3, vel: 0.82 },
      { step: 3, midi: 74, durSteps: 2, vel: 0.8 },
      { step: 5, midi: 76, durSteps: 3, vel: 0.84 },
    ],
    vibe: [{ step: 4, midi: 78, durSteps: 3, vel: 0.5 }] },
  { chords: [CHORDS.Gm9], compStyle: 'swing', drumStyle: 'full', padLevel: 0.75, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 77, durSteps: 2, vel: 0.86 },
      { step: 2, midi: 74, durSteps: 2, vel: 0.8 },
      { step: 4, midi: 77, durSteps: 2, vel: 0.85 },
      { step: 6, midi: 81, durSteps: 2, vel: 0.9 },
    ],
    vibe: [{ step: 6, midi: 77, durSteps: 2, vel: 0.54 }] },
  { chords: [CHORDS.Eb9], compStyle: 'swing', drumStyle: 'full', padLevel: 0.8, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 79, durSteps: 4, vel: 0.88 },
      { step: 4, midi: 77, durSteps: 2, vel: 0.82 },
      { step: 6, midi: 73, durSteps: 2, vel: 0.78 },
    ],
    vibe: [{ step: 0, midi: 73, durSteps: 4, vel: 0.52 }] },
  { chords: [CHORDS.Am9, CHORDS.D7b9], compStyle: 'swing', drumStyle: 'full', padLevel: 0.7, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 76, durSteps: 2, vel: 0.84 },
      { step: 2, midi: 79, durSteps: 2, vel: 0.88 },
      { step: 4, midi: 78, durSteps: 2, vel: 0.84 },
      { step: 6, midi: 75, durSteps: 2, vel: 0.78 },
    ] },
  { chords: [CHORDS.Gm9, CHORDS.Bbm6], compStyle: 'swing', drumStyle: 'full', padLevel: 0.75, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 74, durSteps: 3, vel: 0.84 },
      { step: 4, midi: 73, durSteps: 2, vel: 0.8 },
      { step: 6, midi: 77, durSteps: 2, vel: 0.82 },
    ],
    vibe: [{ step: 4, midi: 79, durSteps: 4, vel: 0.54 }] },
  { chords: [CHORDS.FmajC, CHORDS.D9], compStyle: 'swing', drumStyle: 'full', padLevel: 0.65, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 76, durSteps: 2, vel: 0.84 },
      { step: 2, midi: 72, durSteps: 2, vel: 0.78 },
      { step: 4, midi: 74, durSteps: 4, vel: 0.82 },
    ] },
  { chords: [CHORDS.Gm9, CHORDS.C13], compStyle: 'swing', drumStyle: 'full', padLevel: 0.55, bassStyle: 'walk',
    lead: [
      { step: 0, midi: 70, durSteps: 2, vel: 0.78 },
      { step: 2, midi: 74, durSteps: 2, vel: 0.82 },
      { step: 4, midi: 76, durSteps: 3, vel: 0.84 },
    ] },

  // --------------------------------------------------------------------------
  // SECTION 8 (Bars 56–63): "Quiet Hum" — Gentle wind-down back into Bar 0
  // --------------------------------------------------------------------------
  { chords: [CHORDS.Fmaj9], compStyle: 'bossa', drumStyle: 'outro', padLevel: 0.45, bassStyle: 'twoFeel',
    lead: [
      { step: 0, midi: 77, durSteps: 4, vel: 0.78 },
      { step: 5, midi: 76, durSteps: 3, vel: 0.72 },
    ] },
  { chords: [CHORDS.Bbmaj9], compStyle: 'bossa', drumStyle: 'outro', padLevel: 0.4, bassStyle: 'twoFeel',
    lead: [
      { step: 0, midi: 74, durSteps: 4, vel: 0.74 },
      { step: 5, midi: 72, durSteps: 3, vel: 0.68 },
    ] },
  { chords: [CHORDS.Am9], compStyle: 'bossa', drumStyle: 'outro', padLevel: 0.35, bassStyle: 'twoFeel',
    lead: [
      { step: 0, midi: 76, durSteps: 3, vel: 0.72 },
      { step: 4, midi: 72, durSteps: 4, vel: 0.66 },
    ] },
  { chords: [CHORDS.Gm9], compStyle: 'bossa', drumStyle: 'outro', padLevel: 0.3, bassStyle: 'twoFeel',
    lead: [{ step: 0, midi: 74, durSteps: 4, vel: 0.68 }],
    vibe: [{ step: 5, midi: 77, durSteps: 3, vel: 0.5 }] },
  { chords: [CHORDS.Fmaj9], compStyle: 'sparse', drumStyle: 'outro', padLevel: 0.25, bassStyle: 'sparse',
    vibe: [{ step: 0, midi: 79, durSteps: 4, vel: 0.54 }, { step: 5, midi: 76, durSteps: 3, vel: 0.48 }] },
  { chords: [CHORDS.Bbm6], compStyle: 'sparse', drumStyle: 'outro', padLevel: 0.25, bassStyle: 'sparse',
    vibe: [{ step: 0, midi: 73, durSteps: 4, vel: 0.52 }, { step: 5, midi: 77, durSteps: 3, vel: 0.48 }] },
  { chords: [CHORDS.Am7, CHORDS.D9], compStyle: 'sparse', drumStyle: 'outro', padLevel: 0.15, bassStyle: 'twoFeel',
    vibe: [{ step: 0, midi: 76, durSteps: 3, vel: 0.48 }, { step: 4, midi: 74, durSteps: 4, vel: 0.46 }] },
  { chords: [CHORDS.Gm9, CHORDS.C9sus4], compStyle: 'sparse', drumStyle: 'outro', padLevel: 0.1, bassStyle: 'twoFeel',
    vibe: [{ step: 0, midi: 72, durSteps: 3, vel: 0.46 }, { step: 4, midi: 74, durSteps: 4, vel: 0.44 }] },
];

// ============================================================================
// Music Instruments (Soft, Warm, Fatigue-Free Synthesis)
// ============================================================================

function playEpChord(voicing: readonly number[], time: number, durSec: number, gainScale: number): void {
  if (!musicBus) return;
  const noteGain = (0.048 / Math.sqrt(Math.max(1, voicing.length))) * gainScale;
  voicing.forEach((midi, idx) => {
    playOscVoice({
      bucket: activeMusicVoices,
      dest: musicBus!,
      verbDest: musicVerbSend,
      verbGain: 0.22,
      wave: epWave,
      freqStart: midiToFreq(midi),
      startTime: time + idx * 0.013,
      attack: 0.016,
      hold: Math.max(0.04, durSec * 0.35),
      release: Math.max(0.14, durSec * 0.72),
      gain: noteGain,
      filterFreq: 1480,
      filterEndFreq: 760,
      detuneCents: (idx - 1.5) * 1.8,
    });
  });
}

function playEpSingle(midi: number, time: number, durSec: number, vel: number): void {
  if (!musicBus) return;
  playOscVoice({
    bucket: activeMusicVoices,
    dest: musicBus,
    verbDest: musicVerbSend,
    verbGain: 0.26,
    wave: epWave,
    freqStart: midiToFreq(midi),
    startTime: time,
    attack: 0.014,
    hold: durSec * 0.3,
    release: Math.max(0.22, durSec * 0.85),
    gain: 0.046 * vel,
    filterFreq: 1550,
    filterEndFreq: 740,
  });
}

function playBassNote(midi: number, time: number, durSec: number, vel = 0.85): void {
  if (!musicBus) return;
  playOscVoice({
    bucket: activeMusicVoices,
    dest: musicBus,
    wave: bassWave,
    freqStart: midiToFreq(midi),
    startTime: time,
    attack: 0.01,
    hold: Math.max(0.05, durSec * 0.45),
    release: Math.max(0.08, durSec * 0.48),
    gain: 0.145 * vel,
    filterFreq: 560,
    filterEndFreq: 210,
    filterQ: 1.1,
  });
}

function playChipLeadNote(
  midi: number,
  time: number,
  durSec: number,
  vel: number,
  graceSemitones?: number,
): void {
  if (!musicBus) return;
  const targetFreq = midiToFreq(midi);
  const startFreq = graceSemitones ? midiToFreq(midi + graceSemitones) : targetFreq;
  const hasVibrato = durSec >= BEAT_SEC * 1.1;

  playOscVoice({
    bucket: activeMusicVoices,
    dest: musicBus,
    verbDest: musicVerbSend,
    verbGain: 0.25,
    wave: chipLeadWave,
    freqStart: startFreq,
    freqEnd: graceSemitones ? targetFreq : undefined,
    freqRampDur: graceSemitones ? 0.042 : undefined,
    startTime: time,
    attack: 0.014,
    hold: Math.max(0.03, durSec * 0.5),
    release: Math.max(0.09, durSec * 0.42),
    gain: 0.068 * vel,
    filterFreq: 1850,
    filterEndFreq: 1080,
    vibratoHz: hasVibrato ? 4.8 : undefined,
    vibratoCents: hasVibrato ? 5.5 : undefined,
    vibratoDelay: 0.14,
  });
}

function playVibeNote(midi: number, time: number, durSec: number, vel: number): void {
  if (!musicBus) return;
  playOscVoice({
    bucket: activeMusicVoices,
    dest: musicBus,
    verbDest: musicVerbSend,
    verbGain: 0.34,
    wave: vibeWave,
    freqStart: midiToFreq(midi),
    startTime: time,
    attack: 0.006,
    hold: 0.02,
    release: Math.max(0.32, durSec * 1.15),
    gain: 0.066 * vel,
    filterFreq: 2800,
    filterEndFreq: 1400,
  });
}

function playPadChord(notes: readonly number[], time: number, durSec: number, level: number): void {
  if (!musicBus || level <= 0) return;
  const perNote = (0.028 * level) / Math.sqrt(Math.max(1, notes.length));
  notes.forEach((midi, idx) => {
    playOscVoice({
      bucket: activeMusicVoices,
      dest: musicBus!,
      verbDest: musicVerbSend,
      verbGain: 0.32,
      wave: padWave,
      freqStart: midiToFreq(midi),
      startTime: time,
      attack: Math.min(0.42, durSec * 0.32),
      hold: Math.max(0.05, durSec * 0.35),
      release: Math.max(0.35, durSec * 0.45),
      gain: perNote,
      filterFreq: 920,
      detuneCents: (idx - 1) * 3.5,
    });
  });
}

function playBrushedKick(time: number, vel = 0.8): void {
  if (!musicBus) return;
  playOscVoice({
    bucket: activeMusicVoices,
    dest: musicBus,
    type: 'sine',
    freqStart: 102,
    freqEnd: 46,
    freqRampDur: 0.085,
    startTime: time,
    attack: 0.006,
    release: 0.11,
    gain: 0.125 * vel,
    filterFreq: 220,
  });
}

function playBrushedSnare(time: number, vel = 0.7): void {
  if (!musicBus) return;
  playNoiseVoice({
    bucket: activeMusicVoices,
    dest: musicBus,
    startTime: time,
    attack: 0.01,
    release: 0.092,
    gain: 0.052 * vel,
    filterType: 'bandpass',
    filterFreq: 1850,
    filterQ: 0.9,
  });
  playOscVoice({
    bucket: activeMusicVoices,
    dest: musicBus,
    type: 'triangle',
    freqStart: 190,
    freqEnd: 135,
    freqRampDur: 0.04,
    startTime: time,
    attack: 0.004,
    release: 0.042,
    gain: 0.032 * vel,
    filterFreq: 600,
  });
}

function playRimClick(time: number, vel = 0.6): void {
  if (!musicBus) return;
  playOscVoice({
    bucket: activeMusicVoices,
    dest: musicBus,
    type: 'triangle',
    freqStart: 860,
    freqEnd: 510,
    freqRampDur: 0.018,
    startTime: time,
    attack: 0.002,
    release: 0.022,
    gain: 0.042 * vel,
    filterFreq: 2200,
  });
}

function playHatBrush(time: number, open: boolean, vel = 0.65): void {
  if (!musicBus) return;
  playNoiseVoice({
    bucket: activeMusicVoices,
    dest: musicBus,
    startTime: time,
    attack: 0.003,
    release: open ? 0.075 : 0.026,
    gain: (open ? 0.034 : 0.026) * vel,
    filterType: 'highpass',
    filterFreq: open ? 5600 : 6800,
  });
}

// ============================================================================
// Music Step Scheduler (Lookahead Pattern, Zero Runaway Timers)
// ============================================================================

function getChordForStep(bar: BarSpec, step: number): ChordSpec {
  if (bar.chords.length === 2 && step >= 4) {
    return bar.chords[1];
  }
  return bar.chords[0];
}

function scheduleBarStep(barIdx: number, step: number, time: number): void {
  const bar = ARRANGEMENT[barIdx];
  if (!bar) return;

  const chord = getChordForStep(bar, step);
  const altLoop = loopCount % 2 === 1;
  const isHalfBarChange = bar.chords.length === 2;

  // 1. Warm Organ Pad (enters cleanly at chord boundaries)
  if (bar.padLevel > 0) {
    if (step === 0) {
      const padSteps = isHalfBarChange ? 4 : 8;
      playPadChord(chord.pad, time, stepsToSec(0, padSteps), bar.padLevel);
    } else if (isHalfBarChange && step === 4) {
      playPadChord(chord.pad, time, stepsToSec(4, 4), bar.padLevel);
    }
  }

  // 2. Rhodes Electric Piano Comping
  switch (bar.compStyle) {
    case 'sparse': {
      if (step === 0) {
        playEpChord(chord.voicing, time, stepsToSec(0, isHalfBarChange ? 4 : 6), 0.9);
      } else if (isHalfBarChange && step === 4) {
        playEpChord(chord.voicing, time, stepsToSec(4, 4), 0.85);
      } else if (!isHalfBarChange && step === (altLoop ? 5 : 6)) {
        playEpChord(chord.voicing, time, stepsToSec(step, 2), 0.55);
      }
      break;
    }
    case 'swing': {
      if (step === 0) {
        playEpChord(chord.voicing, time, stepsToSec(0, 3), 0.85);
      } else if (step === 3 && !isHalfBarChange) {
        playEpChord(chord.voicing, time, stepsToSec(3, 2), 0.65);
      } else if (step === 4 && isHalfBarChange) {
        playEpChord(chord.voicing, time, stepsToSec(4, 3), 0.85);
      } else if (step === (altLoop ? 6 : 7) && (barIdx % 2 === 1 || isHalfBarChange)) {
        playEpChord(chord.voicing, time, stepsToSec(step, 2), 0.58);
      }
      break;
    }
    case 'bossa': {
      if (step === 0) {
        playEpChord(chord.voicing, time, stepsToSec(0, 3), 0.85);
      } else if (step === 3) {
        playEpChord(chord.voicing, time, stepsToSec(3, isHalfBarChange ? 1 : 3), 0.68);
      } else if (step === 4 && isHalfBarChange) {
        playEpChord(chord.voicing, time, stepsToSec(4, 3), 0.82);
      } else if (step === 6 && !isHalfBarChange) {
        playEpChord(chord.voicing, time, stepsToSec(6, 2), 0.62);
      }
      break;
    }
    case 'arp': {
      // Gentle late-night rolling chord arpeggio
      const arpOrder = [0, 1, 2, 3, 2, 1, 3, 2];
      const idx = (arpOrder[step] ?? 0) % chord.voicing.length;
      const midi = chord.voicing[idx];
      if (midi !== undefined && (step !== 7 || altLoop)) {
        playEpSingle(midi, time, stepsToSec(step, 3), step === 0 ? 0.92 : 0.68);
      }
      break;
    }
    case 'hold': {
      if (step === 0) {
        playEpChord(chord.voicing, time, stepsToSec(0, 8), 0.9);
      }
      break;
    }
  }

  // 3. Walking / Lounge Bass
  const beatIdx = step >> 1;
  if (step % 2 === 0) {
    if (bar.bassStyle === 'walk') {
      const note = chord.walk[beatIdx] ?? chord.root;
      playBassNote(note, time, stepsToSec(step, 2) * 0.92, beatIdx === 0 ? 0.92 : 0.78);
    } else if (bar.bassStyle === 'twoFeel') {
      if (step === 0 || step === 4) {
        const note = step === 0 ? chord.root : (isHalfBarChange ? chord.root : chord.walk[2]);
        playBassNote(note, time, stepsToSec(step, 4) * 0.88, step === 0 ? 0.9 : 0.76);
      }
    } else if (bar.bassStyle === 'pedal') {
      if (step === 0 || step === 4) {
        playBassNote(chord.root, time, stepsToSec(step, 3) * 0.9, step === 0 ? 0.88 : 0.72);
      }
    } else if (bar.bassStyle === 'sparse') {
      if (step === 0) {
        playBassNote(chord.root, time, stepsToSec(0, 6), 0.82);
      } else if (step === 6 && barIdx % 2 === 1) {
        playBassNote(chord.walk[3], time, stepsToSec(6, 2), 0.62);
      }
    }
  } else if (bar.bassStyle === 'walk' && step === 7 && barIdx % 4 === 3 && altLoop) {
    // Subtle jazz walking pickup ghost note on 4-bar turnarounds
    playBassNote(chord.walk[3], time, stepDurationSec(7) * 0.85, 0.55);
  }

  // 4. Brushed Lounge Drums
  switch (bar.drumStyle) {
    case 'intro': {
      if (step === 0) playHatBrush(time, false, 0.55);
      if (step === 2) playHatBrush(time, true, 0.58);
      if (step === 4) playHatBrush(time, false, 0.52);
      if (step === 6) playHatBrush(time, true, 0.55);
      if (step === 5 && barIdx % 2 === 1) playRimClick(time, 0.45);
      break;
    }
    case 'groove': {
      if (step === 0) playBrushedKick(time, 0.82);
      if (step === 2 || step === 6) playBrushedSnare(time, 0.68);
      if (step === 5 && barIdx % 2 === 1) playBrushedKick(time, 0.52);
      if (step === 0 || step === 4) playHatBrush(time, false, 0.68);
      if (step === 2 || step === 6) playHatBrush(time, true, 0.64);
      if (step === 3 || step === 7) playHatBrush(time, false, 0.52);
      break;
    }
    case 'bridge': {
      if (step === 0 || step === 5) playBrushedKick(time, 0.72);
      if (step === 3 || step === 6) playRimClick(time, 0.62);
      if (step % 2 === 0) playHatBrush(time, step === 2 || step === 6, 0.55);
      break;
    }
    case 'full': {
      if (step === 0) playBrushedKick(time, 0.88);
      if (step === 2 || step === 6) playBrushedSnare(time, 0.76);
      if (step === 5 && (barIdx % 2 === 0 || altLoop)) playBrushedKick(time, 0.58);
      if (step === 0 || step === 4) playHatBrush(time, false, 0.72);
      if (step === 2 || step === 6) playHatBrush(time, true, 0.72);
      if (step === 3 || step === 7) playHatBrush(time, false, 0.58);
      // Gentle turn-around brush ghost on last bar of 8-bar section
      if (barIdx % 8 === 7 && step === 7) playBrushedSnare(time, 0.48);
      break;
    }
    case 'breakdown': {
      if (step === 2 || step === 6) playHatBrush(time, false, 0.36);
      if (step === 4 && barIdx % 2 === 1) playRimClick(time, 0.38);
      break;
    }
    case 'outro': {
      if (step === 0 && barIdx < 60) playBrushedKick(time, 0.58);
      if (step === 2 || step === 6) playHatBrush(time, false, 0.48);
      if (step === 6 && barIdx < 61) playRimClick(time, 0.42);
      break;
    }
  }

  // 5. Chip Lead Melody
  if (bar.lead) {
    for (const note of bar.lead) {
      if (note.step === step) {
        // Subtle ornament on alternate loops for long-session freshness
        const grace = note.grace ?? (altLoop && note.durSteps >= 3 && step === 0 ? -1 : undefined);
        playChipLeadNote(note.midi, time, stepsToSec(step, note.durSteps), note.vel ?? 0.8, grace);
      }
    }
  }

  // 6. Vibraphone / Bell Counter-Melody & Sparkles
  if (bar.vibe) {
    for (const note of bar.vibe) {
      if (note.step === step) {
        playVibeNote(note.midi, time, stepsToSec(step, note.durSteps), note.vel ?? 0.7);
      }
    }
  }
}

function runSchedulerTick(gen: number): void {
  schedulerTimer = null;

  if (gen !== musicGeneration || !musicRunning || !musicEnabled || isPageHidden()) {
    return;
  }
  if (!ctx || ctx.state !== 'running') {
    musicRunning = false;
    if (musicEnabled && !isPageHidden()) {
      armUnlockListeners();
    }
    return;
  }

  const now = ctx.currentTime;

  // Recover gracefully from main-thread stall or sleep without bursting notes
  if (nextStepTime < now - 0.25) {
    nextStepTime = now + 0.04;
  }

  let scheduled = 0;
  while (nextStepTime < now + SCHEDULE_AHEAD_SEC && scheduled < MAX_STEPS_PER_TICK) {
    scheduleBarStep(currentBar, currentStep, nextStepTime);

    nextStepTime += stepDurationSec(currentStep);
    currentStep++;
    if (currentStep >= STEPS_PER_BAR) {
      currentStep = 0;
      currentBar++;
      if (currentBar >= ARRANGEMENT.length) {
        currentBar = 0;
        loopCount++;
      }
    }
    scheduled++;
  }

  schedulerTimer = setTimeout(() => runSchedulerTick(gen), SCHEDULER_INTERVAL_MS);
}

function startMusicScheduler(): void {
  if (!ctx || ctx.state !== 'running' || !musicEnabled || isPageHidden()) return;

  musicGeneration++;
  const gen = musicGeneration;
  schedulerTimer = clearTimer(schedulerTimer);
  musicStopTimer = clearTimer(musicStopTimer);
  musicRunning = true;

  // Align gently onto the start of the current bar when resuming from a pause
  currentStep = 0;
  nextStepTime = ctx.currentTime + 0.06;

  runSchedulerTick(gen);
}

function stopMusicEngine(): void {
  musicGeneration++;
  musicRunning = false;
  schedulerTimer = clearTimer(schedulerTimer);
  musicStopTimer = clearTimer(musicStopTimer);

  if (!ctx || !musicBus) {
    stopVoices(activeMusicVoices, 0.02);
    return;
  }

  const fadeSec = 0.11;
  rampGain(musicBus.gain, 0, fadeSec);

  musicStopTimer = setTimeout(() => {
    musicStopTimer = null;
    if (!musicEnabled || isPageHidden()) {
      stopVoices(activeMusicVoices, 0.025);
    }
  }, 125);
}

// ============================================================================
// Public API
// ============================================================================

export function enableAudio(enabled: boolean): void {
  audioEnabled = Boolean(enabled);
  bindLifecycleListeners();

  if (audioEnabled) {
    sfxStopTimer = clearTimer(sfxStopTimer);
    attemptUnlockAndSync();
  } else {
    sfxStopTimer = clearTimer(sfxStopTimer);
    if (ctx && sfxBus) {
      const fadeSec = 0.035;
      rampGain(sfxBus.gain, 0, fadeSec);
      sfxStopTimer = setTimeout(() => {
        sfxStopTimer = null;
        if (!audioEnabled) {
          stopVoices(activeSfxVoices, 0.02);
        }
      }, 45);
    } else {
      stopVoices(activeSfxVoices, 0.02);
    }
    scheduleSuspendIfIdle();
  }
}

export function enableMusic(enabled: boolean): void {
  musicEnabled = Boolean(enabled);
  bindLifecycleListeners();

  if (musicEnabled) {
    musicStopTimer = clearTimer(musicStopTimer);
    attemptUnlockAndSync();
  } else {
    stopMusicEngine();
    scheduleSuspendIfIdle();
  }
}

export function sfx(name: string): void {
  if (!audioEnabled || isPageHidden()) return;
  if (typeof name !== 'string' || name.length === 0) return;

  const key = name.trim().toLowerCase();
  const nowMs = Date.now();
  const prevMs = lastSfxTime.get(key);
  if (prevMs !== undefined && nowMs - prevMs < SFX_MIN_INTERVAL_MS) {
    return;
  }
  lastSfxTime.set(key, nowMs);

  const audioCtx = ensureContext();
  if (!audioCtx) return;

  if (audioCtx.state !== 'running') {
    const requestedAt = Date.now();
    armUnlockListeners();
    try {
      const resumeResult = audioCtx.resume();
      if (resumeResult && typeof resumeResult.then === 'function') {
        resumeResult
          .then(() => {
            if (audioCtx !== ctx || audioCtx.state !== 'running') return;
            syncBusesAndTransport();
            if (audioEnabled && !isPageHidden() && Date.now() - requestedAt <= UNLOCK_SFX_GRACE_MS) {
              triggerSfx(key);
            }
          })
          .catch(() => {
            if (audioEnabled || musicEnabled) {
              armUnlockListeners();
            }
          });
      }
    } catch {
      if (audioEnabled || musicEnabled) {
        armUnlockListeners();
      }
    }
    return;
  }

  if (sfxBus && sfxBus.gain.value < SFX_BUS_GAIN * 0.5) {
    rampGain(sfxBus.gain, SFX_BUS_GAIN, 0.015);
  }
  if (masterBus && masterBus.gain.value < MASTER_GAIN * 0.5) {
    rampGain(masterBus.gain, MASTER_GAIN, 0.02);
  }

  triggerSfx(key);
}
