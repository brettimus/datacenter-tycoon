import { car, line, point, type Ctx } from './terrain.ts'
import type { State, Stats } from './sim.ts'
import { pos } from './world.ts'

const ink = '#263643',
  ivory = '#fff7de',
  amber = '#ffae29'
const pavement = '#767d88',
  shade = '#2c374766'

/** One unit is 1/16 of a tile. The origin is at the corner of the loading dock. */
const x = (u: number, v: number) => 2 * (u - v)
const y = (u: number, v: number) => u + v
function stripe(c: Ctx, u: number, v: number, a: number, b: number, color: string, z = 0) {
  line(c, x(u, v), y(u, v) - z, x(a, b), y(a, b) - z, color)
}

function box(
  c: Ctx,
  u: number,
  v: number,
  w: number,
  d: number,
  h: number,
  top: string,
  left = top,
  right = top,
  z = 0,
) {
  const centre = 2 * (w - d)
  for (let i = -2 * d; i < 2 * w; i++) {
    const far = Math.floor(Math.abs(i + 0.5) / 2)
    const near = w + d - Math.floor(Math.abs(i - centre + 0.5) / 2)
    const px = x(u, v) + i,
      py = y(u, v) - z
    c.fillStyle = top
    c.fillRect(px, py + far - h, 1, near - far)
    if (!h) continue
    const end = i === -2 * d || i === 2 * w - 1
    c.fillStyle = end ? ink : i < centre ? left : right
    c.fillRect(px, py + near - h, 1, h)
    c.fillStyle = ink
    c.fillRect(px, py + far - h, 1, 1)
    c.fillRect(px, py + near, 1, 1)
  }
}

function fence(c: Ctx, u: number, v: number, du: number, dv: number) {
  for (const z of [1, 5]) {
    stripe(c, u, v, u + du, v + dv, '#3c4952', z)
    stripe(c, u, v, u + du, v + dv, '#c6c7ae', z + 1)
  }
  for (let i = 0; i <= 4; i++) {
    const a = u + (du * i) / 4,
      b = v + (dv * i) / 4
    c.fillStyle = ink
    c.fillRect(x(a, b), y(a, b) - 7, 2, 8)
    c.fillStyle = '#9daab0'
    c.fillRect(x(a, b), y(a, b) - 7, 1, 6)
  }
}

function bollard(c: Ctx, u: number, v: number) {
  const px = x(u, v),
    py = y(u, v)
  c.fillStyle = shade
  c.fillRect(px, py, 5, 1)
  c.fillStyle = ink
  c.fillRect(px - 1, py - 5, 3, 6)
  c.fillStyle = amber
  c.fillRect(px - 1, py - 5, 2, 2)
  c.fillRect(px - 1, py - 2, 2, 1)
}

function freight(c: Ctx) {
  // Box truck backed up to the loading bay.
  box(c, 9, 2, 7, 14, 0, shade)
  box(c, 9, 2, 6, 14, 3, '#4c5969', '#48525d', '#44536a', 1)
  box(c, 9, 2, 6, 10, 10, ivory, '#d8d6bf', '#819197', 4)
  for (let z = 6; z < 9; z++) stripe(c, 15, 3, 15, 10, '#ef7326', z)
  stripe(c, 15, 3, 15, 6, '#ffd957', 9)
  box(c, 9, 12, 6, 4, 3, '#f78729', '#cc4321', '#a3321c', 4)
  box(c, 9, 12, 6, 4, 4, '#fa8b2a', '#395d77', '#254152', 7)
  stripe(c, 9, 12, 15, 12, ink, 11)
  stripe(c, 10, 16, 14, 16, '#92d8e6', 10)
  stripe(c, 10, 15, 14, 15, amber, 11)
  stripe(c, 15, 12, 15, 14, '#6facc3', 10)
  for (const v of [4, 7, 14]) {
    const px = x(15, v),
      py = y(15, v)
    c.fillStyle = ink
    c.fillRect(px - 2, py - 3, 5, 4)
    c.fillRect(px - 1, py - 4, 3, 6)
    c.fillStyle = '#b5bcc1'
    c.fillRect(px - 1, py - 2, 2, 2)
  }
  stripe(c, 10, 16, 14, 16, '#a4ada8', 2)
  c.fillStyle = '#fff9b8'
  c.fillRect(-13, 22, 2, 2)
  c.fillRect(-6, 25, 2, 2)
}

function crate(c: Ctx, u: number, v: number, z = 0) {
  box(c, u, v, 3, 3, 5, '#fdd18c', '#d99945', '#8e593a', z)
  stripe(c, u + 1, v, u + 1, v + 3, '#976a42', z + 5)
  stripe(c, u + 1, v + 3, u + 1, v + 3, ivory, z + 3)
}

