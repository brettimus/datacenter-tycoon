// The flight display has a fixed 280 × 110 pixel raster. Keep the horizon and
// the station on integer pixels even as the flight path changes.
type Context = CanvasRenderingContext2D
const width = 280,
  height = 110
const ink = '#11152c',
  ivory = '#fffad9',
  silver = '#b7cfda',
  steel = '#6579a1'
const gold = '#ffcb56',
  copper = '#ee6329',
  cyan = '#96fcff'

function hash(x: number, y: number) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

function noise(x: number, y: number) {
  const u = Math.floor(x),
    v = Math.floor(y)
  const a = x - u,
    b = y - v
  return (
    (1 - b) * ((1 - a) * hash(u, v) + a * hash(u + 1, v)) +
    b * ((1 - a) * hash(u, v + 1) + a * hash(u + 1, v + 1))
  )
}

function oval(c: Context, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color
  for (let j = -h; j <= h; j++) {
    const radius = Math.round(w * Math.sqrt(1 - (j / (h + 0.25)) ** 2))
    c.fillRect(x - radius, y + j, 2 * radius + 1, 1)
  }
}

function spark(c: Context, x: number, y: number, r: number, color: string) {
  c.fillStyle = color
  c.fillRect(x - r, y, r * 2 + 1, 1)
  c.fillRect(x, y - r, 1, 2 * r + 1)
  c.fillStyle = ivory
  c.fillRect(x, y, 1, 1)
}

// Ocean, shelf, beach, lowland, highland, cloud shadow, cloud and cloud top.
// The palette changes across the terminator. The dark coast carries city lights.
const day = [
  '#1956a6',
  '#208bd1',
  '#31bfd2',
  '#93d99a',
  '#56b37c',
  '#338789',
  '#729dcb',
  '#b4e3ef',
  '#f2fff9',
]
const dusk = [
  '#183579',
  '#2055a5',
  '#2186ac',
  '#6abeae',
  '#328a93',
  '#27678e',
  '#425fa6',
  '#789dca',
  '#acc5dc',
]
const night = [
  '#111c4f',
  '#162959',
  '#1f3a70',
  '#235278',
  '#1e476a',
  '#1a3059',
  '#1a2663',
  '#2b4277',
  '#406094',
]
const stars = ['#080f2b', '#0e1637', '#141d48', '#1d2556', '#2c2e69', '#3c3680', '#52428b']
const limb = ['#d9fff9', '#7afffb', '#4ed9fe', '#3aa4ef', '#2877c8', '#2656a8', '#20397c', '#1d2b63']
const dawn = ['#493869', '#864971', '#ca5763', '#fa8360', '#ffb56d', '#ffdc80', '#fff4ba', '#fffff2']
const horizon = (x: number) => 58 + Math.round(320 - Math.sqrt(320 ** 2 - (x - 149) ** 2))

function earth(x: number, y: number, d: number) {
  // Compress the terrain toward the limb. Two fields of different scales trace
  // the coastline and the high clouds independently.
  const v = 11 * Math.sqrt(d) + x * 0.016
  const u = x - v * 0.12
  const coast = noise((u + 12) / 35, v / 21) * 0.62 + noise(u / 11, v / 8) * 0.26 + noise(u / 3, v / 3) * 0.12
  const wx = u + noise(u / 18, v / 12) * 7
  const wy = v + noise(u / 29, v / 25) * 18
  const cloud = noise(wx / 23, wy / 6) * 0.69 + noise(wx / 7, wy / 4) * 0.21 + hash(x, y) * 0.1
  const shade = x + 1.18 * d + hash(x, y) * 4
  const palette = shade < 174 ? day : shade < 205 ? dusk : night
  let k = coast < 0.35 ? 0 : coast < 0.48 ? 1 : coast < 0.5 ? 2 : coast < 0.53 ? 3 : coast < 0.64 ? 4 : 5
  if (palette === night && k >= 3 && noise(x / 5, y / 4) > 0.56 && hash(x + 8, y) > 0.8)
    return hash(x, y) > 0.6 ? '#fff292' : '#ec9759'
  if (cloud > 0.6) k = cloud > 0.7 ? 8 : 7
  else if (cloud > 0.55) k = 6
  return palette[k]
}

