import { diamond, line, type Ctx } from './terrain.ts'
import { drawScenery } from './village.ts'

type Landmark = 'cemetery' | 'playground' | 'paved'
type Paint = [top: string, west: string, east: string]
const ink = '#263643',
  cream = '#fff9dc',
  shadow = '#18372954'
const red = '#eb4437',
  blue = '#196eb4',
  gold = '#ffcb2e'
const stone: Paint = ['#fff0c8', '#dfd1af', '#999a8a']
const timber: Paint = ['#ffe091', '#ca8747', '#845136']
const steel: Paint = ['#dee1d5', '#92a9ad', '#4d626d']

// u and v measure distance along each tile edge. One plot is 64 units square.
function tools(c: Ctx) {
  function dot(color: string, x: number, y: number, w = 1, h = 1) {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), w, h)
  }
  function stroke(color: string, x: number, y: number, a: number, b: number, w = 1) {
    line(c, x, y, a, b, color, w)
  }
  function edge(color: string, u: number, v: number, a: number, b: number, z = 0) {
    stroke(color, u - v, (u + v) / 2 - z, a - b, (a + b) / 2 - z)
  }
  function block(paint: Paint, u: number, v: number, w: number, d: number, h: number, z = 0, border = ink) {
    for (let i = -d; i < w; i++) {
      const left = i < w - d
      const top = Math.floor(Math.abs(i + 0.5) / 2)
      const bottom = Math.floor((w + d - Math.abs(i + 0.5 - w + d)) / 2)
      const x = u - v + i,
        y = (u + v) / 2 - z
      if (h) dot(left ? paint[1] : paint[2], x, y + bottom - h + 1, 1, h)
      dot(paint[0], x, y + top - h, 1, bottom - top + 1)
      if (border) {
        dot(border, x, y + top - h)
        dot(border, x, y + bottom)
        if (i === -d || i === w - 1 || i === w - d) dot(border, x, y + bottom - h, 1, h + 1)
      }
    }
  }
  function patch(color: string, u: number, v: number, w: number, d: number, z = 0) {
    block([color, color, color], u, v, w, d, 0, z, '')
  }
  function flowers(x: number, y: number, color: string) {
    dot('#305e35', x - 3, y - 1, 8, 2)
    dot('#5da335', x - 2, y - 2, 6, 2)
    dot('#a8d23e', x - 4, y - 2, 2)
    dot(color, x - 2, y - 3, 2, 2)
    dot(cream, x, y - 4, 2)
    dot(color, x + 2, y - 3, 2)
  }
  return { c, dot, stroke, edge, block, patch, flowers }
}

type Pen = ReturnType<typeof tools>

function headstone(p: Pen, x: number, y: number, h: number, light: boolean) {
  const { dot, stroke } = p
  const face = light ? '#e4dfc9' : '#a9b5b2'
  dot(shadow, x - 3, y, 13, 2)
  dot('#455151', x - 5, y - 2, 11, 3)
  dot('#89938b', x - 4, y - 2, 8, 2)
  dot(ink, x - 4, y - h, 9, h - 1)
  dot(ink, x - 3, y - h - 1, 7)
  dot(ink, x - 2, y - h - 2, 5)
  dot('#6d787c', x + 2, y - h, 2, h - 2)
  dot(face, x - 3, y - h + 1, 6, h - 2)
  dot(face, x - 2, y - h, 5, 2)
  dot(cream, x - 2, y - h - 1, 4)
  dot(cream, x - 3, y - h, 1, h - 3)
  if (h > 9) {
    dot('#615954', x - 1, y - h + 1, 1, 5)
    dot('#615954', x - 2, y - h + 2, 4)
    dot('#8e9187', x - 2, y - h + 7, 4)
  } else {
    stroke('#666968', x - 2, y - h + 2, x + 1, y - h + 3)
    dot('#737774', x - 1, y - h + 5, 3)
  }
}

