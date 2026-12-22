import { diamond, line, type Ctx } from './terrain.ts'
import { random } from './world.ts'

type Phase = 'ready' | 'empty' | 'construction'
type Finish = readonly [shade: string, mid: string, light: string, glint: string]
const ink = '#243547',
  chalk = '#fff8dc',
  gold = '#ffbf30',
  black = '#192c3c'
const white: Finish = ['#71859a', '#b7c8ce', '#ecebd9', '#fffef3']
const red: Finish = ['#912d3b', '#c83433', '#f34a32', '#ff7a56']
const metal: Finish = ['#374d65', '#63798b', '#92a7ad', '#c8d3cd']
const blue: Finish = ['#192d47', '#20456b', '#33648b', '#5f96b3']

function rect(c: Ctx, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color
  c.fillRect(Math.round(x), Math.round(y), w, h)
}

function oval(c: Ctx, x: number, y: number, w: number, h: number, color: string) {
  for (let i = -h; i <= h; i++) {
    const r = Math.round(w * Math.sqrt(1 - (i / (h + 0.25)) ** 2))
    rect(c, x - r, y + i, 2 * r + 1, 1, color)
  }
}

function shine(d: number, coat: Finish) {
  return coat[d > 0.76 ? 0 : d > 0.24 ? 1 : d < -0.68 ? 2 : d < -0.12 ? 3 : 2]
}

function engine(c: Ctx, x: number, y: number, r: number) {
  for (let j = 0; j < 7; j++) {
    const w = r - Math.floor(j * 0.45)
    rect(c, x - w, y - j, w * 2 + 1, 1, ink)
    rect(c, x - w + 1, y - j, w, 1, j % 3 ? metal[1] : metal[2])
  }
  oval(c, x, y, r, 2, ink)
  oval(c, x, y, r - 1, 1, '#101f2a')
}

// Each vertical slice follows the curved seam of the tank. The white
// reflection sits left of center, facing the same sun as the data halls.
function fuselage(c: Ctx, x: number, r: number, h: number, cone: number, small: boolean) {
  const bottom = small ? -10 : -7
  engine(c, x, bottom, small ? 4 : 7)
  const base = bottom - 8
  const shoulder = base - h
  for (let i = -r; i <= r; i++) {
    const d = i / r,
      edge = Math.abs(i) === r
    const dy = Math.round(Math.sqrt(1 - d * d) * (small ? 2 : 4))
    const tip = shoulder - Math.round(cone * Math.sqrt(1 - Math.abs(d)))
    const px = x + i
    rect(c, px, tip, 1, base + dy - tip, ink)
    if (edge) continue
    rect(c, px, tip + 2, 1, shoulder + dy - tip - 2, shine(d, red))
    rect(c, px, shoulder + dy + 1, 1, h - 2, shine(d, white))
    const band = (z: number, height: number, coat: Finish) =>
      rect(c, px, base + dy - z - height, 1, height, shine(d, coat))
    band(1, small ? 4 : 6, blue)
    band(small ? 5 : 7, 2, red)
    band(h - 5, 1, metal)
    if (small) {
      band(11, 2, metal)
      band(25, 3, red)
    } else {
      band(10, 4, metal)
      band(35, 2, metal)
      band(46, 1, metal)
      band(52, 4, red)
      const even = Math.floor((i + r) / 4) % 2 === 0
      band(even ? 38 : 42, 4, blue)
      if (i === 6 || i === -8) band(15, 18, metal)
    }
  }
  if (small) return
  line(c, x - 3, shoulder - 16, x - 6, shoulder - 9, '#ffc281')
  rect(c, x - 6, shoulder - 8, 1, 4, '#ffc281')
  rect(c, x - 3, shoulder - 16, 1, 2, chalk)
  // Crew capsule window and a three-stripe chevron on the lower stage.
  oval(c, x - 2, shoulder + 15, 6, 6, metal[1])
  oval(c, x - 2, shoulder + 15, 5, 5, ink)
  oval(c, x - 2, shoulder + 15, 4, 4, '#175183')
  rect(c, x - 5, shoulder + 13, 4, 2, '#4fd5e8')
  rect(c, x - 4, shoulder + 12, 2, 2, chalk)
  for (let j = 0; j < 3; j++) {
    line(c, x - 6, -38 + 4 * j, x - 2, -41 + 4 * j, j ? blue[1] : red[1], 2)
    line(c, x - 2, -41 + 4 * j, x + 3, -38 + 4 * j, j ? blue[1] : red[1], 2)
  }
}