function sky() {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const c = canvas.getContext('2d')!
  for (let x = 0; x < width; x++) {
    const edge = horizon(x)
    for (let y = 0; y < height; y++) {
      const d = y - edge
      const dust = hash(x, y)
      let color
      if (d < 0) {
        const band = Math.max(0, 1 - Math.abs(55 - y - 0.29 * x + noise(x / 30, y / 17) * 17) / 30)
        const cloud = band * (noise(x / 25, y / 19) + noise(x / 7, y / 6) * 0.3)
        color = stars[Math.floor(Math.min(6, 0.65 + y / 72 + cloud * 3.9 + dust * 0.55))]
      } else color = earth(x, y, d)
      if (d >= -7 && d <= 0) color = limb[-d]
      if (d > 0 && d <= 5) color = d < 3 ? '#5cdae8' : '#359cdd'
      // Gold light spills over the limb before sunrise.
      const distance = Math.hypot((x - 27) * 0.73, (d + 1) * (d < 0 ? 1 : 2.5))
      const glow = Math.floor(8.9 - distance * 0.35 + dust * 0.45)
      if (glow >= 0 && (d < -6 || glow >= 3)) color = dawn[Math.min(7, glow)]
      c.fillStyle = color
      c.fillRect(x, y, 1, 1)
    }
  }
  for (let i = 1; i < 255; i++) {
    const x = Math.floor(hash(i, 17) * width),
      y = Math.floor(hash(i, 33) * 86)
    if (y >= horizon(x) - 10) continue
    c.fillStyle = ['#7b83b9', '#494c87', '#efe9de', '#96d1f6', '#555385'][i % 5]
    c.fillRect(x, y, 1, 1)
  }
  c.translate(8, -2)
  // Crescent moon with a cool, cratered night side.
  oval(c, 251, 20, 11, 11, '#8997b8')
  oval(c, 250, 20, 10, 10, '#fff0c8')
  oval(c, 254, 21, 9, 10, '#556293')
  oval(c, 253, 20, 9, 9, '#66749f')
  oval(c, 251, 17, 3, 2, '#536092')
  oval(c, 257, 23, 2, 2, '#526394')
  oval(c, 242, 18, 1, 2, '#c7bac0')
  oval(c, 245, 26, 2, 1, '#b4afc2')
  return canvas
}

