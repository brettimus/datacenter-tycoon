import type { State, Stats, Building } from './sim.ts'
import { catalog } from './sim.ts'
import { N, pos, type Tile } from './world.ts'
import { point, line, type Ctx } from './terrain.ts'
import { drawFacility } from './sprites.ts'
import { drawScenery } from './village.ts'

const amber = '#ffae45',
  ice = '#45ceff',
  red = '#ff4e3b',
  cream = '#fff6ba'
const glows = new Map<string, HTMLCanvasElement>()

// Small cached pools of light, rendered at the same resolution as the scenery.
function glow(c: Ctx, x: number, y: number, w: number, h: number, color: string, alpha: number) {
  let brush = glows.get(color)
  if (!brush) {
    brush = document.createElement('canvas')
    brush.width = brush.height = 96
    const g = brush.getContext('2d')!
    const gradient = g.createRadialGradient(48, 48, 0, 48, 48, 48)
    gradient.addColorStop(0, color)
    gradient.addColorStop(0.21, color + 'af')
    gradient.addColorStop(0.55, color + '4a')
    gradient.addColorStop(1, color + '00')
    g.fillStyle = gradient
    g.fillRect(0, 0, 96, 96)
    glows.set(color, brush)
  }
  c.globalAlpha = alpha
  c.drawImage(brush, x - w, y - h, w * 2, h * 2)
  c.globalAlpha = 1
}

function lamp(c: Ctx, x: number, y: number, facing: number) {
  const xx = x + facing * 7
  glow(c, xx, y, 35, 18, amber, 0.58)
  glow(c, xx, y - 10, 14, 21, amber, 0.28)
  line(c, x, y, x + facing * 8, y + 4, '#322f485f', 2)
  c.fillStyle = '#16223b'
  c.fillRect(x - 1, y - 21, 2, 22)
  c.fillRect(x - 2, y - 4, 4, 5)
  line(c, x - 1, y - 22, xx, y - 21, '#17213c', 2)
  line(c, x, y - 20, x, y - 3, '#d7965f')
  c.fillStyle = '#2c3352'
  c.fillRect(xx - 3, y - 23, 7, 3)
  glow(c, xx, y - 20, 19, 19, amber, 0.82)
  c.fillStyle = '#ffcf52'
  c.fillRect(xx - 3, y - 21, 6, 3)
  c.fillStyle = '#fff9cd'
  c.fillRect(xx - 3, y - 21, 6, 2)
}

// Reuse the window coordinates of the village sprites, including dark rooms.
function village(c: Ctx, tile: Tile) {
  const pane = (u: number, v: number, z: number, side = false, tall = false) => {
    const x = u - v + (side ? -2 : 2),
      y = Math.round((u + v) / 2) - z - 1
    glow(c, x, y, 10, 9, amber, 0.38)
    for (let i = -1; i <= 1; i++) {
      const row = y + Math.round((side ? -i : i) / 2)
      c.fillStyle = i === -1 ? '#ffa344' : '#ffd876'
      c.fillRect(x + i, row - 2, 1, 4)
      c.fillStyle = cream
      c.fillRect(x + i, row - 2, 1, 1)
      if (tall) c.fillRect(x + i, row - 6, 1, 3)
    }
  }
  const seed = tile.seed
  switch (tile.kind) {
    case 'house':
      if (seed % 4) pane(-9, 7, 4)
      if (seed % 5 > 1) pane(11, -7, 4, true)
      if ((seed % 20) % 3 === 0) pane(5, 7, 12)
      glow(c, -7, 5, 15, 8, amber, 0.3)
      break
    case 'barn':
      for (let u = -19; u < 17; u += 10) pane(u, 16, 9)
      glow(c, 21, 10, 18, 12, amber, 0.44)
      c.fillStyle = cream
      c.fillRect(18, -10, 4, 1)
      break
    case 'shop':
      for (let u = -11; u < 10; u += 5) pane(u, 9, 1)
      pane(12, -9, 11, true)
      pane(12, 3, 2, true)
      glow(c, -6, -19, 17, 15, '#ff715f', 0.46)
      glow(c, -12, 5, 23, 12, amber, 0.36)
      break
    case 'townhall':
      for (let z = 6; z <= 18; z += 12) {
        pane(-22, 12, z, false, true)
        pane(18, 12, z, false, true)
        for (let j = -12; j < 12; j += 8) pane(24, j, z, true, true)
      }
      glow(c, -18, 3, 36, 25, amber, 0.43)
      glow(c, -5, -46, 15, 15, amber, 0.56)
      glow(c, 9, -45, 15, 15, amber, 0.47)
      c.fillStyle = cream
      for (const x of [-5, -1, 5, 9]) c.fillRect(x, -62, 1, 4)
      break
    case 'church':
      for (let u = -11; u < 7; u += 6) pane(u, 8, 5, false, true)
      pane(14, -2, 16, true)
      glow(c, 9, -56, 10, 10, amber, 0.39)
      break
    case 'watertower':
      glow(c, 0, -62, 9, 9, red, 0.73)
      c.fillStyle = '#ff857d'
      c.fillRect(-1, -63, 3, 2)
      break
  }
}