function fence(p: Pen, x: number, y: number, length: number, dy: number) {
  const { dot, stroke } = p
  for (let i = 0; i < length; i += 4) {
    const row = y + i * dy
    dot(ink, x + i, row - 7, 1, 8)
    dot('#a3a99b', x + i, row - 7)
    dot(ink, x + i, row - 8)
  }
  for (const z of [0, 1, 5]) stroke(ink, x, y - z, x + length, y + length * dy - z)
  stroke('#8b9182', x, y - 2, x + length, y + length * dy - 2)
  for (const a of [0, length]) {
    const b = y + a * dy
    dot(ink, x + a - 2, b - 10, 5, 11)
    dot('#d8c6a9', x + a - 1, b - 9, 2, 9)
    dot('#7d8077', x + a + 1, b - 9, 1, 9)
    dot(ink, x + a - 3, b - 10, 7, 3)
    dot(cream, x + a - 2, b - 10, 5, 2)
    dot('#b08d54', x + a - 1, b - 12, 3, 2)
    dot('#f6d675', x + a - 1, b - 12, 2)
  }
}

function cemetery(p: Pen) {
  const { c, block, patch, edge, dot, stroke, flowers } = p
  diamond(c, 0, 0, 64, '#7db650', '#678e38')
  // An old gravel walk runs from the open gate to the cenotaph.
  patch('#bdab76', -7, -11, 10, 42)
  patch('#e7d29b', -6, -10, 8, 41)
  patch('#dbc58e', -25, 0, 52, 5)
  for (let i = 0; i < 10; i++) edge('#bcac81', -6, 4 * i - 8, 1, 4 * i - 8)
  fence(p, -60, 0, 60, -0.5)
  fence(p, 0, -30, 60, 0.5)
  drawScenery(c, 'willow', -26, -11, 7, 0)
  flowers(-35, -5, '#ff8361')
  headstone(p, -44, 0, 8, false)
  headstone(p, -15, -7, 9, true)
  headstone(p, 31, -6, 10, true)
  headstone(p, 45, 0, 8, false)
  flowers(44, 2, '#fb8583')
  // Three limestone courses and an obelisk with a bronze plaque.
  patch(shadow, -5, -18, 24, 16)
  block(steel, -10, -16, 16, 16, 2)
  block(stone, -8, -14, 12, 12, 3, 2)
  block(stone, -7, -13, 10, 10, 6, 5)
  block(stone, -8, -14, 12, 12, 2, 11)
  block(stone, -5, -11, 6, 6, 12, 13)
  for (let j = 0; j <= 7; j++) {
    const r = Math.min(j, 5)
    dot(ink, 6 - r, -39 + j, 2 * r + 1)
    if (r > 0) {
      dot(cream, 7 - r, -39 + j, r)
      dot('#aeab96', 7, -39 + j, r - 1)
    }
  }
  stroke('#fffbe5', 2, -31, 2, -20)
  // Brass star cast into the stone.
  dot('#81543a', 4, -27, 1, 6)
  dot('#81543a', 2, -25, 5, 2)
  dot('#e89d2c', 3, -25, 3, 3)
  dot(gold, 4, -26, 1, 3)
  dot(cream, 3, -25, 2)
  dot('#6b5741', -3, -13, 5, 4)
  dot('#f5bf60', -2, -12, 3)
  flowers(13, 0, '#ef5662')
  flowers(20, -3, '#f8bc23')
  headstone(p, -30, 6, 11, true)
  flowers(-32, 8, '#f38791')
  headstone(p, 19, 3, 9, false)
  headstone(p, 32, 8, 10, true)
  headstone(p, 6, 10, 11, true)
  headstone(p, 18, 15, 8, false)
  flowers(16, 18, '#ffdc44')
  headstone(p, -6, 16, 8, false)
  flowers(-4, 19, '#ff7c84')
  fence(p, -60, 0, 22, 0.5)
  fence(p, -24, 18, 24, 0.5)
  fence(p, 0, 30, 60, -0.5)
}