function makeStation(count: number) {
  const sprite = document.createElement('canvas')
  sprite.width = 236
  sprite.height = 84
  const c = sprite.getContext('2d')!
  c.translate(118, 42)
  const glints: number[][] = []
  const lamps: number[][] = []
  // Shear the truss, panels and barrels along a shared orbital axis.
  function rect(x: number, y: number, w: number, h: number, color: string) {
    c.fillStyle = color
    for (let i = x; i < x + w; i++) c.fillRect(i, y - Math.round(i / 6), 1, h)
  }
  function disc(x: number, y: number, w: number, h: number, color: string) {
    oval(c, x, y - Math.round(x / 6), w, h, color)
  }
  const left = -16 * count,
    right = 16 * count
  const length = 24 + count * 6
  for (const sign of [-1, 1]) {
    const root = sign < 0 ? left : right
    const arm = sign < 0 ? root - length - 13 : root
    rect(arm, -3, length + 13, 7, ink)
    rect(arm, -2, length + 13, 1, ivory)
    rect(arm, 2, length + 13, 1, steel)
    for (let i = 0; i < length + 12; i++) rect(arm + i, Math.abs(3 - (i % 6)) - 1, 1, 1, silver)
    rect(root + sign * (length + 12) - 1, -4, 3, 8, gold)
    const wing = sign < 0 ? root - length - 10 : root + 10
    for (const side of [-1, 1]) {
      const mast = wing + length / 2
      rect(mast - 3, side === 1 ? 2 : -10, 7, 8, ink)
      rect(mast - 2, side === 1 ? 3 : -9, 5, 6, copper)
      rect(mast - 2, side === 1 ? 3 : -9, 2, 6, gold)
      // Individual blue cells with a sliding specular stripe.
      for (let j = 0; j < 16; j++) {
        const x = wing + Math.floor((j - 8) / 3) + side * 3,
          y = side > 0 ? 6 + j : j - 21
        rect(x - 1, y, length + 2, 1, ink)
        if (j === 0 || j === 15) {
          rect(x, y, length, 1, j === 0 ? ivory : gold)
          continue
        }
        glints.push([x, y, j, sign])
        for (let i = 0; i < length; i++) {
          const color =
            i % 6 === 0 || j % 5 === 0
              ? '#142d64'
              : i % 6 === 1 || j % 5 === 1
                ? '#739ef2'
                : (i + j) % 3
                  ? '#375dca'
                  : '#396bdf'
          rect(x + i, y, 1, 1, color)
        }
        rect(x, y, 1, 1, side === 1 ? silver : gold)
        rect(x + length - 1, y, 1, 1, '#a4ced3')
      }
    }
  }

  // Tracking dish and light on the first module.
  const dish = left + 14
  rect(dish - 2, -22, 5, 13, ink)
  rect(dish - 1, -21, 3, 12, silver)
  rect(dish, -20, 2, 9, steel)
  for (let i = -8; i <= 8; i++) {
    const h = Math.round(Math.sqrt(68 - i * i) * 0.86)
    const y = -24 - Math.round(i * 0.75)
    rect(dish + i, y - 1, 1, h + 3, ink)
    rect(dish + i, y, 1, h + 1, i < 1 ? ivory : silver)
    if (Math.abs(i) < 7) rect(dish + i, y, 1, 1, '#a4c4d2')
  }
  for (let j = 0; j < 7; j++) rect(dish - j, -24 - j, 2, 1, silver)
  disc(dish - 6, -30, 1, 1, gold)

  // Port and starboard manoeuvring clusters.
  rect(right - 3, -9, 10, 19, ink)
  rect(right, -7, 7, 14, steel)
  rect(right + 2, -7, 2, 14, gold)
  for (const y of [-8, 5]) {
    rect(right + 4, y, 6, 4, ink)
    rect(right + 5, y + 1, 5, 1, silver)
    rect(right + 8, y + 1, 1, 2, cyan)
  }

  for (let n = count - 1; n >= 0; n--) {
    const x = left + n * 32
    // Cooling fins, satellite uplinks and service ladders along the spine.
    if (n > 0) {
      rect(x + 7, -19, 20, 6, ink)
      rect(x + 8, -18, 18, 5, steel)
      for (let j = 8; j < 26; j += 3) rect(x + j, -18, 1, 5, ivory)
    }
    const mast = x + 25
    rect(mast, -23, 2, 11, steel)
    rect(mast, -23, 1, 11, ivory)
    rect(mast - 2, -21, 6, 1, silver)
    rect(mast - 1, -25, 3, 3, ink)
    rect(mast, -25, 2, 2, '#923551')
    lamps.push([mast, -25 - Math.round(mast / 6), n, -1])
    // Round pressure vessel. Highlight the sunward edge of each docking collar.
    for (let y = -14; y <= 14; y++) {
      const shift = Math.round(5 * Math.sqrt(1 - (y / 14) ** 2))
      const u = x + shift
      rect(u, y, 33, 1, ink)
      if (Math.abs(y) === 14) continue
      rect(
        u,
        y,
        30,
        1,
        y < -11
          ? silver
          : y < -6
            ? ivory
            : y < 1
              ? '#e4ede3'
              : y < 8
                ? '#b8cbd3'
                : y < 11
                  ? steel
                  : '#3b4e73',
      )
      rect(u + 1, y, 3, 1, y < -6 ? gold : y < 6 ? copper : '#a03d29')
      rect(u + 5, y, 1, 1, steel)
      rect(u + 27, y, 1, 1, y < 0 ? silver : steel)
      rect(u + 29, y, 1, 1, y < 4 ? ivory : silver)
    }
    rect(x + 12, -11, 11, 3, steel)
    rect(x + 13, -10, 9, 1, cyan)
    rect(x + 25, -10, 3, 2, gold)
    // Recessed rack bays with independently cycling status lamps.
    rect(x + 12, -5, 18, 14, ivory)
    rect(x + 12, -6, 18, 14, ink)
    for (let j = 0; j < 3; j++) {
      const y = j * 4 - 5
      rect(x + 13, y, 16, 3, '#334966')
      rect(x + 14, y + 1, 7, 1, ink)
      rect(x + 22, y + 1, 2, 1, '#65caf8')
      lamps.push([x + 26, y + 1 - Math.round((x + 26) / 6), n, j])
    }
    rect(x + 11, 10, 13, 1, silver)
    rect(x + 11, 11, 13, 1, '#455678')
    rect(x + 25, 10, 3, 2, copper)
  }

  // Layered airlock at the near end.
  disc(left, 0, 7, 14, ink)
  disc(left, 0, 6, 13, '#6a7ca2')
  disc(left - 1, -1, 5, 12, ivory)
  disc(left - 1, 0, 5, 10, copper)
  disc(left - 2, 0, 4, 9, ink)
  disc(left - 2, 0, 3, 7, steel)
  disc(left - 3, 0, 2, 5, '#204675')
  disc(left - 4, -2, 1, 3, cyan)

  // Composite a cached hull. Only the small highlights and beacons change.
  return (ctx: Context, time: number) => {
    ctx.drawImage(sprite, -118, -42)
    for (const [x, y, n, j] of lamps) {
      if (j < 0) {
        if ((Math.floor(time / 430) + n) % 3 === 0) {
          ctx.fillStyle = '#ff623a'
          ctx.fillRect(x, y, 2, 2)
          ctx.fillStyle = ivory
          ctx.fillRect(x, y, 1, 1)
        }
      } else {
        ctx.fillStyle = hash(Math.floor(time / 220) + n, j) > 0.2 ? '#8bffb4' : '#3e8979'
        ctx.fillRect(x, y, 2, 1)
      }
    }
    for (const [x, y, j, side] of glints) {
      if (j % 5 === 0) continue
      const start = Math.floor(((time * 0.014 + side * 7 + 120) % 82) - j * 0.6)
      for (let i = start; i < start + 5; i++) {
        if (i <= 0 || i >= length - 1 || i % 6 === 0) continue
        ctx.fillStyle = i === start + 4 ? '#aafcff' : '#51bdff'
        ctx.fillRect(x + i, y - Math.round((x + i) / 6), 1, 1)
      }
    }
  }
}

