import { earn, type Records } from './records.ts'
import { study } from './research.ts'
import './style.css'
import { enableAudio, enableMusic, sfx } from './audio.ts'
import { Scene, type Coord, type Tool } from './scene.ts'
import {
  record,
  daysInMonth,
  start,
  compute,
  date,
  check,
  place,
  remove,
  settle,
  sign,
  upgrade,
  enact,
  resolve,
  money,
  number,
  scenarios,
  catalog,
  refund,
  type State,
  type Building,
} from './sim.ts'
import { hud, forecast, panel, tools, type Options } from './ui.ts'
import { pos, N } from './world.ts'

const canvas = document.querySelector('canvas')!
const game = document.getElementById('game')!
const dialog = document.querySelector('dialog')!
const tip = document.getElementById('tip')!
const toast = document.getElementById('toast')!
const scene = new Scene(canvas)
const auto = 'dc-tycoon-v1',
  snapshot = auto + '-snapshot'
function read(key: string): State | undefined {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null')
    if (
      v?.version === 1 &&
      scenarios[v.scenario] &&
      Array.isArray(v.buildings) &&
      v.buildings.every((b: Building) => Object.hasOwn(catalog, b.kind))
    ) {
      compute(v)
      return v
    }
  } catch {}
}
const best: Records = { times: [], ribbons: [] }
try {
  const stored = JSON.parse(localStorage.getItem('dct-records') || 'null')
  if (Array.isArray(stored?.times) && Array.isArray(stored?.ribbons)) {
    best.times = stored.times.map(Number)
    best.ribbons = stored.ribbons.map(Boolean)
  }
} catch {}
const saved = read(snapshot)
const options: Options = {
  best,
  night: false,
  audio: false,
  music: false,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  slot: saved ? date(saved) : '',
}
let state = read(auto) || start(),
  stats = compute(state)
let speed = 1,
  lastSpeed = 1,
  screen = '',
  bulletin = '',
  selected: Building | undefined
let dirty = true,
  toastId = 0
let scrollTool = 0,
  tipTimer = 0