function parking(p: Pen) {
  const { c, dot, edge, patch, stroke } = p
  diamond(c, 0, 0, 64, '#bab5a6', '#797d74')
  diamond(c, 0, 0, 60, '#767e88', '#52596a')
  // A pair of parking rows share a one-way aisle.
  for (const v of [-27, 13]) {
    patch('#707782', -27, v, 54, 14)
    edge('#d4d3bc', -27, v < 0 ? -27 : 27, 27, v < 0 ? -27 : 27)
    for (let u = -27; u <= 27; u += 9) {
      edge('#eeecd5', u, v, u, v + 14)
      if (u === 27) continue
      const y = v < 0 ? -25 : 25
      edge('#4a5663', u + 2, y, u + 6, y)
      edge('#e6c45e', u + 2, y, u + 6, y, 1)
    }
  }
  for (let i = 0; i < 32; i++) {
    const u = ((i * 19) % 54) - 27,
      v = ((i * 13) % 26) - 12
    dot(i % 2 ? '#717882' : '#818690', u - v, (u + v) / 2, 1 + (i % 3))
  }
  for (const u of [-12, 7]) {
    edge('#e3dcbf', u - 4, 0, u + 4, 0)
    edge('#e3dcbf', u, 3, u + 4, 0)
    edge('#e3dcbf', u, -3, u + 4, 0)
  }
  // Blue accessible bay with striped transfer space.
  patch('#306caa', -25, -24, 14, 11)
  for (let u = -21; u < -10; u += 3) edge('#80b0cb', u, -24, u - 4, -13)
  dot(cream, 0, -22, 2, 2)
  dot(cream, 0, -20, 1, 3)
  dot(cream, 0, -18, 4)
  stroke(cream, 3, -18, 5, -15)
  dot(cream, -2, -19, 2)
  dot(cream, -3, -18, 1, 3)
  dot(cream, -2, -15, 4)
  dot(cream, 2, -16)
  // They paved around the last marker.
  stroke('#364056', 35, -3, 44, 0)
  stroke('#364056', 42, 0, 41, 3)
  stroke('#364056', 33, 1, 40, -2)
  headstone(p, 40, 0, 7, false)
  p.flowers(37, 2, '#ffbc52')
}

function tower(p: Pen) {
  const { block, dot, edge, stroke, patch } = p
  // Raised playhouse on blue steel legs.
  patch(shadow, -19, -5, 24, 17)
  for (const u of [-22, -10])
    for (const v of [-4, 8]) {
      const x = u - v,
        y = (u + v) / 2
      dot(ink, x - 1, y - 22, 4, 23)
      dot(blue, x, y - 21, 2, 21)
      dot('#74d6e8', x, y - 21, 1, 20)
    }
  block(timber, -24, -6, 16, 16, 3, 14)
  for (let i = 0; i < 5; i++) {
    const z = 4 + i * 3
    edge('#315287', -23, 20 - i * 2, -10, 20 - i * 2, z)
    edge(cream, -23, 20 - i * 2, -10, 20 - i * 2, z + 1)
  }
  for (const u of [-23, -10]) {
    stroke(ink, u - 21, (u + 21) / 2, u - 9, (u + 9) / 2 - 19, 3)
    stroke(blue, u - 21, (u + 21) / 2, u - 9, (u + 9) / 2 - 19, 2)
  }
  for (let i = 0; i < 5; i++) {
    const u = -22 + i * 3
    dot('#c3342d', u - 9, (u + 9) / 2 - 23, 2, 6)
  }
  edge(red, -23, 9, -9, 9, 23)
  edge(gold, -23, 9, -9, 9, 24)
  for (const u of [-22, -10])
    for (const v of [-4, 8]) {
      dot(ink, u - v, (u + v) / 2 - 29, 2, 12)
      dot('#4aafcd', u - v, (u + v) / 2 - 28, 1, 11)
    }
  // Hipped red roof and a pennant.
  for (let i = -19; i <= 19; i++) {
    const lo = -27 - Math.round(Math.abs(i) / 2)
    const hi = -46 + Math.round(Math.abs(i) / 2)
    dot(ink, -18 + i, hi, 1, lo - hi + 2)
    if (i === -19 || i === 19) continue
    dot(i < 0 ? red : '#b52d36', -18 + i, hi + 1, 1, lo - hi)
    dot(i < 0 ? '#ff8b38' : '#dc4732', -18 + i, hi + 1)
    dot(gold, -18 + i, lo)
  }
  stroke('#fd9947', -18, -45, -18, -29)
  dot(ink, -18, -56, 1, 11)
  for (let j = 0; j < 9; j++) {
    const k = Math.floor(j / 3)
    dot(j > 5 ? '#d97519' : gold, -17 + j, -55 + k, 1, 5 - 2 * k)
  }
  // Slide bed. Each strip runs across the slope, between the raised rails.
  const slope = (i: number) => Math.round(9 + 7 * Math.cos((Math.PI * i) / 24))
  for (let i = 0; i <= 24; i++) {
    const u = -9 + i,
      v = -2
    const z = slope(i)
    edge('#b95525', u, v, u, v + 10, z)
    edge(gold, u, v, u, v + 10, z + 1)
    edge(gold, u, v, u, v + 10, z + 2)
    dot('#ffed79', u - v - 1, (u + v + 1) / 2 - z - 2, 2)
  }
  for (const a of [-2, 8])
    for (let i = 0; i <= 24; i++) {
      const u = i - 9,
        x = u - a,
        y = (u + a) / 2 - slope(i)
      dot(ink, x, y - 5, 1, 6)
      dot(a === 8 ? '#d8392e' : '#f78513', x, y - 4, 1, 4)
      dot(a === 8 ? '#ff8b38' : cream, x, y - 4)
    }
}