function rocket(c: Ctx) {
  for (const sign of [-1, 1]) {
    const x = 14 * sign
    for (let i = 0; i < 10; i++) {
      const px = x + sign * i,
        y = -38 + i * 2
      rect(c, px, y, 1, -8 - y, ink)
      if (i < 9) rect(c, px, y + 3, 1, -13 - y, sign < 0 ? red[2] : red[1])
    }
    fuselage(c, x, 5, 34, 15, true)
  }
  fuselage(c, 0, 10, 77, 25, false)
}

function tank(c: Ctx, x: number, y: number) {
  oval(c, x + 4, y, 10, 4, '#24354760')
  oval(c, x, y, 7, 4, ink)
  oval(c, x, y - 18, 7, 5, ink)
  oval(c, x, y - 18, 6, 4, chalk)
  for (let i = -7; i <= 7; i++) {
    const dy = Math.round(Math.sqrt(49 - i * i) / 2)
    rect(c, x + i, y - 18, 1, 18 + dy, ink)
    if (Math.abs(i) === 7) continue
    rect(c, x + i, y - 19, 1, 18 + dy, shine(i / 7, white))
    rect(c, x + i, y - 16 + dy, 1, 3, shine(i / 7, red))
    rect(c, x + i, y - 5 + dy, 1, 2, shine(i / 7, metal))
  }
  rect(c, x - 1, y - 26, 3, 5, ink)
  rect(c, x - 1, y - 26, 2, 2, gold)
}

function apron(c: Ctx) {
  diamond(c, 4, 1, 62, '#25433056')
  diamond(c, 0, 0, 62, '#566576', ink)
  diamond(c, 0, -3, 62, '#adb3ae', ink)
  diamond(c, 0, -3, 58, '#788392', '#d7d4be')
  for (const k of [-1, 1]) {
    for (let i = -24; i <= 12; i += 12) {
      line(c, i * k - 24, i / 2 + k * 12 - 3, i * k + 24, i / 2 - k * 12 - 3, '#666e79')
    }
    for (let i = 0; i < 5; i++) {
      line(c, (6 + i * 9) * k, 19 - i * 4.5, (9 + i * 9) * k, 20 - i * 4.5, '#394554', 3)
      line(c, (8 + i * 9) * k, 18 - i * 4.5, (11 + i * 9) * k, 19 - i * 4.5, gold, 3)
    }
  }
  // Blast trench, burn ring, tie-downs and the apron access road.
  diamond(c, -14, 8, 24, '#4f6170')
  line(c, -31, 8, -15, 16, '#dedccc')
  line(c, -25, 5, -9, 13, '#dedccc')
  for (let i = 0; i < 4; i++) line(c, -28 + i * 4, 8 + i * 2, -24 + i * 4, 6 + i * 2, '#233c51')
  oval(c, 4, -4, 26, 14, ink)
  oval(c, 4, -6, 25, 13, '#c2c6bb')
  oval(c, 4, -6, 22, 11, '#6d7f87')
  oval(c, 4, -6, 19, 9, black)
  oval(c, 5, -5, 16, 7, '#394455')
  for (const sign of [-1, 1]) {
    for (const x of [-14, 0, 14]) rect(c, 3 + x, -7 + sign * (x ? 9 : 12), 3, 2, ink)
    rect(c, 4 + sign * 23, -8, 3, 4, ink)
  }
  for (let i = 0; i < 3; i++) {
    const x = 25 + i * 4
    line(c, x, -6, x + 5, 1, ink, 2)
    line(c, x, -6, x + 5, 1, '#c3cabc')
  }
  // Two hold-down piers on either side of the exhaust duct.
  for (const sign of [-1, 1]) {
    const x = 4 + sign * 13
    rect(c, x - 5, -12, 11, 12, ink)
    rect(c, x - 4, -11, 9, 3, gold)
    rect(c, x - 4, -7, 3, 6, metal[2])
    rect(c, x + 1, -7, 2, 6, metal[1])
  }
  tank(c, 39, -7)
  tank(c, 30, -1)
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const px = sign * (37 + 8 * j),
        py = 7 - 4 * j
      rect(c, px, py - 5, 3, 6, ink)
      rect(c, px, py - 5, 2, 2, gold)
    }
  }
}