const paint: Record<string, string> = {
  k: ink,
  w: ivory,
  s: silver,
  b: '#5073ae',
  o: copper,
  y: gold,
  c: cyan,
}
function stamp(c: Context, x: number, y: number, rows: string[]) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const color = paint[row[i]]
      if (color) {
        c.fillStyle = color
        c.fillRect(x + i, y + j, 1, 1)
      }
    }
  })
}

function traffic(c: Context, time: number) {
  const t = (time / 155 + 68) % 180
  if (t < 128) {
    const y = 85 - Math.floor(t),
      x = 2 + Math.floor(t * 0.6)
    for (let i = 0; i < 13; i++) {
      if (hash(Math.floor(time / 130), i) > 0.4) {
        c.fillStyle = i < 5 ? gold : '#c16558'
        c.fillRect(x + 2 - Math.floor(i * 0.6), y + 12 + i, 1, 1)
      }
    }
    stamp(c, x, y, [
      '      kk',
      '     kwo',
      '     kwo',
      '    kwwsk',
      '   kwccbk',
      '  kwwbbk',
      ' kokwssk',
      'kokwssk',
      'kkwssok',
      ' kkbkok',
      ' yykok',
      ' oykk',
      ' o',
    ])
  }
  const u = Math.floor((time / 140 + 29) % 325)
  const x = 281 - u,
    y = 40 + Math.round(Math.sin(u * 0.035) * 9)
  stamp(c, x, y, ['      w', 'bbbb ksk bbbb', 'bssbwwywwbssb', 'bbbb kok bbbb', '      b'])
  if (Math.sin(time * 0.004) > 0.6) spark(c, x + 6, y + 1, 2, ivory)
}

function service(c: Context, time: number) {
  const x = Math.round(23 + Math.sin(time * 0.001) * 3),
    y = Math.round(20 + Math.sin(time * 0.0012) * 2)
  for (let i = 0; i <= x; i++) {
    const j = Math.round(13 + ((y - 4) * i) / x + Math.sin((i * Math.PI) / x) * 5)
    c.fillStyle = ink
    c.fillRect(i, j - 1, 1, 3)
    c.fillStyle = silver
    c.fillRect(i, j, 1, 1)
  }
  stamp(c, x - 2, y, [
    '    kkkkk',
    '   kwwwwsk',
    '  kwyyyyysk',
    '  kwywyookk',
    '  kwyyooobk',
    '   kkkkkssk',
    ' kkkwwwwkk  k',
    'kwwsksbbskskwk',
    ' kkskwyowbkwk',
    '   kwwwwssk',
    '   ksssbbk',
    '   kwwkksk',
    '  kwwskkswk',
    '   kkk  ksk',
    '         k',
  ])
}
const stations = new Map<number, ReturnType<typeof makeStation>>()

let backdrop: HTMLCanvasElement | undefined

export function drawOrbit(c: CanvasRenderingContext2D, time: number, modules: number): void {
  const count = Math.max(0, Math.min(3, Math.floor(modules)))
  c.save()
  c.imageSmoothingEnabled = false
  c.drawImage((backdrop ??= sky()), 0, 0)
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(hash(i, 9) * width)
    const y = Math.floor(hash(i, 11) * (horizon(x) - 13))
    const pulse = Math.sin(time * 0.002 + i * 13)
    if (pulse > 0.45 && (x < 246 || y > 32)) spark(c, x, y, pulse > 0.9 ? 2 : 1, i % 2 ? cyan : ivory)
  }
  if (count) {
    traffic(c, time)
    c.translate(135 + Math.round(4 * Math.sin(time * 0.00039)), 42 + Math.round(3 * Math.sin(time * 0.00091)))
    if (count === 3) service(c, time)
    if (!stations.has(count)) stations.set(count, makeStation(count))
    stations.get(count)!(c, time)
  }
  c.restore()
}
