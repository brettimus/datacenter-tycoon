import type { Building, Kind } from './sim.ts'
import { line, point, type Ctx } from './terrain.ts'
import { random } from './world.ts'

type Action = 'build' | 'upgrade' | 'connect' | 'remove'
type Site = { x: number; y: number; radius: number; roof: number; seed: number; pole: boolean }
type Burst = { action: Action; site: Site; next?: Site; start: number; duration: number }

const ink = '#263448'
const gold = '#ffb52e'
const ivory = '#fff9d6'
const copper = '#d56724'
const cyan = '#64ffe0'
const maxBursts = 256
const hop = 105
const duration = { build: 560, upgrade: 910, connect: 315, remove: 710 }

// Height above the tile center in native sprite pixels at level 1.
const roof: Record<Kind, number> = {
  hall: 38,
  substation: 30,
  line: 27,
  cooling: 33,
  grid: 56,
  solar: 16,
  park: 15,
  battery: 18,
  wind: 55,
  office: 40,
}

function anchor(b: Building): Site {
  const [x, y] = point(b.x, b.y)
  const wide = b.kind === 'hall' || b.kind === 'substation' || b.kind === 'grid' || b.kind === 'solar'
  const extra = b.kind === 'hall' ? 8 : b.kind === 'office' ? 7 : b.kind === 'solar' ? 0 : 4
  return {
    x,
    y: y + (wide ? 16 : 0),
    radius: wide ? 60 : b.kind === 'line' ? 7 : 28,
    roof: roof[b.kind] + extra * (b.level - 1),
    pole: b.kind === 'line',
    seed: b.x * 1597 + b.y * 313 + b.level * 17,
  }
}

function rect(c: Ctx, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color
  c.fillRect(Math.round(x), Math.round(y), w, h)
}

function sparkle(c: Ctx, x: number, y: number, r: number, color: string) {
  if (r <= 0) return
  rect(c, x - r, y, 2 * r + 1, 1, color)
  rect(c, x, y - r - 1, 1, 2 * r + 3, color)
  if (r > 2) rect(c, x - 1, y - 1, 3, 3, color)
  rect(c, x, y - 1, 1, 3, '#ffffff')
  rect(c, x - 1, y, 3, 1, '#ffffff')
}

// A billow has a shaded skirt, two lobes and a sunlit rim. All edges stay
// on the pixel grid as the dust expands, rises, then breaks apart.
function puff(c: Ctx, x: number, y: number, r: number, rubble: boolean) {
  const h = Math.ceil(r * 0.55)
  const k = Math.round(r * 0.25)
  const mid = rubble ? '#bdc1bb' : '#f6d79e'
  const highlight = rubble ? '#ebebdc' : '#fff1cb'
  const shade = rubble ? '#717586' : '#bb8c65'
  rect(c, x - r, y - h + k, 2 * r, h + 1, shade)
  rect(c, x - r + k, y + k, 2 * r - 2 * k, 2, shade)
  rect(c, x - r, y - h + k, 2 * r, h - k, mid)
  rect(c, x - r + k, y - h - 1, 2 * r - 2 * k, h + k, mid)
  rect(c, x - h, y - r + 1, r, r, mid)
  rect(c, x - h + 1, y - r, h, k, highlight)
  rect(c, x - h, y - r + k, k, k, highlight)
  rect(c, x - r + 1, y - h, k, k, highlight)
  if (r >= 6) {
    rect(c, x + h, y - h - k, k, 2 * k, mid)
    rect(c, x + h, y - h - k, k, 1, highlight)
  }
}