function tower(c: Ctx, floors: number) {
  oval(c, -30, -5, 14, 6, ink)
  oval(c, -30, -7, 13, 5, metal[2])
  for (let j = 0; j < floors; j++) {
    const y = -9 - j * 17
    const color = j % 2 === 0 ? red : white
    for (let k = 0; k < 2; k++) {
      const x = -39 + 11 * k
      const v = y + (k === 0 ? 0 : 5)
      const slope = k === 0 ? 5 : -5
      for (const z of [0, -15]) {
        line(c, x, v + z, x + 11, v - 15 - z + slope, ink, 2)
        line(c, x, v + z, x + 11, v - 15 - z + slope, color[k ? 0 : 2])
      }
      line(c, x, v, x + 11, v + slope, ink, 3)
      line(c, x, v, x + 11, v + slope, metal[k ? 1 : 3])
    }
    for (const x of [-39, -28, -17]) {
      const bottom = y + (x === -28 ? 5 : 0)
      rect(c, x - 1, bottom - 16, 4, 17, ink)
      rect(c, x, bottom - 16, 2, 15, color[x === -17 ? 1 : 2])
      rect(c, x - 1, bottom - 2, 4, 1, gold)
    }
    for (let z = 2; z < 17; z += 3) rect(c, -43, y - z, 4, 1, metal[1])
    rect(c, -43, y - 16, 1, 17, ink)
  }
  // A pair of floodlights on the outside of the top deck.
  const cap = -9 - floors * 17
  diamond(c, -27, cap, 14, ink)
  diamond(c, -27, cap - 2, 14, red[2], ink)
  line(c, -34, cap - 3, -24, cap + 2, chalk)
  rect(c, -31, cap - 22, 2, 21, ink)
  rect(c, -31, cap - 19, 1, 13, chalk)
  rect(c, -21, cap - 15, 2, 13, ink)
  rect(c, -43, cap - 4, 9, 5, ink)
  rect(c, -42, cap - 3, 3, 2, chalk)
  rect(c, -38, cap - 3, 3, 2, chalk)
}

function arms(c: Ctx, opening: number) {
  for (const y of [-81, -51, -25]) {
    const x = Math.round(-7 - opening * 11)
    line(c, -21, y + 8, x, y, ink, 2)
    rect(c, -27, y - 3, x + 29, 5, ink)
    rect(c, -26, y - 2, x + 27, 2, red[2])
    rect(c, -26, y - 6, x + 27, 1, gold)
    for (let i = -26; i < x; i += 4) rect(c, i, y - 6, 1, 3, gold)
  }
}

function crane(c: Ctx) {
  // Mobile crane lifting the next section of the service tower.
  oval(c, 14, 5, 17, 7, '#17243552')
  rect(c, 1, -6, 24, 11, ink)
  rect(c, 2, -5, 22, 6, gold)
  rect(c, 10, -14, 13, 11, ink)
  rect(c, 11, -13, 11, 8, '#5eafc4')
  rect(c, 12, -13, 3, 7, '#c0e0d9')
  rect(c, 17, -13, 1, 8, ink)
  for (const x of [6, 20]) {
    oval(c, x, 4, 4, 4, ink)
    oval(c, x, 4, 2, 2, metal[2])
  }
  line(c, 3, -6, -16, -69, ink, 6)
  line(c, 4, -6, -15, -69, gold, 4)
  line(c, 4, -6, -15, -69, '#ffe585')
  for (let i = 0; i < 4; i++) line(c, -3 - i * 3, -28 - i * 10, 1 - i * 3, -29 - i * 10, ink)
  line(c, -9, -67, 19, -14, ink)
  oval(c, -13, -68, 4, 4, ink)
  oval(c, -13, -68, 3, 3, gold)
}

const sprites = new Map<string, HTMLCanvasElement>()
function stamp(c: Ctx, x: number, y: number, name: string, draw: (ctx: Ctx) => void) {
  let sprite = sprites.get(name)
  if (!sprite) {
    sprite = document.createElement('canvas')
    sprite.width = 144
    sprite.height = 164
    const g = sprite.getContext('2d')!
    g.translate(72, 128)
    draw(g)
    sprites.set(name, sprite)
  }
  c.drawImage(sprite, x - 72, y - 128)
}

