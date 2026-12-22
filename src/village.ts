/** Village scenery. All dimensions below are in 1x sprite pixels. */
type Point = [number, number]
type Paint = [string, string, string]
const ink = '#263643'
const chalk = '#fff6db'
const stone: Paint = ['#dfd5ba', '#9c9b8c', '#fcf2d6']
const timber: Paint = ['#b77842', '#725041', '#e4a95c']
const white: Paint = ['#f5eac8', '#b6b5aa', '#fffce7']
const scarlet: Paint = ['#ea5042', '#a43142', '#ff8b57']
const shadow = 'rgba(25,60,53,.34)'

// u and v run along the two sides of the tile. Height is measured vertically.
function p(u: number, v: number, h = 0): Point {
  return [u - v, (u + v) / 2 - h]
}

function tools(ctx: CanvasRenderingContext2D, seed: number) {
  function random(n: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * n)
  }
  function dot(color: string, x: number, y: number, w = 1, h = 1) {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x), Math.round(y), w, h)
  }
  function line(color: string, a: Point, b: Point) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1]
    const length = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))))
    ctx.fillStyle = color
    for (let i = 0; i <= length; i++) {
      ctx.fillRect(Math.round(a[0] + (dx * i) / length), Math.round(a[1] + (dy * i) / length), 1, 1)
    }
  }
  function path(color: string, ...points: Point[]) {
    for (let i = 1; i < points.length; i++) line(color, points[i - 1], points[i])
  }
  // Rasterize convex faces with hard edges, including at the diagonal seams.
  function face(color: string, points: Point[], edge = ink) {
    const y = points.map((pt) => pt[1])
    const min = Math.ceil(Math.min(...y)),
      max = Math.floor(Math.max(...y))
    for (let row = min; row <= max; row++) {
      let left = Infinity,
        right = -Infinity
      for (let i = 0; i < points.length; i++) {
        const [ax, ay] = points[i],
          [bx, by] = points[(i + 1) % points.length]
        if (ay === by || row < Math.min(ay, by) || row > Math.max(ay, by)) continue
        const x = Math.round(ax + ((bx - ax) * (row - ay)) / (by - ay))
        left = Math.min(left, x)
        right = Math.max(right, x)
      }
      if (left <= right) dot(color, left, row, right - left + 1)
    }
    if (edge) path(edge, ...points, points[0])
  }
  function oval(color: string, x: number, y: number, rx: number, ry: number) {
    for (let j = -ry; j <= ry; j++) {
      const d = Math.round(rx * Math.sqrt(1 - (j * j) / (ry + 0.4) ** 2))
      dot(color, x - d, y + j, 2 * d + 1)
    }
  }
  function slab(color: string, u: number, v: number, w: number, d: number, h: number, edge = '') {
    face(color, [p(u, v, h), p(u + w, v, h), p(u + w, v + d, h), p(u, v + d, h)], edge)
  }
  function box(colors: Paint, u: number, v: number, w: number, d: number, h: number, z = 0, edge = ink) {
    const [light, dark, top] = colors
    const a = u + w,
      b = v + d,
      t = h + z
    face(light, [p(u, b, z), p(a, b, z), p(a, b, t), p(u, b, t)], edge)
    face(dark, [p(a, b, z), p(a, v, z), p(a, v, t), p(a, b, t)], edge)
    slab(top, u, v, w, d, t, edge)
  }
  return { dot, line, path, face, oval, slab, box, random }
}

type Pen = ReturnType<typeof tools>

// Bark to sunlit leaf tips, with warmer greens on the upper branches.
const oaks = [
  ['#1a4c41', '#215944', '#368045', '#5aa13d', '#83bf40', '#b5dd58'],
  ['#1c5045', '#216449', '#318553', '#4ca748', '#77c442', '#abdd4b'],
  ['#294e3a', '#376238', '#55813b', '#82a837', '#a6c931', '#d6e458'],
  ['#1c4741', '#205d49', '#367954', '#449b55', '#69b852', '#9bd858'],
]
const conifers = [
  ['#173d3e', '#185044', '#1d6951', '#398550', '#56a447', '#85c755'],
  ['#204342', '#225951', '#267863', '#3c9366', '#5ab55c', '#99d667'],
  ['#1c433b', '#205634', '#306d39', '#488d39', '#78b440', '#a5d755'],
]

