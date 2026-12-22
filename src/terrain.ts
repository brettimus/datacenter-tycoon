import { N, pos, random, type Tile } from './world.ts'
export const point = (x: number, y: number) => [(N + x - y) * 32, (x + y + 1) * 16] as const
export type Ctx = CanvasRenderingContext2D
export function diamond(c: Ctx, x: number, y: number, r: number, fill: string, border = '') {
  const h = r / 2
  for (let j = 0; j < h; j++) {
    const w = 2 * (j + 1)
    for (const v of [y - h + j, y + h - j - 1]) {
      if (fill) {
        c.fillStyle = fill
        c.fillRect(x - w, v, w * 2, 1)
      }
      if (border) {
        c.fillStyle = border
        c.fillRect(x - w, v, 2, 1)
        c.fillRect(x + w - 2, v, 2, 1)
      }
    }
  }
}
export function line(c: Ctx, x: number, y: number, u: number, v: number, color: string, w = 1) {
  c.fillStyle = color
  const n = Math.max(Math.abs(x - u), Math.abs(y - v), 1)
  for (let i = 0; i <= n; i++)
    c.fillRect(Math.round(x + ((u - x) * i) / n), Math.round(y + ((v - y) * i) / n), w, w)
}
function road(c: Ctx, t: Tile, tiles: Tile[], x: number, y: number) {
  const roadAt = (i: number) => ['road', 'bridge'].includes(tiles[i]?.ground)
  const p = pos(t.x, t.y),
    a = roadAt(p - 1) || roadAt(p + 1),
    b = roadAt(p - N) || roadAt(p + N)
  const bridge = t.ground === 'bridge'
  for (let i = -16; i < 16; i++) {
    const w = 32 - 2 * Math.abs(i + 0.5)
    let color = '',
      start = -w
    for (let j = -w; j <= w; j++) {
      const dx = j + 0.5,
        dy = i + 0.5
      const d = Math.min(a ? Math.abs(dy - dx * 0.5) : 20, b ? Math.abs(dy + dx * 0.5) : 20)
      const next =
        j === w
          ? ''
          : d < 10
            ? '#737982'
            : d < 12
              ? '#696f79'
              : d < 13
                ? '#505867'
                : d < 15
                  ? '#dad3b8'
                  : bridge
                    ? '#595368'
                    : '#afb18c'
      if (next !== color) {
        if (color) {
          c.fillStyle = color
          c.fillRect(x + start, y + i, j - start, 1)
        }
        color = next
        start = j
      }
    }
  }
  if (!a || !b) {
    const f = a ? 1 : -1
    for (let u = -12; u < 16; u += 16)
      line(c, x + u, y + (u * f) / 2, x + u + 7, y + ((u + 7) * f) / 2, '#ffde82')
    for (const off of [-10, 10]) {
      line(c, x - 16 - off * f, y - 8 * f + off / 2, x + 15 - off * f, y + 7.5 * f + off / 2, '#c9c6b8')
      if (!bridge) {
        const sign = Math.sign(off)
        for (let j = -12; j <= 12; j += 8) {
          const u = x + j - 14 * sign * f,
            v = y + (j * f) / 2 + 7 * sign
          line(c, u, v, u - f * sign, v + 0.5 * sign, '#b7b198')
        }
      }
    }
  } else {
    // Leave the center of the junction clear of the pedestrian crossings.
    for (const sign of [-1, 1])
      for (const f of [-1, 1]) {
        for (let i = -8; i <= 8; i += 4) {
          const u = x + sign * (12 + i),
            v = y + (sign * f * (12 - i)) / 2
          line(c, u, v, u + 3 * sign, v + 1.5 * sign * f, '#e6e2d2')
          line(c, u, v + 1, u + 3 * sign, v + 1.5 * sign * f + 1, '#e6e2d2')
        }
      }
  }
  if (bridge) {
    for (const f of [-1, 1]) {
      for (let j = 0; j < 4; j++)
        line(
          c,
          x - 16 + 14 * f,
          y - 9 - 7 * f - j,
          x + 16 + 14 * f,
          y + 7 - 7 * f - j,
          j === 3 ? '#ece0c0' : '#66596a',
        )
      for (let j = -16; j <= 16; j += 8) {
        c.fillStyle = '#50495a'
        c.fillRect(x + j + 14 * f, y + j / 2 - 7 * f - 7, 2, 7)
        c.fillStyle = '#fef4d4'
        c.fillRect(x + j + 14 * f, y + j / 2 - 7 * f - 7, 2, 2)
      }
      line(c, x - 16 + 14 * f, y - 14 - 7 * f, x + 16 + 14 * f, y + 2 - 7 * f, '#d2824a', 2)
    }
  }
}
// Sample adjacent tile centers together. This gives each bend one rounded
// shoreline instead of two independent strips of shallows crossing at the tip.
function river(c: Ctx, tiles: Tile[]) {
  const water = Uint8Array.from(tiles, (t) => Number(t.ground === 'river' || t.ground === 'bridge'))
  const clamp = (v: number) => Math.max(0, Math.min(N - 1, v))
  const wet = (x: number, y: number) => water[pos(clamp(x), clamp(y))]
  for (const t of tiles) {
    const { x: u, y: v } = t
    const near = [
      wet(u - 1, v - 1),
      wet(u, v - 1),
      wet(u + 1, v - 1),
      wet(u - 1, v),
      wet(u, v),
      wet(u + 1, v),
      wet(u - 1, v + 1),
      wet(u, v + 1),
      wet(u + 1, v + 1),
    ]
    if (!near.includes(1)) continue
    const [x, y] = point(u, v)
    const reeds: number[] = []
    for (let j = -16; j < 16; j++) {
      const w = 32 - 2 * Math.abs(j + 0.5)
      let run = 0,
        color = ''
      for (let i = -w; i <= w; i++) {
        // Convert the pixel center to offsets along the two tile axes.
        const a = (i + 0.5 + 2 * j + 1) / 64,
          b = (2 * j + 1 - i - 0.5) / 64
        const m = a < 0 ? -1 : 1,
          n = b < 0 ? -3 : 3
        const h = Math.abs(a),
          k = Math.abs(b)
        const front = near[4] * (1 - h) + near[4 + m] * h
        const back = near[4 + n] * (1 - h) + near[4 + n + m] * h
        let depth = front * (1 - k) + back * k
        let next = ''
        if (depth > 0.35 && i < w) {
          const px = x + i,
            py = y + j
          const hash = random(px + py * N * 64)
          const swell = Math.sin(px * 0.14 + py * 0.07) + Math.sin(py * 0.3 - px * 0.055)
          depth += 0.026 * swell + 0.03 * (hash - 0.5)
          const slope = (1 - k) * (near[4 + m] - near[4]) + k * (near[4 + m + n] - near[4 + n])
          const far = m * slope + (n * (back - front)) / 3 > 0
          if (depth > 0.83) next = '#409ccd'
          else if (depth > 0.74 + 0.025 * swell) next = '#48a9d2'
          else if (depth > 0.65) next = '#5bbdd3'
          else if (depth > 0.59) next = '#77d5d3'
          else if (depth > 0.56) next = hash < 0.85 ? '#ceefd6' : '#91dbd6'
          else if (depth > 0.5) next = '#e5c785'
          else if (depth > 0.455) {
            next = far ? '#a8824f' : '#a9c35b'
            if (hash < 0.055) reeds.push(px, py)
          }
        }
        if (next !== color) {
          if (color) {
            c.fillStyle = color
            c.fillRect(x + run, y + j, i - run, 1)
          }
          color = next
          run = i
        }
      }
    }
    for (let i = 0; i < reeds.length; i += 2) {
      const x = reeds[i],
        y = reeds[i + 1],
        h = 2 + ((x + y) % 3)
      c.fillStyle = '#648e42'
      c.fillRect(x, y - h, 1, h)
      c.fillRect(x + 2, y - h + 1, 1, h)
      c.fillStyle = '#bed965'
      c.fillRect(x + 1, y - h - 1, 1, h)
    }
    if (t.ground === 'river')
      for (let i = 0; i < 9; i++) {
        c.fillStyle = i % 2 ? '#6dc8da' : '#348cc4'
        c.fillRect(
          x + Math.round(random(t.seed + i) * 24 - 12),
          y + Math.floor(random(t.seed - i) * 14 - 7),
          (i % 4) + 2,
          1,
        )
      }
  }
}
export function drawTerrain(tiles: Tile[], scenario = 0) {
  const canvas = document.createElement('canvas')
  canvas.width = N * 64
  canvas.height = N * 32
  const c = canvas.getContext('2d')!
  const grass =
    scenario === 1
      ? ['#c3b460', '#ccba63', '#d0bf68', '#d2c06d', '#d5c571', '#d8c973']
      : scenario === 2
        ? ['#67a85e', '#70b364', '#79b669', '#79bc69', '#82c06c', '#8ec477']
        : ['#8fc55e', '#97c95f', '#9aca60', '#9dce64', '#a2d168', '#a6d268']
  for (const t of tiles) {
    const [x, y] = point(t.x, t.y)
    const s = t.seed
    const field = t.ground === 'field'
    const g = (Math.sin(t.x * 0.95 + t.y * 0.35) + Math.sin(t.x * 0.2 - t.y * 1.25)) * 0.5
    const color = grass[Math.max(0, Math.min(5, Math.round(2.6 + g * 1.6 + random(s) * 1.6 - 0.8)))]
    diamond(c, x, y, 32, field ? '#c08c4b' : color, field ? '' : '#648e4318')
    if (field) {
      const colors =
        t.x < 15 || t.y < 23 ? ['#c5953f', '#e9ba49', '#ffe582'] : ['#ab7536', '#e8a43d', '#ffd366']
      for (let j = -16; j < 16; j += 4) {
        for (let h = 0; h < 4; h++)
          line(c, x + j - 16, y + j / 2 + 8 - h, x + j + 14, y + j / 2 - 7 - h, colors[h % 3])
        for (let i = 0; i < 8; i++) {
          c.fillStyle = colors[2]
          c.fillRect(x + j - 16 + i * 4, y + j / 2 + 6 - i * 2 - (i % 2), 1, 2)
        }
      }
    } else {
      for (let i = 0; i < 11; i++) {
        const u = (random(s + i * 3) - 0.5) * 27,
          v = (random(s + i * 3 + 1) - 0.5) * 27
        const a = Math.round(x + u + v),
          b = Math.round(y + (u - v) / 2)
        c.fillStyle = i % 2 ? '#689e465f' : '#e0ec816f'
        c.fillRect(a, b, 1 + Math.floor(random(i + s) * 3), 1)
        if (i === 2 && s % 3 === 0) {
          c.fillStyle = '#719f3d'
          c.fillRect(a, b - 2, 1, 2)
          c.fillRect(a + 2, b - 1, 2, 1)
          c.fillStyle = s % 4 === 0 ? '#fff5cd' : '#ffdf57'
          c.fillRect(a, b - 3, 2, 1)
          c.fillRect(a + 3, b - 2, 1, 1)
        }
      }
    }
  }
  river(c, tiles)
  for (const t of tiles)
    if (t.ground === 'bridge' || t.ground === 'road') road(c, t, tiles, ...point(t.x, t.y))
  return canvas
}
const vehicles = new Map<string, HTMLCanvasElement>()
function vehicle(hue: string, van: boolean) {
  const sprite = document.createElement('canvas')
  sprite.width = 26
  sprite.height = 24
  const c = sprite.getContext('2d')!
  c.translate(13, 16)
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const ink = '#28303e',
    glass = '#77b8c5'
  // Draw the two visible sides and roof as one vertical strip per column.
  function body(start: number, end: number, z: number, h: number, paint: string, top: string, front: string) {
    for (let x = start - 3; x <= end + 3; x++) {
      const near = Math.min(x + 6, 2 * end - x),
        far = Math.max(x - 6, 2 * start - x)
      const edge = Math.floor(near / 2) - z,
        roof = Math.floor(far / 2) - z - h
      box(x, roof, 1, edge - roof + 1, ink)
      if (x === start - 3 || x === end + 3) continue
      box(x, roof + 1, 1, edge - h - roof, top)
      box(x, edge - h + 1, 1, h - 1, x < end - 3 ? paint : front)
    }
  }
  for (let x = -10; x <= 11; x++) {
    const edge = Math.round(Math.min(x + 6, 16 - x) / 2)
    box(x, edge - 4, 1, 6, '#30304180')
  }
  body(-7, 7, 1, 5, hue, hue, '#474e5a')
  if (van) {
    body(-7, 0, 5, 6, '#dedfd8', '#fff8e0', '#939da0')
    line(c, -9, -8, -4, -6, hue)
    body(0, 5, 5, 4, glass, hue, '#41677d')
    line(c, 3, -6, 7, -8, glass)
  } else {
    body(-5, 4, 5, 4, '#598396', hue, '#3c6278')
    line(c, -6, -8, -1, -6, glass)
    line(c, 2, -6, 6, -8, glass)
    box(-4, -7, 1, 3, ink)
  }
  for (const i of [-7, 2]) {
    const h = Math.floor((i + 6) / 2) - 2
    box(i - 2, h, 5, 3, ink)
    box(i - 1, h - 1, 3, 5, ink)
    box(i - 1, h, 2, 2, '#99a5b1')
  }
  box(-10, -6, 2, 2, '#ef4e34')
  box(4, 0, 2, 2, '#fff6b8')
  box(9, -2, 2, 2, '#fff6b8')
  line(c, 5, 3, 9, 1, '#bcc2be')
  return sprite
}
export function car(c: Ctx, x: number, y: number, d: number, hue: string, van: boolean) {
  const key = hue + van
  let sprite = vehicles.get(key)
  if (!sprite) {
    sprite = vehicle(hue, van)
    vehicles.set(key, sprite)
  }
  if (d < 0) {
    c.save()
    c.scale(-1, 1)
    c.drawImage(sprite, -x - 13, y - 16)
    c.restore()
  } else c.drawImage(sprite, x - 13, y - 16)
}