function sandpit({ block, patch, dot, edge }: Pen) {
  patch(shadow, -6, 12, 22, 17)
  block(timber, -8, 11, 20, 16, 3)
  patch('#f2ca78', -6, 13, 16, 12, 3)
  for (let j = 0; j < 3; j++) edge('#fcdf87', -5, 15 + j * 3, -1, 15 + j * 3, 3)
  block(['#ffe7a1', '#efb94f', '#c58844'], -3, 14, 7, 5, 4, 3, '#b67c3c')
  for (const u of [-3, 2]) block(['#ffe7a1', '#efb94f', '#c58844'], u, 15, 2, 3, 3, 7, '#b67c3c')
  dot(ink, -16, -7, 1, 5)
  dot(red, -15, -7, 4, 2)
  dot(ink, -12, 7, 6, 6)
  dot(blue, -11, 8, 4, 4)
  dot('#52bedd', -12, 7, 6, 2)
  edge(red, 4, 21, 9, 21, 4)
  dot('#db392e', -13, 12, 3, 2)
}

function playground(p: Pen) {
  const { c, block, stroke, patch, edge, dot, flowers } = p
  diamond(c, 0, 0, 64, '#94bf49', '#698e3d')
  diamond(c, 0, 0, 55, '#e3aa55', '#b27b32')
  diamond(c, 0, 0, 52, '#e6bb70')
  // Timber edging and scattered wood chips.
  for (let i = 0; i < 100; i++) {
    const a = ((i * 43) % 49) - 24,
      b = ((i * 18) % 47) - 23
    dot(i % 2 ? '#f8d889' : '#d89d51', a - b, (a + b) / 2, 2)
  }
  for (let i = -28; i <= 28; i += 4) {
    const y = (i - 29) / 2
    for (const x of [i + 29, -i - 29]) {
      dot('#6d5337', x, y - 6, 3, 7)
      dot(i % 8 ? '#d27a34' : '#efa44a', x, y - 6, 2, 6)
      dot(cream, x, y - 6, 2)
    }
  }
  drawScenery(c, 'oak', -3, -22, 0, 0)
  flowers(-41, -6, '#ff7385')
  // Double A-frame. The seats move separately at draw time.
  patch('#d59e52', -5, -26, 25, 12)
  for (const x of [11, 39]) {
    const y = Math.round((x - 46) / 2)
    for (const d of [-1, 1]) {
      const a = x + d * 7,
        b = y - d * 3
      stroke(ink, x, y - 21, a, b, 3)
      stroke(red, x, y - 21, a, b, 2)
      dot('#ae372a', a, b, 3, 2)
    }
    stroke(ink, x - 4, y - 8, x + 4, y - 12)
  }
  stroke(ink, 10, -40, 41, -24, 4)
  stroke(blue, 10, -40, 41, -24, 3)
  stroke('#57dded', 10, -40, 41, -24)
  c.save()
  c.translate(-6, -3)
  tower(p)
  c.restore()
  sandpit(p)
  // Low seesaw with rubber stops.
  c.save()
  c.translate(5, 2)
  patch(shadow, 11, 0, 16, 9)
  block([gold, '#dc8731', '#d25325'], 16, 0, 5, 5, 5)
  stroke(ink, 4, 9, 30, 1, 4)
  stroke(red, 4, 9, 30, 1, 3)
  stroke('#ff9149', 4, 9, 30, 1)
  for (const x of [8, 25]) {
    const y = x === 8 ? 8 : 3
    dot(ink, x, y - 5, 2, 6)
    dot(blue, x - 2, y - 5, 6, 2)
  }
  c.restore()
  for (let i = -26; i < 26; i += 6) {
    edge('#ac7437', 28, i, 28, i + 4)
    if (i > -8 && i < 7) continue
    edge('#ac7437', i, 28, i + 4, 28)
  }
  flowers(-43, 5, '#ff5646')
  flowers(36, 8, '#fff484')
}