/** A tuft has a dark rounded base and several overlapping sunlit facets. */
function tuft(pen: Pen, x: number, y: number, r: number, palette: string[], shade: number) {
  const { dot, oval, random } = pen
  oval(palette[0], x, y, r, Math.floor(r * 0.83))
  oval(palette[shade], x, y - 1, r - 1, Math.floor(r * 0.77))
  oval(palette[shade + 1], x - 1, y - 2, Math.max(r - 2, 1), Math.floor(r * 0.6))
  for (let i = 0; i < r; ++i) {
    const a = random(r * 2 - 2) - r + 1,
      b = Math.floor(Math.sqrt(r * r - a * a) * 0.68)
    dot(palette[shade + 2], x + a - 1, y - b + random(3) - 1, random(3) + 1)
    dot(palette[shade + 1], x + a, y + random(b), 1 + random(2))
    if (i % 2 === 0) dot(palette[shade - 1], x + a + 1, y + b - 1, 2, 2)
  }
}

function tree(pen: Pen, kind: string, variant: number) {
  const { oval, dot, path, random, line } = pen
  const pine = kind === 'pine',
    willow = kind === 'willow'
  const palette = pine ? conifers[variant % 3] : oaks[willow ? 2 : variant % 4]
  const r = (pine ? 8 : 10) + random(5)
  const h = pine ? r * 3 + random(9) : r * 2 + 5 + random(5)
  oval(shadow, 5, 1, r + 4, pine ? 4 : 6)
  oval(shadow, 1, 1, 5, 2)
  dot('#433836', -2, -h + 6, 5, h - 4)
  dot('#9e6541', -1, -h + 6, 2, h - 5)
  dot('#e69f58', -1, -7, 1, 6)
  path('#5f4032', [-4, 1], [-1, -2], [0, 0], [3, 1])
  dot('#4d883c', -6, 1, 2)
  dot('#b0d748', -5, 0)
  if (pine) {
    // Layer each skirt over the previous one, leaving gaps between branch tips.
    const count = Math.floor(h / 7)
    for (let i = 0; i < count; ++i) {
      const width = r - Math.floor(((r - 3) * i) / (count - 1))
      const base = -7 - Math.round(((h - 14) * i) / (count - 1))
      for (let j = -width; j <= width; ++j) {
        const along = Math.abs(j) / width
        const low = base - Math.round(along * 1.5) - random(3)
        const high = Math.min(
          low - 1,
          base - 4 - Math.round((1 - along) * (i === count - 1 ? 8 : 9)) + random(2),
        )
        const light = (j < 1 ? 1 : 0) + (i > count / 2 ? 1 : 0)
        dot(palette[0], j, high, 1, low - high + 2)
        if (Math.abs(j) === width) continue
        dot(palette[1 + light], j, high + 1, 1, low - high)
        dot(palette[2 + light], j, high + 1, 1, Math.floor((low - high) * 0.72))
        if (random(3) || j < 1) dot(palette[j === 0 ? 3 : 3 + light], j, high + 1, 1, 1 + random(3))
      }
      for (let j = 0; j < width / 2; j++) {
        const x = random(width - 1),
          y = base - Math.round((1 - x / width) * random(6)) - 3
        dot(palette[3 + random(2)], -x, y, 2)
        dot(palette[2], x, y, 1, 2)
      }
    }
    return
  }
  const top = -h + r
  path('#574334', [-7, -17], [-2, -8], [5, -15])
  line('#ae7547', [-6, -16], [-1, -10])
  oval(palette[0], 0, top, r + 1, r)
  const tufts = [
    [0, 5, 1],
    [6, 4, 1],
    [-5, 5, 2],
    [8, 0, 1],
    [-8, 1, 2],
    [5, -4, 2],
    [1, 1, 2],
    [-5, -3, 3],
    [0, -6, 3],
  ]
  for (const [x, y, shade] of tufts) {
    const cx = Math.round((x * r) / 10) + random(3) - 1
    const cy = top + Math.round((y * r) / 10) + random(3) - 1
    const size = Math.round(r * 0.4) + random(4)
    tuft(pen, cx, cy, size, palette, shade)
    if (willow && y >= 0) {
      for (let j = -size + 1; j < size; ++j) {
        const drop = random(8) + 5
        dot(palette[shade - 1], cx + j, cy, 1, drop + 2)
        dot(palette[shade + random(2)], cx + j, cy - 1, 1, drop)
        if (j % 2 === 0) dot(palette[shade + 2], cx + j, cy, 1, Math.ceil(drop / 2))
      }
    }
  }
}