function impact(c: Ctx, s: Site, age: number, rubble: boolean) {
  const radius = s.radius
  const count = s.pole ? 4 : radius > 32 ? 16 : 10
  if (rubble && age < 0.6) {
    const radiusX = Math.round(radius * (0.6 + age * 0.45))
    c.globalAlpha = 0.4 * (1 - age / 0.6)
    for (let j = -4; j <= 4; j++) {
      const width = Math.round(radiusX * Math.sqrt(1 - (j / 4.5) ** 2))
      const h = Math.ceil(radiusX / 12)
      rect(c, s.x - width, s.y + j * h, width * 2, h, ink)
    }
  }
  // The new building conceals the back of the impact. A demolished site
  // instead has a solid cloud in the middle and a ring of heavier fragments.
  for (let i = 0; i < count; i++) {
    const seed = s.seed + i * 31
    const lane = 2 * ((i + random(seed) * 0.54) / count) - 1
    const delay = i % 3 === 0 ? 0 : random(seed + 1) * 0.12
    const p = (age - delay) / (0.74 + random(seed + 2) * 0.14)
    if (p < 0 || p >= 1) continue
    const ease = 1 - (1 - p) ** 3
    const advance = rubble ? 0.37 + ease * 0.55 : 1 + 0.14 * ease
    const dx = lane * (radius * advance + (s.pole ? 4 : 6) * ease)
    const dy = (1 - Math.abs(lane)) * radius * (rubble ? random(seed + 3) - 0.42 : 0.5)
    const lift = (s.pole ? 6 : 9) + random(seed + 4) * (rubble ? 21 : 8)
    const size = (s.pole ? 3 : rubble ? 9 : 5) + random(seed + 5) * 5
    const r = Math.round(size * Math.min(0.38 + p * 3, (1 - p) * 1.55))
    if (r < 2) continue
    c.globalAlpha = Math.min(1, (1 - p) * 2)
    puff(c, s.x + dx, s.y + dy + 3 - p * lift, r, rubble)
  }
  c.globalAlpha = 1
  for (let i = 0; i < count; i++) {
    const seed = s.seed + i * 13
    const p = (age - random(seed + 7) * 0.13) / (0.66 + random(seed + 8) * 0.2)
    if (p < 0 || p >= 1) continue
    const side = i % 2 ? 1 : -1
    const spread = 0.18 + random(seed + 9) * 0.81
    const base = radius * (rubble ? 0.52 : 1)
    const x = s.x + side * spread * (base + p * (s.pole ? 10 : 25))
    const y =
      s.y +
      ((1 - spread) * base) / 2 -
      4 * p * (1 - p) * ((s.pole ? 8 : 13) + random(seed + 10) * (s.pole ? 8 : 28))
    const size = Math.ceil((1 - p) * (rubble ? 4 : 3))
    if (rubble) {
      rect(c, x, y, size + 1, size + 1, ink)
      rect(c, x, y, size, size, i % 2 ? '#a28469' : '#959fab')
      rect(c, x, y, size, 1, i % 2 ? '#f2cc90' : '#d6dbe0')
    } else if (i % 3 === 0) sparkle(c, x, y, Math.ceil(3 * Math.sin(p * Math.PI)), gold)
    else {
      rect(c, x, y + 1, size, size, copper)
      rect(c, x, y, size, size, i % 2 ? gold : ivory)
    }
  }
}

function upgrade(c: Ctx, s: Site, age: number) {
  for (let i = 0; i < 16; i++) {
    const p = (age - (i % 4) * 0.083) / 0.75
    if (p < 0 || p >= 1) continue
    const x = (random(s.seed + i) * 2 - 1) * s.radius
    const y = (s.radius - Math.abs(x)) * 0.45
    const height = s.roof * (0.65 + random(s.seed + 23 * i) * 0.5)
    const size = Math.round((i % 3 ? 3 : 5) * Math.sin(p * Math.PI))
    sparkle(c, s.x + x, s.y + y - p * height, size, i % 4 === 0 ? ivory : gold)
  }
  // Lead with one arrow and let the next two catch up.
  for (let i = 0; i < 3; i++) {
    const p = (age - i * 0.11) / 0.78
    if (p < 0 || p >= 1) continue
    const y = s.y - s.roof + 7 * i - Math.round(25 * (1 - (1 - p) ** 3))
    c.globalAlpha = Math.min(1, (1 - p) * 4)
    for (let j = -8; j <= 8; j++) {
      const row = y + Math.floor(Math.abs(j) * 0.6)
      rect(c, s.x + j, row, 1, 7, ink)
      if (Math.abs(j) === 8) continue
      rect(c, s.x + j, row + 1, 1, 4, copper)
      rect(c, s.x + j, row + 1, 1, 3, gold)
      rect(c, s.x + j, row + 1, 1, 1, ivory)
    }
  }
  c.globalAlpha = 1
}