function swings({ stroke, dot }: Pen, time: number) {
  for (const x of [16, 28]) {
    const y = Math.round((x - 46) / 2) - 20
    const offset = Math.round(3 * Math.sin(time / 460 + x * 0.3))
    const z = y + 15 - Math.round(offset / 2)
    for (const d of [0, 7]) {
      const row = Math.round(d / 2)
      stroke(ink, x + d, y + row, x + d + offset, z + row)
      dot(gold, x + d, y + row, 2, 2)
      dot(cream, x + d, y + row + 4)
    }
    stroke(ink, x + offset, z, x + 7 + offset, z + 4, 3)
    stroke(blue, x + offset, z, x + 7 + offset, z + 4, 2)
    stroke('#71d8ed', x + offset, z, x + 7 + offset, z + 4)
  }
}

function ghost({ dot }: Pen, time: number) {
  const bob = Math.cos(time / 680)
  if (bob < -0.55) return
  const x = 18 + Math.round(Math.sin(time / 680) * 3),
    y = -22 - Math.round(9 * bob)
  for (let j = -10; j <= 10; j++) {
    const width = Math.round(Math.sqrt(100 - j * j))
    dot('#a3ffff36', x - width, y + j, 2 * width + 1)
    if (width > 4) dot('#b9ffff5c', x - width + 3, y + j, 2 * width - 5)
  }
  dot('#eefff8', x - 4, y - 3, 9, 9)
  dot('#eefff8', x - 3, y - 5, 7, 2)
  dot('#eefff8', x - 2, y - 6, 5)
  for (const d of [-4, -1, 2]) dot('#caf9fe', x + d, y + 6, 3, Math.round(1.6 + Math.sin(d + time / 180)))
  for (const d of [-3, 1]) dot('#244462', x + d, y - 2, 2, 3)
  dot('#62becf', x - 1, y + 2, 2)
}

export function haunt(c: Ctx, x: number, y: number, time: number) {
  c.save()
  c.translate(x, y)
  ghost(tools(c), time)
  c.restore()
}

const cache = new Map<Landmark, HTMLCanvasElement>()
/** Draw at the center of a two-by-two municipal lot. The night pass adds the scene tint. */
export function drawLandmark(
  c: Ctx,
  kind: Landmark,
  x: number,
  y: number,
  time: number,
  night: boolean,
): void {
  let sprite = cache.get(kind)
  if (!sprite) {
    sprite = document.createElement('canvas')
    sprite.width = 128
    sprite.height = 104
    const ctx = sprite.getContext('2d')!
    ctx.translate(64, 70)
    const paint = kind === 'cemetery' ? cemetery : kind === 'playground' ? playground : parking
    paint(tools(ctx))
    cache.set(kind, sprite)
  }
  c.drawImage(sprite, x - 64, y - 70)
  if (kind === 'paved' || (kind === 'cemetery' && !night)) return
  c.save()
  c.translate(x, y)
  if (kind === 'playground') swings(tools(c), time)
  else ghost(tools(c), time)
  c.restore()
}
