import { drawLandmark, haunt } from './landmarks.ts'
import { drawPad, drawLiftoff } from './launchpad.ts'
import { graveyardHall, lot } from './civic.ts'
import type { ParcelKind } from './world.ts'
import { drawKit } from './roof.ts'
import { Effects } from './effects.ts'
import { route } from './routing.ts'
import { drawNight } from './night.ts'
import { drawTown } from './town.ts'
import { drawDetails } from './details.ts'
import { N, pos, makeWorld } from './world.ts'
import { catalog, clamp, parkBuffer, quote, type Kind, type State, type Stats, type Building } from './sim.ts'
import { point, car, diamond, drawTerrain } from './terrain.ts'
import { drawScenery } from './village.ts'
import { drawFacility } from './sprites.ts'
import { life, cows, ducks } from './life.ts'

export type Tool = Kind | 'remove' | 'select'
export type Coord = { x: number; y: number }
export function run(from: Coord, to: Coord): Building[] {
  const dx = to.x - from.x,
    dy = to.y - from.y
  const length = Math.abs(dx) + Math.abs(dy)
  const list: Building[] = []
  let { x, y } = from
  for (let j = 0; j <= length; j++) {
    list.push({ kind: 'line', level: 1, x, y })
    if (x !== to.x) x += Math.sign(dx)
    else y += Math.sign(dy)
  }
  return list
}
export const center = (b: Building) => {
  const [x, y] = point(b.x, b.y)
  return [x, y + 16 * (catalog[b.kind][2] - 1)] as const
}
const scaleSteps = [0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4]
export class Scene {
  canvas: HTMLCanvasElement
  world = makeWorld()
  terrain = drawTerrain(this.world)
  sorted = this.world.slice().sort((a, b) => a.x + a.y - b.x - b.y)
  zoom = 1
  cx = 0
  cy = 0
  tool: Tool = 'select'
  pointer: Coord | null = null
  wire: Coord | null = null
  layer: 'normal' | 'power' | 'plots' = 'normal'
  focus: Building | null = null
  night = false
  still = false
  effects = new Effects()
  marker?: Building
  visit?: ParcelKind
  flight = -1
  focusProject(s: State, k: ParcelKind) {
    this.home()
    this.visit = k
    this.layer = 'normal'
    this.jump(lot(s, k))
    if (k === 'playground' && s.actions.pad) this.cy -= Math.min(50, Math.round(this.canvas.height / 8))
  }
  municipal(s: State, t: Stats, px: number, py: number) {
    const { x, y } = this.coord(px, py)
    if (x < 0 || x >= N || y < 0 || y >= N) return
    const cell = pos(x, y)
    const covered = this.hit(s, t, px, py)
    if (!covered && !t.taken.has(cell) && this.world[cell].civic) return this.world[cell].civic
    if (!s.actions.pad) return
    const [a, d] = center(lot(s, 'playground'))
    const u = (px * this.canvas.width) / innerWidth + this.left - a,
      v = (py * this.canvas.height) / innerHeight + this.top - d
    if (covered && center(covered)[1] >= d) return
    if (v <= 0 && v >= -117 && Math.abs(u - 4) < (v < -85 ? 9 : 19)) return 'playground'
  }
  private cached?: { stats: Stats; site: Building; route: ReturnType<typeof route> }
  connection(s: State, t: Stats, site: Building) {
    const c = this.cached
    if (c && c.stats === t && site.kind === c.site.kind && site.x === c.site.x && site.y === c.site.y)
      return c.route
    this.cached = { stats: t, site, route: route(s, t, this.world, site) }
    return this.cached.route
  }
  onMarker(px: number, py: number) {
    const b = this.marker
    if (!b) return false
    const [x, y] = center(b)
    return (
      Math.abs((px * this.canvas.width) / innerWidth + this.left - x) +
        2 * Math.abs((py * this.canvas.height) / innerHeight + this.top - y) <=
      32 * catalog[b.kind][2]
    )
  }
  frameSite(b: Building) {
    const [x, y] = center(b)
    const u = (x - this.left) * this.zoom,
      v = (y - this.top) * this.zoom
    if (u < 72 || u > innerWidth - 72 || v < Math.min(innerHeight * 0.44, 300) || v > innerHeight - 195)
      this.jump(b)
  }
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.home()
  }
  reset(s: State) {
    this.effects.reset()
    this.marker = undefined
    this.visit = undefined
    this.world = makeWorld(s.scenario, s.actions)
    this.terrain = drawTerrain(this.world, s.scenario)
    this.sorted = this.world.slice().sort((a, b) => a.x + a.y - b.x - b.y)
    this.pointer = this.wire = this.focus = null
    this.home()
  }
  home() {
    this.zoom =
      innerWidth < 620
        ? 1.25
        : innerHeight > 970
          ? 2.5
          : innerWidth >= 1400 && innerHeight >= 820
            ? 2
            : innerWidth > 1150
              ? 1.75
              : 1.5
    this.cx = N * 32 + 12
    this.cy = 16 * 49 - 12
    this.resize()
  }
  resize() {
    // Mobile Chromium can repeat the initial resize after startup. Setting either
    // dimension, even to its current value, clears every pixel on the canvas.
    const width = Math.ceil(innerWidth / this.zoom)
    const height = Math.ceil(innerHeight / this.zoom)
    if (this.canvas.width !== width) this.canvas.width = width
    if (this.canvas.height !== height) this.canvas.height = height
  }
  scale(by: number, px = innerWidth / 2, py = innerHeight / 2) {
    const z = this.zoom
    this.zoom = scaleSteps[clamp(scaleSteps.indexOf(z) + by, 0, scaleSteps.length - 1)]
    this.cx += (px - innerWidth / 2) * (1 / z - 1 / this.zoom)
    this.cy += (py - innerHeight / 2) * (1 / z - 1 / this.zoom)
    this.pan(0, 0)
    this.resize()
  }
  pan(x: number, y: number) {
    this.cx -= x / this.zoom
    this.cy -= y / this.zoom
    const a = this.cx / 32 - N,
      b = this.cy / 16 - 1
    const [u, v] = point(clamp((b + a) / 2, 1, N - 2), clamp((b - a) / 2, 1, N - 2))
    this.cx = u
    this.cy = v
  }
  jump(b: Building) {
    ;[this.cx, this.cy] = center(b)
  }
  get left() {
    return Math.round(this.cx - this.canvas.width / 2)
  }
  get top() {
    return Math.round(this.cy - this.canvas.height / 2)
  }
  coord(px: number, py: number) {
    const x = ((px * this.canvas.width) / innerWidth + this.left) / 32 - N
    const y = ((py * this.canvas.height) / innerHeight + this.top) / 16 - 1
    const two = this.tool !== 'select' && this.tool !== 'remove' && catalog[this.tool][2] === 2
    const snap = two ? Math.floor : Math.round
    return { x: snap((y + x) / 2), y: snap((y - x) / 2) }
  }
  hit(s: State, t: Stats, px: number, py: number) {
    const { x, y } = this.coord(px, py)
    if (x < 0 || y < 0 || x >= N || y >= N) return
    const hit = t.taken.get(pos(x, y))
    const u = px / this.zoom + this.left,
      v = py / this.zoom + this.top
    let found = hit,
      best = hit ? center(hit)[1] : 0
    for (const b of s.buildings) {
      const [a, d] = center(b)
      const w = catalog[b.kind][2] * 24
      const h = b.kind === 'wind' ? 63 : b.kind === 'hall' ? 28 + b.level * 11 : b.kind === 'grid' ? 40 : 23
      if (
        d > best &&
        Math.abs(u - a) < (b.kind === 'line' ? 7 : w) &&
        v <= d &&
        v >= d - h - w / 3 + Math.abs(u - a) / 2
      ) {
        best = d
        found = b
      }
    }
    return found
  }
  plan(s: State, t: Stats) {
    let p = this.pointer
    const k = this.tool
    if (!p || k === 'select' || k === 'remove') return { list: [], error: '', cost: 0 }
    if (
      this.marker &&
      this.marker.kind === k &&
      Math.abs(p.x - this.marker.x) + Math.abs(p.y - this.marker.y) === 1 &&
      quote(s, t, this.world, { ...p, kind: k, level: 1 }).error
    )
      p = { x: this.marker.x, y: this.marker.y }
    const list =
      k === 'line' && this.wire
        ? run(this.wire, p).filter((b) => t.taken.get(pos(b.x, b.y))?.kind !== 'line')
        : [{ kind: k, ...p, level: 1 }]
    let error = '',
      cost = 0
    for (const b of list) {
      const q = quote(s, t, this.world, b)
      cost += q.cost
      if (q.error) error = q.error
    }
    if (cost > s.cash) error = 'Insufficient funds'
    return { list, error, cost }
  }
  paint(s: State, t: Stats, clock: number) {
    const time = this.still ? 0 : clock
    const { width: w, height: h } = this.canvas
    const c = this.canvas.getContext('2d', { alpha: false })!
    c.imageSmoothingEnabled = false
    c.fillStyle = '#78adc2'
    c.fillRect(0, 0, w, h)
    c.save()
    c.translate(-this.left, -this.top)
    c.drawImage(this.terrain, 0, 0)
    drawDetails(c, s, t, time)
    const inside = (x: number, y: number) =>
      x >= this.left - 76 && x < this.left + w + 76 && y >= this.top - 44 && y < this.top + h + 128
    const mode = this.tool,
      building = mode !== 'remove' && mode !== 'select'
    const power = this.layer === 'power'
    if (power) {
      c.fillStyle = '#152e4e6a'
      c.fillRect(this.left, this.top, w, h)
    }
    const { list, error } = this.plan(s, t)
    const [gx, gy] = center(lot(s, 'cemetery'))
    const [px, py] = center(lot(s, 'playground'))
    if (s.actions.paved && inside(gx, gy)) drawLandmark(c, 'paved', gx, gy, time, this.night)
    const scene: { y: number; render: () => void }[] = []
    for (const tile of this.sorted) {
      const [x, y] = point(tile.x, tile.y)
      if (!inside(x, y)) continue
      const i = pos(tile.x, tile.y),
        g = tile.ground
      if (g === 'river') {
        c.fillStyle = '#cef7f1'
        const a = Math.sin(time * 0.001 + tile.seed)
        if (a > 0) c.fillRect(x + Math.round(a * 6) - 5, y + (tile.seed % 13) - 6, Math.ceil(a * 4), 1)
        if (tile.seed % 14 === 0) ducks(c, x, y, time, tile.seed)
      }
      if (
        (building || this.layer === 'plots') &&
        (g === 'meadow' ||
          g === 'trees' ||
          (tile.civic === 'cemetery' && s.actions.paved) ||
          (mode === 'line' && g === 'road'))
      ) {
        diamond(c, x, y, 32, '', '#f8ffdb66')
        if (mode === 'park' && !t.taken.has(i) && parkBuffer(t.taken, tile.x, tile.y) === 3)
          diamond(c, x, y, 32, '#55f9bb70', '#edffbd')
        if (
          !t.taken.has(i) &&
          building &&
          mode !== 'park' &&
          [-N, 1, N, -1].some((v) => {
            const other = t.taken.get(i + v)
            return other && ['grid', 'substation', 'line'].includes(other.kind) && !!t.live[i + v]
          })
        )
          diamond(c, x, y, 32, '#d7f66250', '#e1ff80')
      }
      if (tile.kind && !s.cleared.includes(i)) {
        const sy = y + (tile.size - 1) * 16
        scene.push({
          y: sy,
          render: () => {
            c.globalAlpha = power ? 0.53 : building && g === 'trees' ? 0.55 : 1
            drawScenery(c, tile.kind, x, sy, tile.seed, time)
            c.globalAlpha = 1
          },
        })
      } else if (!t.taken.has(i)) {
        if (
          (g === 'meadow' && tile.y === 28 && tile.x % 5 === 1) ||
          (g === 'meadow' && tile.x === 30 && tile.y % 3 === 0)
        )
          scene.push({ y, render: () => life(c, x, y, time, t.support, tile.seed) })
        if (g === 'meadow' && tile.y === 31 && tile.x % 3 === 0)
          scene.push({ y, render: () => cows(c, x, y, time, tile.seed) })
      }
    }
    for (let j = 0; j < 20; j++) {
      const d = j % 2 === 0 ? 1 : -1
      const step = (j * 7.9 + time * (0.00085 + 0.00014 * (j % 3))) % (N - 1)
      const [x, y] = d === 1 ? point(step, 29.18) : point(31.17, step)
      if (inside(x, y))
        scene.push({
          y,
          render: () =>
            car(
              c,
              Math.round(x),
              Math.round(y),
              d,
              ['#ef6c43', '#33a2ba', '#e3c054', '#bfc4c1', '#886599'][j % 5],
              j % 4 === 0,
            ),
        })
    }
    const flags: number[][] = []
    if (!s.actions.paved && inside(gx, gy))
      scene.push({ y: gy, render: () => drawLandmark(c, 'cemetery', gx, gy, time, this.night) })
    if (inside(px, py)) {
      const phase =
        s.actions.modules === 3 ? 'empty' : s.actions.nextFlight > s.month ? 'construction' : 'ready'
      scene.push({
        y: py,
        render: () => {
          if (s.actions.pad) drawPad(c, px, py, time, phase, this.flight)
          else drawLandmark(c, 'playground', px, py, time, this.night)
          if (power && s.actions.pad)
            diamond(c, px, py, 64, t.padLive ? '#faca2240' : '#ff343475', t.padLive ? '#fff683' : '#ff4834')
        },
      })
      if (s.actions.pad && !t.padLive) flags.push([px, py - 100])
    }
    for (const b of s.buildings) {
      const [x, y] = center(b)
      if (!inside(x, y)) continue
      const on = t.online(b),
        size = catalog[b.kind][2]
      if (!on)
        flags.push([
          x,
          y -
            (b.kind === 'hall'
              ? 28 + b.level * 11
              : b.kind === 'wind'
                ? 44
                : b.kind === 'substation'
                  ? 27
                  : 16),
        ])
      scene.push({
        y,
        render: () => {
          if (power || b === this.focus || mode === 'line') {
            const col =
              mode === 'remove' ? '#ff785c' : !on ? '#fb4538' : b === this.focus ? '#fff5b9' : '#ffce26'
            diamond(c, x, y, 32 * size, col + '88', col)
          }
          drawFacility(c, b.kind, x, y, time, b.level, on, t.mask(b))
          if (b.refit) drawKit(c, b, x, y, time, on)
          if (power && on && b.kind !== 'park') {
            diamond(c, x, y, 32 * size, '#faca2240', '#fff683')
          }
        },
      })
    }
    scene.sort((a, b) => a.y - b.y)
    for (const o of scene) o.render()
    drawTown(c, s, t, time)
    if (this.night && !power) {
      drawNight(c, s, t, this.world, this.left, this.top, time)
      const hall = graveyardHall(s, t)
      if (hall && inside(gx, gy)) haunt(c, gx, gy - 23 - hall.level * 11, time)
    }
    if (!this.still) this.effects.draw(c, clock)
    if (this.flight >= 0) drawLiftoff(c, px, py, time, this.flight)
    if (this.marker && (mode === 'select' || mode === this.marker.kind)) {
      const [x, y] = center(this.marker)
      const w = catalog[this.marker.kind][2] * 32
      diamond(c, x, y, w, '#ffec716b', '#fffed2')
      diamond(c, x, y, w - 2, '', '#ffc230')
      c.fillStyle = '#755b37'
      c.fillRect(x - 9, y - 4, 18, 8)
      c.fillRect(x - 4, y - 9, 8, 18)
      c.fillStyle = time % 1200 > 600 ? '#ffd548' : '#fffdd9'
      c.fillRect(x - 7, y - 2, 14, 4)
      c.fillRect(x - 2, y - 7, 4, 14)
    }
    for (const [x, y] of flags) {
      c.fillStyle = '#442737'
      c.fillRect(x - 7, y - 7, 14, 15)
      c.fillRect(x - 3, y + 8, 6, 2)
      c.fillRect(x - 1, y + 10, 2, 2)
      c.fillStyle = '#f65438'
      c.fillRect(x - 6, y - 6, 12, 13)
      c.fillStyle = 'white'
      c.fillRect(x - 1, y - 4, 2, 6)
      c.fillRect(x - 1, y + 3, 2, 2)
    }
    if (!error && list.length === 1 && mode !== 'line') {
      const path = this.connection(s, t, list[0])
      for (const pole of path.list) {
        const [x, y] = center(pole)
        diamond(c, x, y, 32, '#ffd44b7a', '#fff3b5')
        c.globalAlpha = 0.6
        drawFacility(c, 'line', x, y, time, 1, true, 0)
        c.globalAlpha = 1
      }
    }
    for (const b of list) {
      const [x, y] = center(b),
        size = catalog[b.kind][2]
      diamond(c, x, y, 32 * size, error ? '#ec472c88' : '#55f9bb70', error ? '#ff4a42' : 'white')
      c.globalAlpha = 0.68
      drawFacility(c, b.kind, x, y, time, 1, !error, t.mask(b))
      c.globalAlpha = 1
    }
    c.restore()
  }
}