const keys = new Set<string>()
let undo: State | undefined
let saving = true
scene.still = options.reduced
if (state.scenario) scene.reset(state)
function notice(msg: string, sound = 'click', duration = 3000) {
  clearTimeout(toastId)
  toast.textContent = msg
  toast.style.display = 'block'
  if (sound) sfx(sound)
  toastId = window.setTimeout(() => (toast.style.display = 'none'), duration)
}
function store(key = auto) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return true
  } catch {
    if (saving || key !== auto) notice('Storage unavailable. Leave this tab open to keep playing.', 'error')
    saving = false
    return false
  }
}
function hideTip() {
  clearTimeout(tipTimer)
  tip.style.display = 'none'
}
function tooltip(msg: string, x: number, y: number) {
  if (!msg || dialog.open) return hideTip()
  tip.textContent = msg
  tip.style.display = 'block'
  tip.style.left = Math.max(6, Math.min(innerWidth - tip.offsetWidth - 6, x - tip.offsetWidth / 2)) + 'px'
  tip.style.top = Math.max(6, Math.min(innerHeight - tip.offsetHeight - 6, y)) + 'px'
}
function update() {
  hideTip()
  scrollTool = game.querySelector('.tools')?.scrollLeft || 0
  game.innerHTML = hud(state, stats, scene, speed, options.audio || options.music, !!undo)
  game.querySelector('.tools')!.scrollLeft = scrollTool
  canvas.className = scene.tool === 'select' ? '' : 'build'
  dirty = true
}
function refresh(previous?: State) {
  undo = previous
  stats = compute(state)
  const goal = check(state, stats)
  if (goal) notice(goal.title + '  +' + money(goal.reward), 'success')
  update()
  store()
}
function show(id: string) {
  const html = panel(id, state, stats, options, selected, bulletin)
  if (!html) return
  const scroll = id === screen ? dialog.querySelector('.page')?.scrollTop || 0 : 0
  screen = id
  hideTip()
  keys.clear()
  scene.pointer = scene.focus = scene.wire = null
  dialog.dataset.panel = id
  dialog.innerHTML = html
  dialog.setAttribute('aria-labelledby', 'page-title')
  if (!dialog.open) {
    dialog.showModal()
    sfx('open')
  }
  const page = dialog.querySelector('.page')!
  const cue = () =>
    dialog.classList.toggle('more', page.scrollHeight - page.scrollTop > page.clientHeight + 6)
  page.addEventListener('scroll', cue)
  page.scrollTop = scroll
  cue()
  dirty = true
}
function close() {
  if (screen === 'event') return
  screen = ''
  dialog.close()
  hideTip()
  if (state.lost && !state.extended) return show('ending')
  if (state.event >= 0) return show('event')
  dirty = true
}
function choose(k: Tool) {
  if (dialog.open) close()
  scene.tool = k
  scene.pointer = scene.wire = scene.focus = null
  update()
  const b = game.querySelector<HTMLButtonElement>('.tool.active')
  b?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
function setSpeed(n: number) {
  if (n) lastSpeed = n
  speed = n
  update()
}
function togglePause() {
  setSpeed(speed ? 0 : lastSpeed)
}
function changeState(v: State) {
  state = v
  selected = undefined
  speed = lastSpeed = 1
  scene.reset(v)
  scene.layer = 'normal'
  scene.tool = 'select'
  toast.style.display = 'none'
  refresh()
  close()
}
function rotate() {
  scene.layer = scene.layer === 'normal' ? 'power' : scene.layer === 'power' ? 'plots' : 'normal'
  notice(
    { normal: 'Normal view', power: 'Power grid • Live sites in yellow', plots: 'Plot boundaries' }[
      scene.layer
    ],
  )
  update()
}
function act(cmd: string) {
  const [a, v] = cmd.split(':'),
    n = Number(v)
  toast.style.display = 'none'
  hideTip()
  sfx('click')
  switch (a) {
    case 'close':
    case 'resume':
      close()
      break
    case 'start':
      changeState(start(n))
      break
    case 'save':
      if (store(snapshot)) {
        options.slot = date(state)
        show('menu')
        notice('Snapshot saved.', 'success')
        close()
      }
      break
    case 'load': {
      const v = read(snapshot)
      if (v) changeState(v)
      break
    }
    case 'audio':
      if (!dialog.open && (options.audio || options.music)) {
        options.audio = options.music = false
        enableMusic(false)
      } else options.audio = !options.audio
      enableAudio(options.audio)
      sfx('click')
      update()
      if (dialog.open) show('menu')
      break
    case 'night':
      scene.night = options.night = !options.night
      scene.layer = 'normal'
      update()
      if (dialog.open) show('menu')
      break
    case 'undo':
      if (undo) {
        undo.day = state.day
        state = undo
        selected = undefined
        scene.pointer = scene.focus = scene.wire = null
        refresh()
        notice('Last site change undone.')
      }
      break
    case 'music':
      options.music = !options.music
      enableMusic(options.music)
      update()
      show('menu')
      break
    case 'motion':
      scene.still = options.reduced = !options.reduced
      show('menu')
      break
    case 'power':
      scene.layer = 'power'
      close()
      update()
      break
    case 'locate': {
      const b = state.buildings.find((b) => !stats.online(b))
      if (b) scene.jump(b)
      scene.layer = 'power'
      close()
      choose('line')
      break
    }
    case 'layer':
      rotate()
      break
    case 'home':
      scene.home()
      dirty = true
      break
    case 'out':
    case 'in':
      scene.scale(a === 'in' ? 1 : -1)
      dirty = true
      break
    case 'speed':
      setSpeed(n)
      break
    case 'suggest':
      scene.home()
      choose('hall')
      break
    case 'tool':
      choose(v as Tool)
      break
    case 'sign':
      if (sign(state, n)) {
        refresh()
        show('contracts')
        sfx('cash')
        dialog.querySelector('.page')!.scrollTop = 0
      }
      break
    case 'study':
      if (study(state, n)) {
        refresh()
        show('research')
        dialog.querySelector('.page')!.scrollTop = 0
        sfx('success')
      }
      break
    case 'abandon':
      state.study = undefined
      refresh()
      show('research')
      break
    case 'enact':
      if (enact(state, n)) {
        refresh()
        show('council')
        sfx('success')
      }
      break
    case 'borrow':
    case 'repay': {
      const amount = a === 'borrow' ? 50000 : -50000
      if (state.debt + amount < 0 || state.debt + amount > 300000 || (amount < 0 && state.cash < -amount))
        return
      state.debt += amount
      state.cash += amount
      refresh()
      show('finance')
      sfx('cash')
      break
    }
    case 'choice': {
      const before = state.cash,
        price = state.price,
        quota = state.quota
      bulletin = resolve(state, n)
      const difference = state.cash - before
      const effects = [
        difference ? (difference > 0 ? '+' : '') + money(difference) : '',
        state.price !== price ? 'Spot rate ' + price + '% → ' + state.price + '%' : '',
        state.quota !== quota ? 'Grid ' + quota + ' → ' + state.quota + ' MW' : '',
        compute(state).support !== stats.support
          ? 'Approval ' + stats.support + '% → ' + compute(state).support + '%'
          : '',
      ].filter(Boolean)
      if (effects.length) bulletin += '<p class="changes">' + effects.join(' · ') + '</p>'
      refresh()
      show('result')
      break
    }
    case 'upgrade':
    case 'remove': {
      if (!selected) return
      const previous = structuredClone(state)
      const e = a === 'upgrade' ? upgrade(state, selected) : remove(state, selected)
      close()
      if (e) notice(e, 'error')
      else {
        choose('select')
        sfx(a === 'remove' ? 'remove' : 'build')
        scene.burst(selected)
        refresh(previous)
      }
      break
    }
    case 'continue':
      state.extended = true
      store()
      close()
      break
    default:
      show(a)
  }
}
document.addEventListener('click', (e) => {
  const target = e.target as HTMLElement
  const b = target.closest<HTMLElement>('[data-a]')
  if (b) return act(b.dataset.a!)
  if (target === dialog) {
    const r = dialog.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY > r.bottom || e.clientY < r.top) close()
  }
})
dialog.addEventListener('cancel', (e) => {
  e.preventDefault()
  close()
})
game.addEventListener('pointerover', (e) => {
  if (e.pointerType === 'touch') return
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-tip]')
  if (!b || b.matches('.tool.active')) return
  const r = b.getBoundingClientRect()
  const top =
    b.closest('.time')?.getBoundingClientRect().top ??
    (b.matches('.tool') ? document.querySelector('.hint')?.getBoundingClientRect().top : null) ??
    r.top
  hideTip()
  tipTimer = window.setTimeout(
    () => tooltip(b.dataset.tip!, r.x + r.width / 2, r.top < innerHeight / 2 ? r.bottom + 6 : top - 42),
    280,
  )
})
game.addEventListener('pointerout', hideTip)
canvas.oncontextmenu = (e) => {
  e.preventDefault()
  choose('select')
}
let down: { px: number; py: number; id: number; pan: boolean; force: boolean } | undefined
const pointers = new Map<number, Coord>()
let pinch = 0
function distance() {
  const [a, b] = [...pointers.values()]
  return Math.hypot(a.x - b.x, a.y - b.y)
}
function hover(e: PointerEvent) {
  const px = e.clientX,
    py = e.clientY
  scene.pointer = scene.coord(px, py)
  scene.focus = null
  dirty = true
  if (scene.tool === 'select' || scene.tool === 'remove') {
    scene.focus = scene.hit(state, stats, px, py) || null
    const b = scene.focus
    canvas.className = b ? 'inspect' : scene.tool === 'select' ? '' : 'build'
    if (!b || e.pointerType === 'touch') return hideTip()
    tooltip(
      catalog[b.kind][0] +
        ' • ' +
        (scene.tool === 'remove'
          ? 'Recover ' + money(refund(b))
          : stats.online(b)
            ? 'Level ' + b.level
            : 'Disconnected'),
      px,
      py + 24,
    )
  } else {
    const q = scene.plan(state, stats)
    tooltip(
      q.error ||
        money(q.cost) +
          (q.list.length > 1 ? ' • ' + q.list.length + ' poles' : '') +
          ' · ' +
          forecast(state, stats, q.list),
      px,
      py + 34,
    )
  }
}
canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 2) return
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (pointers.size >= 2) {
    pinch = distance()
    down = undefined
    scene.wire = scene.pointer = null
    hideTip()
    return
  }
  down = { px: e.clientX, py: e.clientY, id: e.pointerId, pan: false, force: e.button === 1 || e.shiftKey }
  hover(e)
  if (scene.tool === 'line' && !down.force) scene.wire = scene.pointer
})
canvas.addEventListener('pointermove', (e) => {
  const prev = pointers.get(e.pointerId)
  if (prev) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (pointers.size > 1) {
    const d = distance()
    if (Math.abs(d - pinch) > 35) {
      scene.scale(d > pinch ? 1 : -1)
      pinch = d
      dirty = true
    }
    return
  }
  if (down && down.id === e.pointerId && prev) {
    if (Math.hypot(e.clientX - down.px, e.clientY - down.py) > 5) down.pan = true
    if ((down.pan && !scene.wire) || down.force) {
      scene.pan(e.clientX - prev.x, e.clientY - prev.y)
      scene.pointer = scene.focus = null
      hideTip()
      dirty = true
      return
    }
  }
  hover(e)
})
canvas.addEventListener('pointerleave', () => {
  scene.pointer = scene.focus = null
  hideTip()
  dirty = true
})
canvas.addEventListener('pointercancel', (e) => {
  pointers.delete(e.pointerId)
  down = undefined
  scene.wire = scene.pointer = null
  hideTip()
  dirty = true
})
canvas.addEventListener('pointerup', (e) => {
  pointers.delete(e.pointerId)
  if (!down || down.id !== e.pointerId) return
  const tap = (!down.pan || scene.wire) && !down.force
  down = undefined
  if (!tap) return
  hover(e)
  const plan = scene.plan(state, stats),
    b = scene.focus,
    p = scene.pointer!
  scene.wire = scene.pointer = scene.focus = null
  hideTip()
  if (scene.tool === 'select' || scene.tool === 'remove') {
    if (b) {
      selected = b
      show('site')
    } else if (p.x >= 0 && p.x < N && p.y >= 0 && p.y < N && scene.world[pos(p.x, p.y)].ground === 'lot')
      show('council')
    return
  }
  if (plan.error) {
    notice(plan.error, 'error')
    return
  }
  if (!plan.list.length) return
  const priorOffline = stats.offline
  const previous = structuredClone(state)
  for (const item of plan.list) {
    place(state, stats, scene.world, item)
    scene.burst(item)
  }
  notice(
    '−' + money(plan.cost) + ' • ' + catalog[plan.list[0].kind][0],
    scene.tool === 'line' ? 'wire' : 'build',
    1600,
  )
  refresh(previous)
  if (stats.offline > priorOffline) notice('Connect the red sites with a power line.', 'alert')
  if (
    ['solar', 'wind', 'battery'].includes(scene.tool) &&
    stats.online(plan.list[0]) &&
    stats.available === stats.transformer
  )
    notice('Local power connected. Substations limit the campus to ' + stats.transformer + ' MW.', 'wire')
  if (scene.tool !== 'line') choose('select')
})
let wheelTime = 0
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    if (performance.now() - wheelTime < 85) return
    wheelTime = performance.now()
    scene.scale(e.deltaY < 0 ? 1 : -1, e.clientX, e.clientY)
    hideTip()
    dirty = true
  },
  { passive: false },
)
document.addEventListener('keydown', (e) => {
  if (!dialog.open && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    act('undo')
    return
  }
  if (dialog.open || e.altKey || e.ctrlKey || e.metaKey) return
  const k = e.key.toLowerCase()
  if (e.repeat) return
  if (k === ' ') {
    e.preventDefault()
    togglePause()
  } else if (k === 'escape') scene.tool === 'select' ? show('menu') : choose('select')
  else if (k === 'g') rotate()
  else if (k === 'h') act('home')
  else if (k === 'n') act('night')
  else if (k === '=' || k === '+') act('in')
  else if (k === '-') act('out')
  else if (Number(k) > 0 && Number(k) <= 9) choose(tools[Number(k)])
  else keys.add(k)
})
document.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()))
window.addEventListener('resize', () => {
  scene.resize()
  dirty = true
})
window.addEventListener('blur', () => keys.clear())
window.addEventListener('pagehide', () => store())
document.addEventListener('visibilitychange', () => {
  if (document.hidden) store()
})
let prev = 0,
  painted = 0