function facility(c: Ctx, b: Building) {
  const dot = (x: number, y: number, color: string, w = 2, h = 2) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const marker = (x: number, y: number) => {
    glow(c, x, y, 12, 12, red, 0.89)
    dot(x - 1, y - 1, '#ff8368')
    dot(x - 1, y - 1, '#fff3c9', 1, 1)
  }
  switch (b.kind) {
    case 'hall': {
      const roof = 26 + (b.level - 1) * 8
      glow(c, 2, -roof, 56, 32, ice, 0.27)
      glow(c, -24, 4, 32, 21, amber, 0.6)
      glow(c, 23, 6, 36, 26, ice, 0.41)
      glow(c, -33, -10, 26, 17, ice, 0.16)
      for (let z = 8; z <= roof - 10; z += 8) {
        for (let i = 0; i < 10; i++) {
          const u = -11 + i * 2
          if ((z > 8 || u < -7 || u > 2) && i % 3 !== 2) {
            dot(2 * (u - 10), u + 7 - z, i % 4 === 0 ? cream : '#79efff', 3, 2)
          }
          if (i % 5 !== 2) {
            const v = 9 - i * 2
            dot(2 * (11 - v), 9 + v - z, '#64daff', 2, 1)
          }
        }
      }
      line(c, -36, -7, -21, 0, '#ffb440')
      line(c, -35, -6, -23, 0, '#ffe794')
      for (let i = -8; i < 8; i += 6) {
        dot(2 * (12 - i), 6 + i, '#82ffcf', 2, 1)
      }
      marker(-38, -roof - 16)
      break
    }
    case 'office':
      for (let z = 8; z < 26 + 7 * b.level; z += 7) {
        for (let i = 0; i < 5; i++) {
          const u = -5 + i * 2
          if ((z + i) % 4) dot(2 * (u - 5) + 1, u - z + 1, '#ffd86a', 2, 3)
          if ((z + i) % 3) dot(2 * (5 - u) - 1, u - z + 1, '#ffad4d', 2, 3)
        }
      }
      glow(c, -9, -12, 26, 34, amber, 0.29)
      break
    case 'grid':
      marker(-13, -68)
      glow(c, -10, -5, 48, 28, ice, 0.42)
      line(c, 13, -20, 33, -10, '#ffa353')
      for (let x = -30; x <= -14; x += 8) dot(x, (x + 30) / 2 - 7, '#82fff0', 2, 1)
      glow(c, 25, 0, 30, 20, amber, 0.54)
      dot(22, -4, cream, 4, 2)
      dot(-5, 9, ice, 4, 1)
      break
    case 'substation':
      glow(c, -3, -18, 36, 29, amber, 0.41)
      line(c, -33, -21 - b.level * 2, -25, -17 - b.level * 2, '#ffa14f')
      line(c, -25, -17 - b.level * 2, -20, -15 - b.level * 2, '#ffdc6b')
      for (const [x, y] of [
        [-8, 6],
        [18, 2],
      ]) {
        dot(x, y, '#aaffcb', 3, 1)
        glow(c, x, y, 12, 12, ice, 0.47)
      }
      break
    case 'cooling':
      glow(c, 0, -28 - b.level * 4, 26, 24, ice, 0.42)
      for (const sign of [-1, 1]) dot(9 * sign, -26 - b.level * 4, '#93dfff', 2, 1)
      glow(c, 0, 0, 22, 12, ice, 0.37)
      for (const x of [-10, -4, 4, 10]) dot(x, Math.abs(x) === 10 ? -1 : 1, '#89eeff', 2, 1)
      break
    case 'line':
      dot(-1, -8, '#ffd270', 2, 1)
      break
    case 'wind':
      marker(4, -52 - b.level * 4)
      break
    case 'battery':
      for (let j = 0; j < 3; j++) dot(8, 3 - j * 3, '#7effbf', 2, 1)
      glow(c, 10, -1, 12, 14, '#6dffcb', 0.33)
      break
    case 'park':
      glow(c, 0, -5, 22, 19, ice, 0.53)
      dot(-2, -11, '#b7fbff', 4, 1)
      break
  }
}

