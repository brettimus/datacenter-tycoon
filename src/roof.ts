import type { Building } from './sim.ts'
import { line, type Ctx } from './terrain.ts'

type Kit = NonNullable<Building['refit']>
type Enamel = readonly [top: string, light: string, dark: string]
const ink = '#263643'
const paint: Record<Kit, Enamel> = {
  dense: ['#ff9770', '#ef493d', '#a42e38'],
  quiet: ['#86d8ff', '#408adc', '#37519d'],
  efficient: ['#a7ed73', '#39b471', '#267460'],
}

function dot(c: Ctx, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}

// Use the same 2:1 projection as the hall. Heights are relative to the roof.
function housing(c: Ctx, u: number, v: number, w: number, d: number, h: number, colors: Enamel) {
  for (let i = -2 * d; i < 2 * w; i++) {
    const x = 2 * (u - v) + i
    const front = 2 * (w - d)
    const near = u + v + w + d - Math.floor(Math.abs(i - front + 0.5) / 2)
    const far = u + v + Math.floor(Math.abs(i + 0.5) / 2)
    const edge = i === -2 * d || i === 2 * w - 1 || i === front - 1
    dot(c, x + 3, near - 3, 1, 4, '#20354456')
    dot(c, x, near - h, 1, h, edge ? ink : colors[i < front ? 1 : 2])
    dot(c, x, far - h, 1, near - far, colors[0])
    dot(c, x, far - h, 1, 1, ink)
    dot(c, x, near, 1, 1, ink)
  }
}

function racks(c: Ctx, on: boolean, frame: number) {
  // Three extra rows of racks get separate dry coolers and status lamps.
  for (let i = 0; i < 3; i++) {
    const u = -8 + i * 6
    housing(c, u, 3, 5, 5, 12, paint.dense)
    for (let k = 0; k < 3; k++) {
      const x = 2 * (u - 7) + k * 2,
        y = u + 8 + k
      dot(c, x, y - 10, 2, 8, ink)
      dot(c, x, y - 8, 1, 4, '#5a7083')
      dot(c, x, y - 10, 1, 1, on ? (i + k === frame ? '#fcff93' : '#55f4d0') : '#96a7ab')
      line(c, x + 2, y - 13, x + 7, y - 16, '#6d4350')
      dot(c, x + 10, u + 2 - k, 1, 5, '#753341')
    }
  }
}

function baffles(c: Ctx) {
  // The enclosure covers both spinning fans. Staggered baffles vent out the sides.
  housing(c, -9, -7, 16, 8, 11, paint.quiet)
  for (let i = 0; i < 7; i++) {
    const x = -17 + 4 * i,
      y = -17 + 2 * i
    line(c, x, y - 2, x + 11, y - 8, '#d4f7ff')
    line(c, x + 1, y - 1, x + 12, y - 7, '#5494c6')
    dot(c, x, y + 1, 2, 6, '#305889')
    dot(c, x, y + 1, 1, 5, '#263954')
  }
  for (let z = 2; z < 9; z += 3) line(c, 15, 7 - z, 25, 2 - z, '#263954')
}

function converters(c: Ctx, on: boolean, frame: number) {
  housing(c, -8, 3, 15, 5, 10, paint.efficient)
  for (let i = 0; i < 3; i++) {
    const x = -27 + i * 8,
      y = -11 + i * 4
    line(c, x, y, x + 4, y - 2, '#30956c')
    line(c, x + 2, y + 1, x + 6, y - 1, '#30956c')
    const col = -15 + 4 * i,
      row = i * 2
    dot(c, col, row, 3, 7, '#215049')
    dot(c, col + 1, row + 2, 1, 4, '#478582')
    dot(c, col, row, 2, 1, on && frame !== i ? '#dfff69' : ink)
  }
  for (let i = 0; i < 3; i++) dot(c, i * 2, 6 - i, 1, 6, ink)
  // High-voltage stencil on the switch cabinet door.
  for (let i = 0; i < 10; i++) dot(c, -29 + i, -8 + Math.floor(i / 2), 1, 9, ink)
  line(c, -24, -4, -26, -2, '#fff466')
  line(c, -26, -2, -22, -1, '#ffdc34')
  line(c, -22, -1, -24, 1, '#ffbf37')
}

const atlas = new Map<string, HTMLCanvasElement>()

function bake(kit: Kit, on: boolean, frame: number) {
  const sprite = document.createElement('canvas')
  sprite.width = 100
  sprite.height = 65
  const c = sprite.getContext('2d')!
  c.translate(50, 34)
  // Match the narrow strip between the existing parapet and upper windows.
  for (let x = -47; x < 45; x++) {
    if (x === 1) continue
    const y = 25 - Math.floor(Math.abs(x - 1.5) / 2)
    dot(c, x, y, 1, 3, paint[kit][x < 1 ? 1 : 2])
    dot(c, x, y + 3, 1, 1, ink)
  }
  if (kit === 'dense') racks(c, on, frame)
  if (kit === 'quiet') baffles(c)
  if (kit === 'efficient') converters(c, on, frame)
  return sprite
}

export function drawKit(c: Ctx, b: Building, x: number, y: number, time: number, on: boolean): void {
  if (b.kind !== 'hall' || b.level !== 3 || !b.refit || !Object.hasOwn(paint, b.refit)) return
  const frame = on && b.refit !== 'quiet' ? Math.floor(time / 270) % 5 : 0
  const key = b.refit + Number(on) + frame
  let sprite = atlas.get(key)
  if (!sprite) {
    sprite = bake(b.refit, on, frame)
    atlas.set(key, sprite)
  }
  c.drawImage(sprite, Math.round(x) - 50, Math.round(y) - 42 - 34)
}