function scrub(pen: Pen, rocks: boolean, variant: number) {
  const { dot, face, oval, random } = pen
  const base = random(5) - 2
  for (const x of [-7, 6, 0]) {
    const r = random(4) + (x ? 3 : 5),
      y = base + (x ? -1 : 2)
    oval(shadow, x + 2, y + 1, r + 1, Math.ceil(r / 2))
    if (rocks) {
      face(
        '#5b6b67',
        [
          [x - r, y],
          [x - r + 2, y - r],
          [x + 2, y - r - 1],
          [x + r, y - 3],
          [x + r, y],
          [x, y + 2],
        ],
        '#444d4d',
      )
      face(
        '#abb095',
        [
          [x - r, y - 1],
          [x - r + 2, y - r],
          [x, y - r],
          [x + 1, y - 2],
          [x - 2, y + 1],
        ],
        '',
      )
      face(
        '#d8d1ad',
        [
          [x - r + 1, y - r + 2],
          [x + 2, y - r - 1],
          [x + r - 2, y - 4],
          [x, y - 3],
        ],
        '',
      )
      dot('#fff2c6', x - 1, y - r, 2)
    } else {
      tuft(pen, x, y - Math.floor(r / 2), r, oaks[variant % 4], 3)
      if (variant % 3 !== 2)
        for (let j = 0; j < 3; j++) {
          dot([chalk, '#ffa879', '#ffcf51'][variant % 3], x + random(r) - 3, y - random(r) - 2, 2)
        }
    }
    dot('#5b9638', x - 4, y + 2, 2)
    dot('#bedc45', x - 4, y + 1)
  }
}

const copper: Paint = ['#53877a', '#345964', '#8ec2a1']
const slate: Paint = ['#537186', '#374558', '#819ba6']
const brick: Paint = ['#cf6649', '#883d38', '#f69456']
const tile: Paint = ['#dd573b', '#913540', '#ff9151']

function windowPane(pen: Pen, u: number, v: number, h: number, side = false, tall = false) {
  const { face, line, dot } = pen
  const w = 4,
    d = tall ? 8 : 5
  const xy = (x: number, y: number) => (side ? p(u, v + x, h + y) : p(u + x, v, h + y))
  face(side ? '#40586a' : '#5886a0', [xy(0, 0), xy(w, 0), xy(w, d), xy(0, d)])
  line(side ? '#84baba' : '#bceaea', xy(1, d - 1), xy(w - 1, d - 1))
  line(side ? '#9ea494' : chalk, xy(-1, 0), xy(w + 1, 0))
  dot(side ? '#7cb0b4' : '#ffeaba', ...xy(1, 2))
  if (tall) line(ink, xy(0, 4), xy(w, 4))
}

function gable(
  pen: Pen,
  roof: Paint,
  wall: Paint,
  u: number,
  v: number,
  w: number,
  d: number,
  h: number,
  rise: number,
) {
  const { face, line, path } = pen
  const back = u - 1,
    front = u + w + 1,
    mid = v + d / 2,
    ridge = h + rise
  const a = p(back, v - 1, h),
    b = p(front, v - 1, h),
    c = p(front, v + d + 1, h)
  const l = p(back, mid, ridge),
    r = p(front, mid, ridge)
  face(wall[1], [b, c, r], wall[1])
  face(roof[1], [a, l, r, b])
  line(roof[0], p(back + 1, v, h + 1), p(front - 1, v, h + 1))
  face(roof[0], [l, p(back, v + d + 1, h), c, r])
  for (let i = 1; i < rise / 2; i++) {
    const y = mid + (i * (d + 2)) / rise,
      z = ridge - i * 2
    for (let x = back + 1 + (i % 3); x < front - 2; x += 6) {
      line(i % 2 ? roof[2] : roof[1], p(x, y, z), p(x + 2, y, z))
    }
  }
  path(roof[2], p(back, mid, ridge - 1), p(front - 1, mid, ridge - 1))
  path(ink, b, r, c, p(back, v + d + 1, h))
  path(wall[2], p(front - 1, v - 1, h), p(front - 1, mid, ridge), p(front - 1, v + d + 1, h))
  path(ink, p(front, v - 1, h - 1), p(front, mid, ridge - 1), p(front, v + d + 1, h - 1))
}

function hedge(pen: Pen, x: number, y: number, n: number, sign: number) {
  for (let i = 0; i < n; ++i) {
    const cx = x + 3 * i,
      cy = y + sign * i * 1.5
    pen.oval(shadow, cx + 1, cy, 4, 1)
    tuft(pen, cx, cy - 2, 3, oaks[0], 2)
  }
}