// Bake the apron again only when a construction or demolition changes a plot.
let apron: HTMLCanvasElement | undefined
let previous = 0
function paint(mask: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 180
  canvas.height = 116
  const c = canvas.getContext('2d')!
  c.translate(74, 25)
  for (let j = 0; j < 6; j++) {
    if (!(mask & (1 << j))) continue
    const u = (j % 3) * 16,
      v = j < 3 ? 0 : 16
    box(c, u, v, 16, 16, 0, pavement)
    if (u === 0) {
      box(c, 0, v, 2, 16, 0, '#a0a799')
      stripe(c, 1, v, 1, v + 16, '#d8d3b6')
    }
    if (u === 32) {
      box(c, 46, v, 2, 16, 0, '#a0a799')
      stripe(c, 46, v, 46, v + 16, '#d8d3b6')
      for (let i = 0; i < 3; i++) stripe(c, 34, v + i * 7 + 1, 46, v + i * 7 + 1, '#e2e0c8')
      for (const i of [3, 10]) {
        stripe(c, 44, v + i, 44, v + i + 3, '#474f5a')
        stripe(c, 44, v + i, 44, v + i + 3, amber, 1)
      }
    }
    if (v === 16 && u !== 16) {
      box(c, u, 30, 16, 2, 0, '#a0a799')
      stripe(c, u, 31, u + 16, 31, '#d8d3b6')
    }
  }
  if (mask & 1) {
    for (const u of [8, 15]) stripe(c, u, 1, u, 15, '#f2ba59')
    for (const v of [2, 6, 10]) crate(c, 4, v)
    crate(c, 4, 4, 5)
    freight(c)
    fence(c, 1, 0, 0, 16)
  }
  if (mask & 2) {
    box(c, 16, 0, 16, 5, 0, '#66717e')
    for (let i = 0; i < 5; i++) stripe(c, 17 + 3 * i, 1, 17 + 3 * i, 4, amber)
    stripe(c, 16, 5, 31, 5, '#b88e54')
    // Painted arrow to the loading bay.
    for (let i = 0; i < 2; i++) {
      stripe(c, 21, 12 + i, 26, 12 + i, '#d9d4b8')
      stripe(c, 21, 12 + i, 23, 10 + i, '#d9d4b8')
      stripe(c, 21, 12 + i, 23, 14 + i, '#d9d4b8')
    }
    bollard(c, 17, 5)
    bollard(c, 30, 5)
  }
  if (mask & 4) {
    fence(c, 35, 1, 12, 0)
    car(c, x(39, 5), y(39, 5), 1, '#ffb940', false)
    car(c, x(39, 12), y(39, 12), 1, '#3493be', false)
    fence(c, 47, 0, 0, 16)
  }
  if (mask & 8) {
    box(c, 5, 21, 8, 7, 0, shade)
    box(c, 4, 21, 7, 6, 5, '#b7c7c7', '#d9dfcf', '#99aba8')
    box(c, 4, 21, 7, 6, 5, '#526978', '#5ea2b9', '#30536d', 5)
    box(c, 3, 20, 9, 8, 2, '#fff0bd', '#ff8337', '#bf492d', 10)
    box(c, 5, 22, 3, 3, 2, '#c6d5d9', '#acc0c6', '#576573', 12)
    stripe(c, 6, 23, 7, 23, '#72869a', 14)
    stripe(c, 4, 27, 11, 27, ivory, 9)
    stripe(c, 11, 21, 11, 27, '#77bdcf', 9)
    fence(c, 1, 16, 0, 16)
    fence(c, 1, 31, 12, 0)
    bollard(c, 14, 27)
  }
  if (mask & 16) {
    // Bridge the shoulder and leave the through lane clear.
    box(c, 16, 30, 16, 7, 0, '#737982')
    for (const u of [16, 31]) {
      stripe(c, u, 24, u, 35, '#d9d4b8')
      bollard(c, u, 28)
      bollard(c, u, 24)
    }
    for (let v = 18; v <= 32; v += 5) stripe(c, 24, v, 24, v + 2, '#ffde82')
    stripe(c, 17, 29, 23, 29, ivory)
    // Raised gate arm beside the inbound lane
    const px = x(16, 28),
      py = y(16, 28)
    for (let i = 0; i < 12; i++) {
      c.fillStyle = ink
      c.fillRect(px + Math.floor(i / 3), py - 6 - i, 3, 1)
      c.fillStyle = i % 6 < 3 ? '#d5402a' : ivory
      c.fillRect(px + Math.floor(i / 3), py - 6 - i, 2, 1)
    }
  }
  if (mask & 32) {
    car(c, x(39, 21), y(39, 21), 1, '#e45336', false)
    fence(c, 47, 16, 0, 16)
    fence(c, 33, 31, 12, 0)
  }
  return canvas
}

export function drawDetails(c: Ctx, _s: State, t: Stats, time: number): void {
  const dock = t.taken.get(pos(23, 25))
  if (dock?.kind !== 'hall' || dock.x !== 23 || dock.y !== 25) return
  let mask = 0
  for (let i = 0; i < 6; i++) {
    if (!t.taken.has(pos(23 + (i % 3), i < 3 ? 27 : 28))) mask |= 1 << i
  }
  if (!mask) return
  if (mask !== previous || !apron) {
    apron = paint(mask)
    previous = mask
  }
  const [a, b] = point(22.5, 26.5)
  c.drawImage(apron, a - 74, b - 25)
  if (mask & 16) {
    const before = c.fillStyle
    c.fillStyle = time % 1500 < 600 ? '#ff6517' : '#98332b'
    c.fillRect(a + x(16, 28) - 1, b + y(16, 28) - 7, 2, 2)
    c.fillStyle = before
  }
}