function pad(c: Ctx) {
  apron(c)
  tower(c, 5)
}
function assembly(c: Ctx) {
  apron(c)
  tower(c, 2)
  crane(c)
}

export function drawPad(c: Ctx, x: number, y: number, time: number, phase: Phase, flight: number): void {
  c.save()
  c.translate(Math.round(x), Math.round(y))
  c.imageSmoothingEnabled = false
  const work = phase === 'construction' && flight < 0
  if (work) {
    stamp(c, 0, 0, 'work', assembly)
    const hook = -40 + Math.round(6 * Math.sin(time / 1000))
    line(c, -14, -68, -14, hook, ink)
    line(c, -14, hook, -20, hook + 5, ink)
    line(c, -14, hook, -8, hook + 5, ink)
    rect(c, -21, hook + 5, 15, 4, ink)
    rect(c, -21, hook + 6, 15, 2, red[2])
  } else {
    stamp(c, 0, 0, 'pad', pad)
    const ready = phase === 'ready' && flight < 0
    const open = ready ? 0 : flight < 0 ? 1 : Math.min(1, flight * 9)
    arms(c, open)
    if (ready || (flight >= 0 && flight < 0.38)) {
      const t = Math.max(0, flight) / 0.38
      c.globalAlpha = 1 - t
      oval(c, 15 + Math.round(35 * t), -3, 21, 5, '#141d3166')
      c.globalAlpha = 1
    }
    if (ready) {
      stamp(c, 4, 0, 'ship', rocket)
      // A brief spill of cold vapor from the fill valve.
      if (time) {
        for (let i = 0; i < 6; i++) {
          const p = ((time + i * 95) % 5300) / 1100
          if (p < 1) cloud(c, 14 + p * 19, -69 + 11 * p, 2 + 5 * p, 0.76 * (1 - p))
        }
      }
    }
  }
  const top = work ? -65 : -116
  const flash = time % 1300 < 370
  rect(c, -32, top - 1, 4, 3, ink)
  rect(c, -32, top - 1, 3, 2, flash ? red[2] : red[0])
  if (flash) {
    rect(c, -31, top - 1, 1, 1, chalk)
    halo(c, -31, top, 7, 0.5)
  }
  c.restore()
}

// The smoke is built from pixel sprites. Each puff is baked once at its final
// resolution so overlapping puffs can fade as a unit without seams.
const clouds = new Map<number, HTMLCanvasElement>()
function cloud(c: Ctx, x: number, y: number, radius: number, opacity: number) {
  const r = Math.round(radius)
  if (r < 1 || opacity <= 0) return
  let sprite = clouds.get(r)
  if (!sprite) {
    sprite = document.createElement('canvas')
    sprite.width = sprite.height = 2 * r + 1
    const g = sprite.getContext('2d')!
    const h = Math.ceil(0.7 * r),
      cap = Math.ceil(0.55 * r)
    oval(g, r, r + Math.floor(r * 0.25), r, h, '#86919f')
    oval(g, r, r, r, h, '#b9c3c6')
    oval(g, r, r - 1, r, h - 1, '#deded2')
    oval(g, r - Math.floor(r * 0.25), cap, cap, cap, '#f7f2de')
    oval(g, r + Math.floor(r * 0.37), r - 2, cap, cap, '#e8e8d8')
    oval(g, cap, cap, Math.floor(cap * 0.62), Math.floor(cap * 0.6), '#fffdf0')
    clouds.set(r, sprite)
  }
  c.globalAlpha = opacity
  c.drawImage(sprite, Math.round(x) - r, Math.round(y) - r)
  c.globalAlpha = 1
}

let flare: HTMLCanvasElement | undefined
function halo(c: Ctx, x: number, y: number, r: number, brightness: number) {
  if (!flare) {
    flare = document.createElement('canvas')
    flare.width = flare.height = 96
    const g = flare.getContext('2d')!
    const brush = g.createRadialGradient(48, 48, 1, 48, 48, 48)
    brush.addColorStop(0, '#fffa94')
    brush.addColorStop(0.24, '#ffac34de')
    brush.addColorStop(0.55, '#ff702771')
    brush.addColorStop(1, '#ff481700')
    g.fillStyle = brush
    g.fillRect(0, 0, 96, 96)
  }
  c.globalAlpha = brightness
  c.drawImage(flare, x - r, y - r, 2 * r, 2 * r)
  c.globalAlpha = 1
}