function cottage(pen: Pen, variant: number) {
  const { slab, box, dot, line, path } = pen
  const facades: Paint[] = [
    white,
    ['#ffe18a', '#c68e56', '#fff4ba'],
    brick,
    ['#a3d8d1', '#698b95', '#d0f0d7'],
  ]
  const roofs = [tile, slate, slate, tile, copper]
  const wall = facades[variant % 4],
    roof = roofs[variant % 5]
  const height = variant % 3 ? 12 : 20
  slab(shadow, -7, -9, 24, 18, 0)
  slab('#d7c899', -3, 5, 6, 11, 0)
  for (let i = 9; i < 16; i += 3) line('#ab9c75', p(-3, i), p(3, i))
  box(stone, -11, -10, 22, 17, 2)
  box(wall, -11, -10, 22, 17, height - 2, 2)
  line(wall[2], p(-10, 7, 3), p(-10, 7, height - 1))
  for (let h = 4; h < height; h += 8) {
    windowPane(pen, -9, 7, h)
    windowPane(pen, 5, 7, h)
    windowPane(pen, 11, -7, h, true)
    windowPane(pen, 11, 1, h, true)
  }
  if (height > 12) windowPane(pen, -2, 7, 12)
  box(timber, -2, 7, 4, 1, 7, 2)
  dot('#ffdc58', ...p(1, 8, 5))
  box(stone, -3, 7, 6, 3, 1)
  path(chalk, p(-3, 10, 1), p(-3, 10, 9), p(3, 10, 9), p(3, 10, 1))
  box(roof, -4, 7, 8, 4, 1, 9)
  gable(pen, roof, wall, -11, -10, 22, 17, height, 10)
  windowPane(pen, 11, -4, height - 1, true)
  box(brick, -8, -2, 3, 3, 6, height + 8)
  box(stone, -9, -3, 5, 5, 1, height + 14)
  dot(ink, ...p(-7, -1, height + 15), 2)
  if (variant % 2) {
    box(white, 7, 3, 7, 5, 6)
    box(roof, 6, 2, 9, 7, 1, 6)
    windowPane(pen, 8, 8, 1)
  }
  hedge(pen, -23, 0, 3, 1)
  hedge(pen, 3, 10, 3, -1)
  for (let i = 0; i < 3; i++) dot('#ffac89', -23 + i * 3, i * 1.5 - 3, 2)
  // Roadside mailbox on a cedar post.
  line('#6c4938', p(5, 14), p(5, 14, 4))
  dot(ink, ...p(4, 14, 6), 4, 3)
  dot('#bbd2ce', ...p(4, 14, 6), 3)
  dot('#e54936', ...p(6, 14, 7), 1, 2)
}

function shop(pen: Pen, variant: number) {
  const { box, slab, line, face, dot } = pen
  const trim = [tile, copper, slate][variant % 3]
  slab(shadow, -9, -10, 26, 22, 0)
  slab('#d9cda6', -14, -13, 28, 28, 0)
  box(variant % 2 ? brick : stone, -12, -11, 24, 20, 19)
  for (let i = -10; i <= 5; i += 7) windowPane(pen, i, 9, 11)
  for (let i = -9; i <= 3; i += 6) {
    windowPane(pen, 12, i, 11, true)
    windowPane(pen, 12, i, 2, true)
  }
  box(trim, -13, -12, 26, 22, 2, 18)
  slab('#596270', -11, -10, 22, 18, 20)
  box(stone, 2, -7, 7, 5, 3, 20)
  dot(ink, ...p(4, -5, 23), 3, 2)
  dot('#92a6ae', ...p(5, -5, 23))
  for (let i = -11; i < 10; i += 5) windowPane(pen, i, 9, 1)
  for (let i = -12; i < 12; i += 3) {
    const light = i % 2 === 0
    face(light ? trim[0] : chalk, [p(i, 9, 10), p(i + 3, 9, 10), p(i + 3, 13, 8), p(i, 13, 8)], '')
    face(light ? trim[1] : '#cbb89c', [p(i, 13, 8), p(i + 3, 13, 8), p(i + 3, 13, 6), p(i, 13, 6)], '')
  }
  line(ink, p(-12, 13, 6), p(12, 13, 6))
  line(trim[1], p(-12, 9, 10), p(12, 9, 10))
  box(timber, 9, 12, 4, 3, 4)
  dot('#f6d541', ...p(9, 13, 4), 3)
  box(inkPanel, -9, 4, 18, 2, 8, 20)
  line(trim[2], p(-8, 6, 27), p(8, 6, 27))
  // A tiny marquee. The sign face is just wide enough for a 3x5 alphabet.
  const signs = [
    ['111001001110111', '100010101000100', '100011101100110', '100010101000100', '111010101000111'], // Cafe
    ['111011101110110', '100010001000101', '110011001100101', '100010001000101', '100011101110110'], // Feed
    ['110001001010101', '101010101110101', '110011101110110', '101010101110101', '110010101010101'], // Bank
  ]
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 15; x++) {
      if (signs[variant % 3][y][x] === '1') dot(chalk, ...p(x - 7, 6, 26 - y))
    }
  }
}
const inkPanel: Paint = ['#364352', '#263643', '#5e7581']