function frame(now: number) {
  const elapsed = Math.min(100, now - prev)
  prev = now
  if (!document.hidden && !dialog.open) {
    if (keys.size) {
      const key = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
      scene.pan(
        (key('a', 'arrowleft') - key('d', 'arrowright')) * elapsed * 0.6,
        (key('w', 'arrowup') - key('s', 'arrowdown')) * elapsed * 0.6,
      )
      dirty = true
    }
    if (speed) {
      const old = Math.floor(state.day)
      const days = daysInMonth(state.month)
      state.day += (elapsed / 24000) * days * [0, 1, 3, 8][speed]
      if (state.day >= days + 1) {
        const won = state.won
        const urgent = !!stats.fines || stats.offline || stats.load > stats.available
        const notes = settle(state)
        const awards = earn(best, state, stats)
        if (awards.length || (!won && state.won)) {
          try {
            localStorage.setItem('dct-records', JSON.stringify(best))
          } catch {}
          for (const award of awards) {
            const text = 'Blue ribbon • ' + award
            record(state, text)
            notes.unshift(text)
            state.bulletins?.unshift(text)
          }
        }
        refresh()
        if ((state.lost && !state.extended) || (state.won && !won)) show('ending')
        else if (state.defaults?.length) show('default')
        else if (state.event >= 0) show('event')
        else if (!urgent && speed > 1 && (stats.fines || stats.offline || stats.load > stats.available)) {
          setSpeed(0)
          notice('Clock paused. Check the campus warning.', 'alert')
        } else if (notes.length) notice(notes.join(' '), 'alert', 6200)
        else
          notice(
            (state.history.at(-1)!.net > 0 ? '+' : '') + money(state.history.at(-1)!.net) + ' • Month closed',
            'cash',
            1700,
          )
      } else if (old !== Math.floor(state.day)) document.getElementById('date')!.textContent = date(state)
    }
  }
  if (dirty || (!document.hidden && !dialog.open && !scene.still && now - painted >= 41)) {
    scene.paint(state, stats, now)
    painted = now
    dirty = false
  }
  requestAnimationFrame(frame)
}
// Draw before the first animation callback, including on a throttled or restored tab.
scene.paint(state, stats, 0)
update()
if (state.lost && !state.extended) show('ending')
else if (state.event >= 0) show('event')
requestAnimationFrame(frame)