// Stay on the hold-downs during ignition, then accelerate past the top
// of the view. The plume samples this same trajectory at earlier times.
function height(flight: number) {
  const t = Math.max(0, (flight - 0.1) / 0.9)
  return Math.round(680 * t * t * (0.4 + 0.6 * t) + 500 * t ** 7)
}

function exhaust(c: Ctx, x: number, y: number, width: number, length: number, tick: number) {
  for (let j = 0; j < length; j++) {
    const f = j / length
    const distortion = Math.sin(f * 14 - tick) * width * 0.18
    const size = Math.round((1 - f) * width * (0.9 + f + random(j + tick * 37) * 0.32))
    const dx = x + Math.round(distortion * f)
    rect(c, dx - size, y + j, size * 2 + 1, 1, '#ed5127')
    if (size > 1) rect(c, dx - size + 1, y + j, size * 2 - 1, 1, '#ffae16')
    if (size > 2) rect(c, dx - size + 2, y + j, size * 2 - 3, 1, '#ffe342')
    const core = Math.round(width * (0.72 - f))
    if (core > 0) rect(c, dx - core, y + j, core * 2 + 1, 1, '#fffde3')
  }
}

function groundSmoke(c: Ctx, flight: number, front: boolean) {
  for (let i = 0; i < 26; i++) {
    const seed = i * 17 + (front ? 100 : 200)
    const p = (flight - i * 0.015) / (0.32 + 0.15 * random(seed + 3))
    if (p < 0 || p >= 1) continue
    const sign = i % 2 ? 1 : -1
    const dx = sign * (9 + (45 + 31 * random(seed)) * (1 - (1 - p) ** 3))
    const lift = (15 + random(seed + 1) * 28) * p * p
    const y = (front ? 8 : -8) - lift + random(seed + 4) * 9
    const r = (front ? 6 : 8) + (10 + 16 * random(seed + 2)) * Math.sqrt(p)
    cloud(c, dx, y, r, Math.min(1, p * 12, (1 - p) * 1.65))
  }
}

export function drawLiftoff(c: Ctx, x: number, y: number, time: number, flight: number): void {
  if (flight < 0 || flight >= 1) return
  const lift = height(flight)
  const tick = Math.floor(time / 55)
  const heat = Math.min(1, flight * 18)
  const flame = Math.round(heat * (45 + 8 * random(tick)))
  const shake = flight > 0 && flight < 0.19 && time ? (tick % 3) - 1 : 0
  c.save()
  c.translate(Math.round(x) + 4, Math.round(y))
  c.imageSmoothingEnabled = false
  groundSmoke(c, flight, false)
  // Older exhaust rolls outwards and disperses as the vehicle climbs.
  for (let i = 0; i < 100; i++) {
    const emitted = i / 100
    const p = (flight - emitted) / 0.38
    if (p < 0 || p >= 1) continue
    const dx = (random(i * 19) * 2 - 1) * (7 + p * 19) + p * 15
    const dy = -height(emitted) + p * 18
    const r = 4 + Math.sqrt(p) * (9 + random(i + 100) * 15)
    const opacity = Math.min(0.76, p * 5, (1 - p) * 1.25, (1 - flight) * 3)
    cloud(c, dx, dy, r, opacity * heat)
  }
  if (flight < 0.39) {
    halo(c, 0, -2, 56, Math.max(0, 1 - flight * 2.45) * heat)
    c.globalAlpha = heat * Math.min(1, (0.39 - flight) * 12)
    for (let i = 0; i < 24; i++) {
      const p = (flight * 9 + random(i + 1)) % 1
      const d = (i % 2 ? 1 : -1) * (10 + 38 * p)
      const h = 25 * random(i + 99) * (1 - p) * p * 4
      rect(c, d, 4 - h, 2, 1, i % 3 ? gold : chalk)
    }
  }
  c.translate(shake, -lift)
  halo(c, 0, 3, 36, heat * 0.84)
  exhaust(c, -14, -10, 4, Math.min(lift + 14, Math.floor(flame * 0.63)), tick)
  exhaust(c, 14, -10, 4, Math.min(lift + 14, Math.floor(flame * 0.71)), tick + 7)
  exhaust(c, 0, -7, 7, Math.min(lift + 15, flame), tick)
  stamp(c, 0, 0, 'ship', rocket)
  c.translate(-shake, lift)
  groundSmoke(c, flight, true)
  c.restore()
}