function church(pen: Pen) {
  const { slab, box, face, line, dot, path } = pen
  slab(shadow, -8, -7, 26, 18, 0)
  box(stone, -13, -8, 24, 16, 2)
  box(white, -13, -8, 24, 16, 15, 2)
  for (let i = -11; i < 7; i += 6) {
    windowPane(pen, i, 8, 5, false, true)
    dot(ink, ...p(i + 1, 8, 14), 3, 2)
    dot('#eab949', ...p(i + 2, 8, 11), 1, 5)
    line('#d36a49', p(i + 1, 8, 10), p(i + 3, 8, 10))
  }
  gable(pen, slate, white, -13, -8, 24, 16, 17, 13)
  box(white, 5, -5, 9, 10, 30)
  box(stone, 5, -5, 9, 10, 1, 24)
  box(timber, 14, -3, 1, 6, 10)
  box(stone, 14, -4, 2, 8, 1)
  path(ink, p(14, -3, 11), p(14, 0, 14), p(14, 3, 11))
  windowPane(pen, 14, -2, 16, true)
  box(slate, 4, -6, 11, 12, 2, 29)
  box(white, 6, -4, 7, 8, 7, 31)
  dot(ink, ...p(8, 4, 37), 3, 5)
  dot(ink, ...p(13, 1, 37), 3, 5)
  slab(slate[1], 4, -6, 11, 12, 38, ink)
  const tip = p(9, 0, 56)
  face(slate[0], [p(4, 6, 38), p(15, 6, 38), tip])
  face(slate[1], [p(15, 6, 38), p(15, -6, 38), tip])
  line(slate[2], p(5, 6, 38), tip)
  line('#825123', tip, p(9, 0, 62))
  dot('#f6be41', 7, -56, 5)
  hedge(pen, -19, 0, 3, 1)
}

function architecture(pen: Pen, kind: string, variant: number) {
  switch (kind) {
    case 'watertower':
      watertower(pen)
      break
    case 'tractor':
      tractor(pen, variant)
      break
    case 'barn':
      barn(pen)
      break
    case 'townhall':
      townhall(pen)
      break
    case 'house':
      cottage(pen, variant)
      break
    case 'shop':
      shop(pen, variant)
      break
    case 'church':
      church(pen)
      break
  }
}