function road(t?: Tile) {
  return t && (t.ground === 'road' || t.ground === 'bridge')
}

// Rebuild static lights on pan or construction. Draw opaque silhouettes into
// the mask in depth order so a tall building can hide the house behind it.
type ObjectLight = { x: number; y: number; tile?: Tile; building?: Building; facing?: number }
type Detail = { x: number; y: number; seed: number }
let cache:
  | {
      canvas: HTMLCanvasElement
      left: number
      top: number
      stats: Stats
      world: Tile[]
      list: ObjectLight[]
      water: Detail[]
      fireflies: Detail[]
    }
  | undefined

function mask(c: Ctx, item: ObjectLight, t: Stats, time: number) {
  c.globalCompositeOperation = 'destination-out'
  if (item.tile) drawScenery(c, item.tile.kind, item.x, item.y, item.tile.seed, time)
  if (item.building) {
    const b = item.building
    drawFacility(c, b.kind, item.x, item.y, time, b.level, t.online(b), t.mask(b))
  }
  c.globalCompositeOperation = 'source-over'
}

function lighting(s: State, t: Stats, world: Tile[], left: number, top: number, w: number, h: number) {
  // Keep the lights just outside the view when scrolling. The source rectangle
  // can move on either axis without rebaking a whole town on every drag.
  const pad = 128
  if (
    cache &&
    cache.stats === t &&
    cache.world === world &&
    left >= cache.left &&
    top >= cache.top &&
    left + w <= cache.left + cache.canvas.width &&
    top + h <= cache.top + cache.canvas.height
  )
    return cache
  left -= pad
  top -= pad
  w += 2 * pad
  h += 2 * pad
  const canvas = cache?.canvas ?? document.createElement('canvas')
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  const c = canvas.getContext('2d')!
  c.setTransform(1, 0, 0, 1, -left, -top)
  c.clearRect(left, top, w, h)
  const inside = (x: number, y: number) =>
    x >= left - 76 && x <= left + w + 76 && y >= top - 42 && y <= top + h + 112
  const list: ObjectLight[] = [],
    water: Detail[] = [],
    fireflies: Detail[] = []
  for (const tile of world) {
    if (!tile.kind && !road(tile) && tile.ground !== 'river') continue
    const [x, y] = point(tile.x, tile.y)
    if (!inside(x, y)) continue
    if (tile.ground === 'river') water.push({ x, y, seed: tile.seed })
    if (tile.kind && !s.cleared.includes(pos(tile.x, tile.y))) {
      list.push({ x, y: y + 16 * (tile.size - 1), tile })
      if (tile.ground === 'trees' && tile.seed % 4 === 1) fireflies.push({ x, y, seed: tile.seed })
    }
    if (road(tile) && (tile.x + tile.y) % 3 === 0) {
      const i = pos(tile.x, tile.y)
      const horizontal = road(world[i - 1]) && road(world[i + 1])
      const vertical = road(world[i - N]) && road(world[i + N])
      if (horizontal === vertical || t.taken.has(i)) continue
      list.push({ x: x + (horizontal ? 13 : -13), y: y - 7, facing: horizontal ? -1 : 1 })
    }
  }
  for (const b of s.buildings) {
    const [x, py] = point(b.x, b.y)
    const y = py + 16 * (catalog[b.kind][2] - 1)
    if (inside(x, y)) list.push({ x, y, building: b })
  }
  const dock = t.taken.get(pos(23, 25))
  if (dock?.kind === 'hall' && dock.x === 23 && dock.y === 25) {
    const [x, y] = point(22.5, 26.5)
    if (!t.taken.has(pos(23, 28))) {
      glow(c, x - 32, y + 25, 27, 21, amber, 0.57)
      line(c, x - 45, y + 21, x - 35, y + 26, cream)
    }
    if (!t.taken.has(pos(25, 27))) list.push({ x: x + 84, y: y + 51, facing: -1 })
    if (!t.taken.has(pos(23, 27))) glow(c, x + 3, y + 16, 23, 13, amber, 0.27)
  }
  for (const item of list.sort((a, b) => a.y - b.y)) {
    if (item.facing) {
      lamp(c, item.x, item.y, item.facing)
      continue
    }
    mask(c, item, t, 0)
    c.save()
    c.translate(item.x, item.y)
    if (item.tile) village(c, item.tile)
    if (item.building && t.online(item.building)) facility(c, item.building)
    c.restore()
  }
  cache = { canvas, left, top, stats: t, world, list, water, fireflies }
  return cache
}