const bolt = [
  '    ######',
  '    #wwy# ',
  '   #wwy#  ',
  '   #wyy#  ',
  '  #wyy#   ',
  '  #wyy####',
  ' #wwwwyy# ',
  ' #yyyyyo# ',
  '####oyy#  ',
  '   #yy#   ',
  '  #yy#    ',
  '  #y#     ',
  '  ##      ',
]
const palette: Record<string, string> = { '#': ink, w: ivory, y: '#ffdf37', o: copper }

function current(c: Ctx, s: Site, next: Site | undefined, elapsed: number) {
  const x = s.x,
    y = s.y - s.roof
  let px = x,
    py = y
  if (next) {
    // Match the sag of the upper wire, including a short fading tail.
    const dx = next.x - x,
      dy = next.y - next.roof - y
    const head = Math.min(1, elapsed / hop)
    const tail = Math.max(0, (elapsed - 130) / hop)
    const sag = (f: number) => y + dy * f + 12 * f * (1 - f)
    c.globalAlpha = Math.min(1, (hop + 130 - elapsed) / 130)
    for (let i = 0; i < 3; i++) {
      const a = tail + ((head - tail) * i) / 3,
        b = a + (head - tail) / 3
      line(c, x + dx * a, sag(a), x + dx * b, sag(b), '#1582b0', 3)
      line(c, x + dx * a, sag(a), x + dx * b, sag(b), cyan, 2)
      line(c, x + dx * a, sag(a), x + dx * b, sag(b), ivory)
    }
    c.globalAlpha = 1
    if (elapsed >= hop) return
    px += dx * head
    py = sag(head)
  } else {
    const p = elapsed / duration.connect
    c.globalAlpha = Math.min(1, (1 - p) * 3)
    py -= Math.round(11 * p)
    for (const sign of [-1, 1]) {
      sparkle(c, x + sign * (6 + p * 11), y - 6 * p, Math.round(4 * Math.sin(p * Math.PI)), cyan)
    }
  }
  for (let row = 0; row < bolt.length; row++) {
    for (let col = 0; col < bolt[row].length; col++) {
      const color = palette[bolt[row][col]]
      if (color) rect(c, px + col - 5, py + row - 6, 1, 1, color)
    }
  }
  c.globalAlpha = 1
}

/** World pixel effects. Both times use the same millisecond clock as the scene. */
export class Effects {
  private bursts: Burst[] = []

  trigger(action: Action, buildings: Building[], time: number): void {
    // Capture the positions now. The simulation may upgrade or remove a site
    // while the preceding effect is still on screen.
    const sites = buildings.slice(-maxBursts).map(anchor)
    let step = 0
    for (let i = 0; i < sites.length; i++) {
      const site = sites[i],
        adjacent = sites[i + 1]
      const linked =
        site.pole &&
        adjacent?.pole &&
        Math.abs(adjacent.x - site.x) === 32 &&
        Math.abs(adjacent.y - site.y) === 16
      const next = action === 'connect' && linked ? adjacent : undefined
      // Run long lines in overlapping waves. Keep the last arrival in sync
      // with its preceding segment if the line ends at an exact multiple.
      if (linked && step === 8) step = 0
      const start = time + step * (action === 'connect' ? hop : 34)
      this.bursts.push({ action, site, next, start, duration: next ? hop + 130 : duration[action] })
      step = linked ? step + 1 : 0
    }
    if (this.bursts.length > maxBursts) this.bursts.splice(0, this.bursts.length - maxBursts)
  }

  draw(c: Ctx, time: number): void {
    if (!this.bursts.length) return
    c.save()
    let kept = 0
    for (const burst of this.bursts) {
      const { action, site, next, start, duration } = burst
      const elapsed = time - start
      if (elapsed >= duration) continue
      this.bursts[kept++] = burst
      if (elapsed < 0) continue
      if (action === 'connect') current(c, site, next, elapsed)
      else if (action === 'upgrade') upgrade(c, site, elapsed / duration)
      else impact(c, site, elapsed / duration, action === 'remove')
    }
    this.bursts.length = kept
    c.restore()
  }

  reset(): void {
    this.bursts.length = 0
  }
}