function watertower(pen: Pen) {
  const { dot, path, line, oval, face } = pen
  oval(shadow, 7, 1, 17, 6)
  // Braced lattice legs. The back is in shadow through the front lattice.
  const foot = [
    [0, -7],
    [-12, 0],
    [12, 0],
    [0, 7],
  ]
  const beam = (a: Point, b: Point) => {
    line(ink, a, b)
    line('#607078', [a[0] + 1, a[1]], [b[0] + 1, b[1]])
  }
  for (const [x, y] of foot) {
    oval(ink, x, y, 3, 1)
    oval('#d2c8a9', x, y - 1, 2, 1)
    beam([x, y - 1], [x * 0.8, -32 + y])
    line(white[0], [x - 1, y - 2], [x * 0.8 - 1, -32 + y])
  }
  for (const sign of [-1, 1]) {
    const a: Point = [sign * 12, -2],
      b: Point = [sign * 11, -16],
      c: Point = [sign * 10, -31]
    path('#384556', a, [0, -10], c, [0, -25], b, [0, 4])
    line('#788384', b, [0, -10])
  }
  oval(ink, 0, -30, 10, 5)
  oval('#7d8582', -1, -31, 9, 5)
  const bands = [
    ['#812d36', '#ac2b31', '#dd4438', '#f46543', '#ff9c65'],
    ['#787987', '#9fa2a7', '#ddd6bc', '#fff2d6', '#fffce7'],
  ]
  oval(ink, 0, -34, 14, 7)
  dot(ink, -14, -50, 29, 17)
  for (let j = 0; j < 17; ++j) {
    const colors = bands[j < 5 || j > 11 ? 0 : 1]
    for (let x = -13; x <= 13; x++) {
      const y = -50 + j + Math.round(5 * Math.sqrt(1 - (x / 13) ** 2))
      const index = x > 10 ? 0 : x > 4 ? 1 : x < -10 ? 2 : x < -6 ? 4 : x < 0 ? 3 : 2
      dot(colors[index], x, y)
      if (x % 5 === 0 && (j === 5 || j === 14)) dot('#76726e', x, y)
    }
  }
  oval(ink, 0, -51, 15, 6)
  face(scarlet[1], [
    [-15, -52],
    [0, -60],
    [15, -52],
  ])
  oval(scarlet[1], 0, -52, 14, 5)
  face(
    scarlet[0],
    [
      [-14, -52],
      [0, -59],
      [4, -48],
      [-10, -49],
    ],
    '',
  )
  line(scarlet[2], [-13, -52], [0, -59])
  line(scarlet[2], [-7, -49], [0, -59])
  dot(ink, -2, -62, 5, 4)
  dot(chalk, -1, -62, 3, 2)
  // Service ladder.
  for (const x of [6, 10]) line(ink, [x, -46], [x, -29])
  for (let y = -46; y < -29; y += 3) line('#66606a', [6, y], [10, y - 1])
}

function tractor(pen: Pen, variant: number) {
  const { dot, line, box, oval } = pen
  const colors: Paint = variant % 2 ? ['#6baf39', '#407436', '#b4db58'] : scarlet
  oval(shadow, 2, 2, 22, 6)
  box(inkPanel, -11, -5, 24, 10, 4, 3)
  box(colors, -13, -6, 12, 12, 7, 6)
  box(white, -11, -5, 9, 10, 9, 13)
  box(['#5f99ad', '#365f7b', '#84bcbd'], -11, -5, 9, 10, 6, 15)
  line('#c4f7ed', p(-9, 5, 16), p(-6, 5, 20))
  box(colors, -13, -7, 13, 14, 1, 21)
  box(colors, 0, -5, 13, 10, 6, 6)
  box(inkPanel, 13, -4, 1, 8, 5, 6)
  for (let h = 7; h <= 10; h += 2) line('#a0a7a5', p(14, -3, h), p(14, 3, h))
  dot('#ffdc72', ...p(14, 4, 11), 2, 2)
  dot('#ffdc72', ...p(14, -4, 11), 2, 2)
  dot(ink, ...p(4, 2, 20), 2, 9)
  dot('#797d73', ...p(4, 2, 19), 1, 7)
  for (const [x, y, r] of [
    [11, -3, 4],
    [-14, -7, 7],
    [3, 4, 5],
  ]) {
    oval('#172738', x, y, r + 1, r)
    oval('#3b4448', x - 1, y, r - 1, r - 1)
    oval(ink, x - 1, y + 1, r - 1, r - 2)
    oval('#de9938', x - 1, y, r - 3, r - 3)
    dot('#ffda61', x - 2, y - r + 3, 2, 2)
    dot(ink, x - 1, y, 1, 2)
  }
}