let beam: HTMLCanvasElement | undefined
function headlights(c: Ctx, x: number, y: number, d: number, list: ObjectLight[], t: Stats, time: number) {
  if (!beam) {
    beam = document.createElement('canvas')
    beam.width = 72
    beam.height = 32
  }
  const b = beam.getContext('2d')!
  b.setTransform(1, 0, 0, 1, 36 - x, 16 - y)
  b.clearRect(x - 36, y - 16, 72, 32)
  glow(b, x + d * 17, y + 5, 16, 8, '#ffdf91', 0.53)
  glow(b, x - d * 9, y - 5, 6, 5, red, 0.59)
  b.fillStyle = '#ff6950'
  b.fillRect(x - d * 9 - 1, y - 6, 2, 2)
  b.fillStyle = cream
  b.fillRect(x + d * 5 - 1, y, 2, 2)
  b.fillRect(x + d * 10 - 1, y - 2, 2, 2)
  // Keep the lights behind foreground buildings as the car passes them.
  for (const item of list) {
    if (item.y > y + 110) break
    if (item.y <= y || item.facing || Math.abs(item.x - x) > 102) continue
    mask(b, item, t, time)
  }
  c.drawImage(beam, x - 36, y - 16)
}

export function drawNight(
  c: Ctx,
  s: State,
  t: Stats,
  world: Tile[],
  left: number,
  top: number,
  time: number,
): void {
  const { width, height } = c.canvas
  c.save()
  c.globalCompositeOperation = 'multiply'
  c.fillStyle = '#506bdb'
  c.fillRect(left, top, width, height)
  c.globalCompositeOperation = 'source-over'
  c.fillStyle = '#19196650'
  c.fillRect(left, top, width, height)
  const lights = lighting(s, t, world, left, top, width, height)
  for (const { x, y, seed } of lights.water) {
    for (let j = 0; j < 5; j++) {
      const phase = time * 0.002 + seed + j * 17
      const strength = Math.sin(phase)
      if (strength < 0.35) continue
      const dx = Math.round(Math.cos(phase * 0.37) * 13)
      c.fillStyle = strength > 0.9 ? '#80bafb99' : '#6898eb66'
      c.fillRect(x + dx - 3, y - 7 + j * 3, Math.round(6 * strength), 1)
    }
  }
  c.drawImage(lights.canvas, left - lights.left, top - lights.top, width, height, left, top, width, height)
  for (const { x, y, seed } of lights.fireflies) {
    for (let j = 0; j < 3; j++) {
      const phase = time * 0.002 + seed + j * 90
      const strength = Math.sin(phase * 1.4)
      if (strength < 0.35) continue
      const px = x + Math.round(Math.sin(phase * 0.43) * 13 + 5)
      const py = y + Math.round(Math.cos(phase * 0.84) * 6)
      glow(c, px, py, 7, 7, '#c6ff6a', 0.36 * strength)
      c.fillStyle = strength > 0.85 ? '#eaff8f' : '#9eba58'
      c.fillRect(px, py, 1, 1)
    }
  }
  // Match the traffic streams. Headlights wash over the lane ahead.
  for (let i = 0; i < 20; i++) {
    const d = i % 2 ? -1 : 1
    const u = (i * 7.9 + time * (0.00085 + 0.00014 * (i % 3))) % (N - 1)
    const [px, py] = d === 1 ? point(u, 29.18) : point(31.17, u)
    const x = Math.round(px),
      y = Math.round(py)
    if (x < left - 42 || x > left + width + 42 || y < top - 26 || y > top + height + 26) continue
    headlights(c, x, y, d, lights.list, t, time)
  }
  c.restore()
}