function barn(pen: Pen) {
  const { box, slab, line, face, path, dot, oval } = pen
  const barnRed: Paint = ['#d94334', '#a32f30', '#fb6c42']
  slab(shadow, -16, -16, 48, 36, 0)
  slab('#ceb86a', -5, -13, 36, 26, 0)
  // Silo with ribbed metal bands.
  oval(shadow, 37, -3, 14, 5)
  oval(ink, 33, -6, 10, 5)
  dot(ink, 23, -49, 21, 44)
  for (let i = -9; i <= 9; ++i) {
    const y = -48 + Math.round(4 * Math.sqrt(1 - (i / 10) ** 2))
    dot(i > 3 ? '#8b9093' : i < -4 ? chalk : '#d6d3bc', 33 + i, y, 1, 42)
    for (let j = 0; j < 42; j += 7) dot('#646e79', 33 + i, y + j)
  }
  oval(ink, 33, -49, 11, 8)
  oval(slate[1], 33, -49, 10, 7)
  oval(slate[0], 31, -50, 8, 5)
  line(slate[2], [26, -53], [30, -55])
  box(stone, -23, -16, 41, 32, 2)
  box(barnRed, -23, -16, 41, 32, 19, 2)
  for (let i = -21; i < 17; i += 3) {
    line('#ae3528', p(i, 16, 3), p(i, 16, 20))
    line('#f45832', p(i + 1, 16, 3), p(i + 1, 16, 20))
  }
  for (let i = -19; i < 17; i += 10) windowPane(pen, i, 16, 9)
  for (const x of [-22, 17]) line(chalk, p(x, 16, 2), p(x, 16, 21))
  const roof = (u: number) => [p(u, -18, 21), p(u, -12, 34), p(u, 0, 40), p(u, 12, 34), p(u, 18, 21)]
  const back = roof(-25),
    front = roof(20)
  face(barnRed[1], front)
  for (let i = 0; i < 4; i++) {
    face([slate[1], slate[1], slate[0], '#44627a'][i], [back[i], back[i + 1], front[i + 1], front[i]])
    line(slate[2], back[i], front[i])
  }
  for (let u = -22; u < 19; u += 6) {
    path('#385266', ...roof(u))
    path('#698ba0', ...roof(u + 1))
  }
  path(chalk, ...front)
  path(chalk, p(20, -16, 21), p(20, 16, 21))
  box(inkPanel, 18, -10, 1, 20, 18)
  for (const v of [-9, 0]) {
    const corners = [p(20, v), p(20, v + 9), p(20, v + 9, 17), p(20, v, 17)]
    face('#bc3b2e', corners, chalk)
    line('#edcf9f', corners[0], corners[2])
    line('#edcf9f', corners[1], corners[3])
  }
  box(timber, 20, -4, 1, 8, 7, 25)
  face(ink, [p(22, -3, 26), p(22, 3, 26), p(22, 3, 31), p(22, -3, 31)], chalk)
  for (let j = 0; j < 3; j++) {
    const x = -1 - j * 9,
      y = 14 - j * 4
    oval('#91602d', x, y, 5, 4)
    oval('#f0b834', x, y - 1, 4, 3)
    dot('#ffe476', x - 2, y - 3, 4)
    dot('#c88629', x - 2, y - 1, 2, 2)
  }
}

function townhall(pen: Pen) {
  const { box, slab, line, face, dot, oval, path } = pen
  slab(shadow, -21, -17, 53, 43, 0)
  slab('#c5bca4', -29, -28, 58, 56, 0)
  slab('#e2d9bf', -28, -27, 56, 54, 0)
  for (let i = 0; i < 4; i++) {
    box(stone, -13, 12, 26, 16 - i * 3, 1, i)
  }
  box(stone, -25, -17, 50, 30, 4)
  box(brick, -24, -16, 48, 28, 25, 4)
  for (let i = -22; i < 22; i += 8) {
    windowPane(pen, i, 12, 6, false, true)
    windowPane(pen, i, 12, 18, false, true)
  }
  for (let j = -12; j < 12; j += 8) {
    windowPane(pen, 24, j, 6, true, true)
    windowPane(pen, 24, j, 18, true, true)
  }
  box(white, -25, -17, 50, 30, 2, 28)
  // Hipped standing seam roof and balustrade.
  const a = p(-26, 14, 30),
    b = p(26, 14, 30),
    c = p(26, -18, 30)
  const l = p(-16, -2, 40),
    r = p(16, -2, 40)
  face(copper[1], [l, r, c])
  face(copper[0], [a, b, r, l])
  face(copper[1], [b, c, r])
  line(copper[2], l, r)
  for (let j = 0; j < 10; j++) {
    line('#406370', p(-25 + j * 5.4, 14, 30), p(-16 + j * 3.4, -2, 40))
  }
  box(inkPanel, -5, 12, 10, 1, 15, 4)
  for (let i = -3; i <= 3; i += 2) line('#9e7042', p(i, 13, 5), p(i, 13, 17))
  dot('#ffcd45', ...p(0, 13, 11), 2, 2)
  // Portico, columns and pediment.
  box(white, -14, 12, 28, 7, 1, 3)
  for (const x of [-12, -6, 3, 9]) {
    box(stone, x, 15, 3, 3, 23, 4, '#887f70')
    line(chalk, p(x + 1, 18, 6), p(x + 1, 18, 26))
    box(white, x - 1, 14, 5, 5, 2, 4, '#887f70')
    box(white, x - 1, 14, 5, 5, 2, 26, '#887f70')
  }
  box(white, -15, 11, 30, 9, 2, 28)
  face(white[0], [p(-15, 20, 30), p(15, 20, 30), p(0, 20, 40)])
  face(copper[1], [p(0, 20, 40), p(0, 6, 40), p(15, 6, 30), p(15, 20, 30)])
  path(chalk, p(-14, 20, 30), p(0, 20, 39), p(14, 20, 30))
  oval('#be8c36', -20, -24, 2, 2)
  dot('#f6cd5b', -21, -25, 2, 2)
  box(white, -8, -10, 16, 16, 3, 39)
  box(stone, -7, -9, 14, 14, 13, 42)
  for (const [x, y] of [
    [-5, -46],
    [9, -45],
  ]) {
    oval(ink, x, y, 5, 5)
    oval(chalk, x, y, 4, 4)
    path('#62464a', [x, y - 3], [x, y], [x + 2, y + 1])
  }
  box(white, -8, -10, 16, 16, 2, 55)
  box(white, -5, -7, 10, 10, 8, 57)
  for (const x of [-6, -2, 4, 8]) dot(ink, x, -63, 3, 6)
  box(copper, -6, -8, 12, 12, 1, 65)
  const peak = p(0, -2, 74)
  face(copper[0], [p(-6, 4, 66), p(6, 4, 66), peak])
  face(copper[1], [p(6, 4, 66), p(6, -8, 66), peak])
  line(ink, peak, p(0, -2, 86))
  dot('#edbb49', 1, -88, 3, 2)
  hedge(pen, -44, -1, 4, 1)
  hedge(pen, 4, 23, 4, -1)
}

interface Stamp {
  canvas: HTMLCanvasElement
  cx: number
  cy: number
}

const stamps = new Map<string, Stamp>()
const variations: Record<string, number> = {
  house: 20,
  shop: 6,
  tractor: 2,
  oak: 32,
  pine: 24,
  willow: 12,
  rock: 8,
  shrubs: 12,
}

function bake(kind: string, variant: number): Stamp {
  const big = kind === 'townhall' || kind === 'barn'
  const cx = big ? 64 : 32,
    cy = big ? 92 : 66
  const canvas = document.createElement('canvas')
  canvas.width = cx * 2
  canvas.height = cy + cx / 2 + 1
  const ctx = canvas.getContext('2d')!
  ctx.translate(cx, cy)
  const pen = tools(ctx, variant * 312414)
  switch (kind) {
    case 'rock':
    case 'shrubs':
      scrub(pen, kind === 'rock', variant)
      break
    case 'oak':
    case 'pine':
    case 'willow':
      tree(pen, kind, variant)
      break
    default:
      architecture(pen, kind, variant)
  }
  return { canvas, cx, cy }
}

/** Draw one cached scenery tile. The clock uses milliseconds. */
export function drawScenery(
  ctx: CanvasRenderingContext2D,
  kind: string,
  x: number,
  y: number,
  seed: number,
  time: number,
): void {
  const variant = (seed >>> 0) % (variations[kind] ?? 1)
  const key = kind + variant
  let stamp = stamps.get(key)
  if (!stamp) {
    stamp = bake(kind, variant)
    stamps.set(key, stamp)
  }
  ctx.drawImage(stamp.canvas, x - stamp.cx, y - stamp.cy)
  if (kind === 'townhall') {
    const color = ctx.fillStyle
    for (let i = 0; i < 13; i++) {
      const top = y - 86 + Math.round(Math.sin(time * 0.005 - i * 0.45) * i * 0.16)
      ctx.fillStyle = '#b53037'
      ctx.fillRect(x + 3 + i, top, 1, 7)
      ctx.fillStyle = '#f24b39'
      ctx.fillRect(x + 3 + i, top, 1, 5)
      ctx.fillStyle = i < 5 ? '#324b79' : chalk
      ctx.fillRect(x + 3 + i, top + (i < 5 ? 0 : 3), 1, i < 5 ? 5 : 1)
    }
    ctx.fillStyle = color
  } else if (kind === 'shop' && Math.sin(time * 0.003 + seed) > 0) {
    const color = ctx.fillStyle
    ctx.fillStyle = '#fdd55a'
    ctx.fillRect(x - 14, y - 27, 1, 6)
    ctx.fillRect(x + 2, y - 19, 1, 6)
    ctx.fillStyle = color
  }
}
