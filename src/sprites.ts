/**
 * Isometric industrial sprites, drawn once at native pixel resolution.
 * Each tile spans 16 units along both axes. Heights are in screen pixels.
 */
type Paint = readonly [roof: string, west: string, east: string]

const ink = '#263643'
const chalk = '#fff9dc'
const white = '#fffef3'
const asphalt = '#677887'
const shadow = '#18372950'
const navy = '#193344'
const amber = '#ffae29'
const ivory: Paint = ['#fff8d8', '#e7e2c5', '#94a4a8']
const porcelain: Paint = [white, '#fff3d4', '#b9c9c1']
const steel: Paint = ['#c5d5d0', '#8ca7ac', '#577183']
const iron: Paint = ['#738d96', '#506875', '#344a5c']
const stone: Paint = ['#adb2a5', '#808c85', '#57686c']
const copper: Paint = ['#ffb234', '#ff7625', '#c34521']
const glass: Paint = ['#91e7e8', '#2875a1', '#1d4968']
const live = '#86ffb3'

class Brush {
  readonly c: CanvasRenderingContext2D

  constructor(c: CanvasRenderingContext2D) {
    this.c = c
  }

  rect(x: number, y: number, w: number, h: number, color: string) {
    this.c.fillStyle = color
    this.c.fillRect(Math.round(x), Math.round(y), w, h)
  }

  line(x: number, y: number, x2: number, y2: number, color: string) {
    const n = Math.ceil(Math.max(Math.abs(x - x2), Math.abs(y - y2)))
    this.c.fillStyle = color
    for (let i = 0; i <= n; i++) {
      const t = i / (n || 1)
      this.c.fillRect(Math.round(x + t * (x2 - x)), Math.round(y + t * (y2 - y)), 1, 1)
    }
  }

  oval(x: number, y: number, rx: number, ry: number, color: string) {
    this.c.fillStyle = color
    for (let i = -ry; i <= ry; i++) {
      const width = Math.round(rx * Math.sqrt(1 - (i / (ry + 0.3)) ** 2))
      this.c.fillRect(x - width, y + i, 2 * width + 1, 1)
    }
  }

  // The left facade has constant v. The right facade has constant u.
  edge(u: number, v: number, z: number, u2: number, v2: number, z2: number, color: string) {
    this.line(2 * (u - v), u + v - z, 2 * (u2 - v2), u2 + v2 - z2, color)
  }

  // A cuboid rasterized in vertical strips keeps the two-pixel stair step
  // flush across stacked floors and neighboring roofs.
  box(
    u: number,
    v: number,
    w: number,
    d: number,
    z: number,
    h: number,
    paint: Paint,
    border: string | null = ink,
  ) {
    const x = 2 * (u - v),
      y = u + v - z
    const front = 2 * (w - d)
    for (let i = -2 * d; i < 2 * w; i++) {
      const near = y + w + d - Math.floor(Math.abs(i - front + 0.5) / 2)
      const far = y + Math.floor(Math.abs(i + 0.5) / 2)
      if (h > 0) this.rect(x + i, near - h + 1, 1, h, i < front ? paint[1] : paint[2])
      this.rect(x + i, far - h, 1, near - far + 1, paint[0])
      if (border) {
        this.rect(x + i, near, 1, 1, border)
        this.rect(x + i, far - h, 1, 1, border)
        if (i === -2 * d || i === 2 * w - 1 || i === front - 1) {
          this.rect(x + i, near - h, 1, h + 1, border)
        }
      }
    }
  }

  flat(u: number, v: number, w: number, d: number, z: number, color: string) {
    this.box(u, v, w, d, z, 0, [color, color, color], null)
  }

  shade(w: number, d: number, offset = 4) {
    this.flat(-w / 2 + offset, -d / 2 - offset, w, d, 0, shadow)
  }

  beacon(x: number, y: number, on: boolean) {
    this.rect(x - 1, y - 2, 3, 3, ink)
    this.rect(x - 1, y - 2, 2, 2, on ? '#ff4a24' : '#98453d')
    if (on) this.rect(x - 1, y - 2, 1, 1, '#fff478')
  }
}

function slab(b: Brush, n: number, tarmac = false) {
  const r = n * 8 - 0.5
  b.shade(2 * r, 2 * r, 1.5)
  b.box(-r, -r, 2 * r, 2 * r, 0, 2, stone, '#425451')
  b.flat(1 - r, 1 - r, 2 * r - 2, 2 * r - 2, 2, tarmac ? asphalt : '#929f99')
}

function bush(b: Brush, x: number, y: number, r: number) {
  b.oval(x + 2, y, r + 1, 1, shadow)
  b.oval(x, y - r, r, r, '#215944')
  b.oval(x - 1, y - r - 1, r - 1, r - 1, '#439340')
  b.oval(x - 1, y - r - 2, r - 2, 1, '#83bf40')
}

function fan(b: Brush, x: number, y: number, r: number) {
  b.oval(x, y + 1, r + 1, r / 2, '#536977')
  b.oval(x, y, r + 1, r / 2, chalk)
  b.oval(x, y, r, r / 2, ink)
  b.oval(x, y, r - 2, r / 2 - 1, '#536677')
  b.line(x - r + 1, y + 1, x + r - 1, y - 1, ink)
  b.line(x - 1, y - r / 2 + 1, x + 1, y + r / 2 - 1, ink)
  b.rect(x - 1, y, 2, 1, '#aec2c1')
}

function duct(b: Brush, u: number, v: number, w: number, d: number, z: number) {
  b.flat(u + 1, v - 1, w, d, z, shadow)
  b.box(u, v, w, d, z, 3, steel, asphalt)
  if (d > w) {
    for (let i = 2; i < d; i += 4) b.edge(u, v + i, z + 3, u + w, v + i, z + 3, '#92a7a5')
  } else {
    for (let i = 2; i < w; i += 4) b.edge(u + i, v, z + 3, u + i, v + d, z + 3, '#92a7a5')
  }
}

function hall(b: Brush, level: number, powered: boolean) {
  const roof = 26 + 8 * (level - 1)
  slab(b, 2, true)
  b.shade(26, 22)
  // Trailer apron and parking spaces
  for (let i = -10; i <= 10; i += 4) b.edge(i, 11, 2, i, 14, 2, '#dedbc1')
  for (let i = -10; i <= 10; i += 2) b.flat(11, i, 2, 0.5, 2, amber)

  b.box(-13, -11, 24, 21, 2, 4, iron)
  // Divide the glass into banks of windows, with highlights on the sunny side.
  for (let z = 8; z <= roof - 10; z += 8) {
    b.box(-13, -11, 24, 21, z - 3, 3, ivory)
    b.box(-13, -11, 24, 21, z, 5, [ivory[0], navy, ink], null)
    for (let i = 0; i < 23; i += 2) {
      const u = -12 + i
      b.edge(u, 10, z + 2, u + 1, 10, z + 2, glass[1])
      b.edge(u, 10, z + 3, u + 1, 10, z + 3, powered ? '#6bd7e0' : '#537589')
      if (i < 20) b.edge(11, 9 - i, z + 2, 11, 8 - i, z + 2, powered ? '#459bbf' : '#415968')
    }
  }
  for (let i = -12; i < 10; i += 6) b.box(i, 10, 1, 0.5, 4, roof - 7, porcelain, null)
  for (let i = -10; i < 10; i += 5) b.box(11, i, 0.5, 1, 4, roof - 7, ivory, null)
  // Strip of orange ACM cladding and raised parapet
  b.box(-13.5, -11.5, 25, 22, roof - 6, 4, copper, '#973e24')
  b.box(-13.5, -11.5, 25, 22, roof - 2, 2, porcelain)
  b.flat(-12.5, -10.5, 23, 20, roof, '#a3b4b1')
  b.flat(-12, -10, 22, 19, roof, '#d7d9c7')
  // Mechanical penthouse, service conduit and chillers
  duct(b, -11, -9, 18, 2, roof)
  duct(b, -11, -7, 2, 13, roof)
  b.flat(-7, -8, 15, 9, roof, shadow)
  b.box(-8, -6, 14, 6, roof, 5, steel)
  for (let i = 0; i < 7; i++) b.edge(i * 2 - 7, 0, roof + 1, i * 2 - 7, 0, roof + 4, '#466476')
  fan(b, -4, -roof - 13, 6)
  fan(b, 10, -roof - 6, 6)
  duct(b, -7, 2, 16, 2, roof)
  for (let i = -7; i <= 6; i += 5) {
    b.box(i, 5, 4, 3, roof, 3, ivory)
    b.flat(i + 1, 5.5, 2, 2, roof + 3, asphalt)
  }
  b.line(-38, -roof - 6, -38, -roof - 15, ink)
  b.line(-37, -roof - 6, -37, -roof - 14, chalk)
  // Loading bay and striped boom
  b.box(-7, 10, 9, 1.5, 2, 11, ivory)
  b.box(-6, 11, 7, 0.5, 2, 9, iron)
  for (let h = 3; h < 11; h += 2) b.edge(-5, 11.5, h, 0, 11.5, h, '#8e9ba1')
  b.box(-7, 10, 9, 2, 12, 2, copper)
  for (const u of [-7, 2]) {
    b.box(u, 12, 0.5, 0.5, 2, 4, iron, null)
    b.edge(u, 12, 4, u, 12, 6, amber)
  }
  for (let i = -8; i < 8; i += 6) {
    b.box(11, i, 2, 5, 2, 8, steel)
    for (let j = 1; j <= 3; j++) b.edge(13, i + j, 4, 13, i + j, 8, navy)
    b.edge(13, i + 1, 8, 13, i + 3, 8, powered ? live : '#ca644c')
  }
  bush(b, -51, -2, 3)
  bush(b, -46, 1, 3)
  bush(b, -12, 17, 3)
  bush(b, -8, 19, 3)
}

function fence(b: Brush, x: number, y: number, dx: number, dy: number, bays: number) {
  const end = x + dx * bays,
    bottom = y + dy * bays
  for (let i = 0; i < bays; i++) {
    const xp = x + dx * i,
      yp = y + dy * i
    b.line(xp, yp - 5, xp + dx, yp, '#34454f91')
    b.line(xp, yp, xp + dx, yp - 5, '#34454f91')
  }
  b.line(x, y - 6, end, bottom - 6, chalk)
  b.line(x, y - 5, end, bottom - 5, '#394959')
  b.line(x, y, end, bottom, '#394959')
  for (let i = 0; i <= bays; i++) b.rect(x + dx * i, y + dy * i - 7, 1, 8, ink)
}

function lattice(b: Brush, x: number, y: number) {
  // Angle-iron legs flare out at the base.
  for (const sign of [-1, 1]) {
    const toe = x + 12 * sign,
      knee = x + 5 * sign
    b.oval(toe, y, 4, 2, ink)
    b.oval(toe, y - 1, 3, 1, steel[0])
    b.line(toe, y, knee, y - 31, ink)
    b.line(toe - sign, y, knee - sign, y - 31, steel[1])
    b.line(toe - 2 * sign, y, knee - 2 * sign, y - 31, ink)
    b.line(knee, y - 31, x + sign * 2, y - 62, ink)
    b.line(knee - sign, y - 31, x + sign, y - 62, copper[1])
    b.line(knee - 2 * sign, y - 31, x, y - 62, ink)
    b.line(knee, y - 31, x + sign * 20, y - 42, ink)
    b.line(knee, y - 30, x + sign * 20, y - 41, steel[1])
    b.line(x + sign * 3, y - 49, x + sign * 15, y - 56, ink)
  }
  let prev = 11,
    start = 1
  for (const h of [14, 24, 32, 41, 49, 56]) {
    const width = Math.round(2 + 9 * (1 - h / 60) ** 2)
    b.line(x - prev, y - start, x + width, y - h, ink)
    b.line(x + prev, y - start, x - width, y - h, ink)
    b.line(x - width, y - h, x + width, y - h, ink)
    b.line(x - width, y - h - 1, x + width, y - h - 1, steel[0])
    start = h
    prev = width
  }
  for (const h of [42, 56]) {
    const w = h === 42 ? 22 : 17
    b.rect(x - w, y - h - 1, w * 2 + 1, 4, ink)
    b.rect(x - w + 1, y - h, w * 2 - 1, 1, h === 42 ? chalk : amber)
    b.rect(x - w + 1, y - h + 1, w * 2 - 1, 1, h === 42 ? steel[1] : copper[1])
    for (const sign of [-1, 1]) {
      const col = x + sign * (w - 2)
      b.rect(col - 1, y - h + 2, 3, 7, ink)
      for (let j = 0; j < 3; j++) b.rect(col - 2, y - h + 3 + j * 2, 4, 1, '#67959a')
    }
  }
  b.line(x, y - 61, x, y - 65, ink)
}

function cabinet(b: Brush, u: number, v: number, powered: boolean) {
  b.box(u, v, 7, 5, 2, 10, steel)
  b.box(u, v, 7, 5, 11, 2, ivory)
  b.flat(u + 1, v + 1, 5, 3, 13, '#d2ceaf')
  b.flat(u + 1, v + 1, 4, 2, 13, '#f4edcf')
  b.box(u + 1, v + 5, 4, 0.5, 3, 7, iron)
  b.edge(u + 2, v + 5.5, 9, u + 3, v + 5.5, 9, powered ? live : '#ed5343')
  for (let i = 0; i < 3; i++) b.edge(u + 7, v + 1, 5 + i * 2, u + 7, v + 4, 5 + i * 2, ink)
}

function insulator(b: Brush, x: number, y: number, h: number) {
  b.rect(x - 1, y - h, 3, h + 1, ink)
  b.rect(x, y - h - 1, 1, 2, amber)
  for (let j = 2; j < h; j += 2) {
    b.rect(x - 2, y - j, 5, 1, navy)
    b.rect(x - 2, y - j, 3, 1, '#7dbdb8')
  }
}

function grid(b: Brush) {
  slab(b, 2)
  b.shade(21, 21, 7)
  fence(b, -52, -2, 8, -4, 6)
  fence(b, 52, -2, -8, -4, 6)
  b.box(-1, -12, 12, 8, 2, 10, ivory)
  b.box(-1, -12, 12, 8, 12, 3, copper)
  for (let i = 0; i < 3; i++) b.box(i * 3, -4, 2, 1, 3, 7, iron)
  for (let i = 0; i < 3; i++) {
    const u = 3 + i * 4
    b.box(u, -3, 3, 5, 2, 6, steel)
    insulator(b, u * 2 + 4, u - 7, 12)
  }
  lattice(b, -13, -2)
  // Slack leads from the tower to the switchgear
  b.line(2, -50, 20, -40, ink)
  b.line(20, -40, 26, -9, ink)
  b.line(7, -36, 16, -27, ink)
  b.line(16, -27, 18, -12, ink)
  b.line(-33, -36, -37, -22, ink)
  b.line(-37, -22, -36, -11, ink)
  for (let i = 0; i < 3; i++) {
    b.box(-11 + i * 4, 6, 3, 5, 2, 6, iron)
    insulator(b, -36 + i * 8, -10 + i * 4, 8)
  }
  cabinet(b, 4, 6, true)
  fence(b, -52, -2, 8, 4, 5)
  fence(b, 52, -2, -8, 4, 6)
}

function substation(b: Brush, level: number, powered: boolean) {
  slab(b, 2)
  b.shade(24, 20)
  fence(b, -52, -2, 8, -4, 6)
  fence(b, 52, -2, -8, -4, 6)
  // Busbars and ceramic standoffs
  for (let i = 0; i < 4; i++) {
    const x = 4 + i * 10,
      y = -21 + i * 5
    b.oval(x, y, 4, 2, '#4d6170')
    b.rect(x - 1, y - 14, 3, 15, ink)
    b.rect(x - 1, y - 13, 1, 14, white)
    insulator(b, x, y - 14, 8)
    b.line(x, y - 22, x - 5, y - 15, ink)
  }
  b.line(4, -44, 34, -29, ink)
  b.line(4, -45, 34, -30, amber)
  const h = 16 + level * 2
  b.box(-10, -7, 15, 13, 2, 4, iron)
  const yellow: Paint = ['#ffda57', '#ffad1f', '#cb6318']
  b.box(-10, -7, 15, 13, 6, h - 6, yellow)
  for (let i = -8; i < 4; i += 2) b.box(i, 6, 1, 1, 6, h - 8, steel)
  for (let i = -6; i < 5; i += 2) b.box(5, i, 1, 1, 6, h - 8, iron)
  b.box(-10.5, -7.5, 16, 14, h, 3, yellow)
  b.flat(-9, -6, 13, 11, h + 3, '#d97b21')
  b.flat(-8, -5, 11, 9, h + 3, '#ffbe37')
  for (let i = 0; i < 3; i++) {
    const x = -6 + 9 * i,
      y = i * 4 - 15 - h
    insulator(b, x, y, 12)
    insulator(b, x - 10, y + 6, 8)
  }
  cabinet(b, 7, -4, powered)
  cabinet(b, 3, 5, powered)
  fence(b, -52, -2, 8, 4, 5)
  fence(b, 52, -2, -8, 4, 6)
  // Electrical hazard placard
  b.rect(-30, 2, 10, 10, ink)
  b.rect(-29, 3, 8, 8, '#ffd836')
  b.line(-24, 4, -27, 7, ink)
  b.line(-27, 7, -23, 7, ink)
  b.line(-23, 7, -26, 10, ink)
}

function powerLine(b: Brush, mask: number, powered: boolean) {
  b.oval(3, 0, 7, 2, shadow)
  b.line(0, 0, 21, 0, shadow)
  b.oval(0, 0, 4, 2, '#3c5343')
  b.oval(0, -1, 3, 1, steel[1])
  b.rect(-2, -29, 4, 29, ink)
  b.rect(-1, -28, 1, 27, '#e1a358')
  b.rect(0, -28, 1, 27, '#ae653a')
  b.rect(-2, -8, 4, 3, ink)
  b.rect(-2, -8, 3, 2, powered ? amber : steel[0])
  for (const h of [20, 26]) {
    b.rect(-7, -h, 14, 3, ink)
    b.rect(-6, -h + 1, 12, 1, '#d1975a')
    for (const x of [-5, 4]) {
      b.rect(x - 1, -h - 3, 3, 3, ink)
      b.rect(x - 1, -h - 3, 2, 1, powered ? '#98ecda' : '#87979b')
    }
    for (let i = 0; i < 4; i++) {
      if (!(mask & (1 << i))) continue
      const dx = i < 2 ? 1 : -1,
        dy = i === 1 || i === 2 ? 1 : -1
      if (mask & (16 << i)) {
        const col = dx * (h === 20 ? 15 : 18)
        b.line(dx * 5, -h - 2, col, dy * 8 - 7, ink)
        b.line(col, dy * 8 - 7, col, dy * 8, ink)
        b.rect(col - 1, dy * 8 - 4, 3, 5, ink)
        b.rect(col - 1, dy * 8 - 3, 2, 2, powered ? amber : steel[0])
      } else {
        b.line(dx * 5, -h - 2, dx * 11, dy * 4 - h + 1, ink)
        b.line(dx * 11, dy * 4 - h + 1, dx * 16, dy * 8 - h + 2, ink)
      }
    }
  }
}

function solar(b: Brush, level: number) {
  slab(b, 2, true)
  const panel: Paint = ['#2457a1', navy, '#19395d']
  for (let j = 0; j < 3; j++) {
    const v = -13 + j * 9
    b.flat(-10, v, 24, 8, 3, shadow)
    for (let u = -10; u <= 10; u += 10) b.box(u, v + 3, 1, 2, 2, 4, iron)
    b.box(-13, v, 26, 7, 6, 2, panel)
    // Rows of blue cells with a diagonal reflection
    for (let k = 0; k < 2; k++) {
      for (let i = 0; i < 8; i++) {
        const glass = i === 2 + k || i === 6 + k ? '#4b9bea' : i % 3 ? '#296abe' : '#225094'
        b.flat(-12 + i * 3, v + 0.75 + k * 3, 2.5, 2.5, 8, glass)
      }
    }
    for (let i = -12; i <= 12; i += 3) b.edge(i, v + 0.5, 8, i, v + 6.5, 8, '#7cc5ea')
    b.edge(-12, v + 3.5, 8, 12, v + 3.5, 8, '#7cc5ea')
    b.edge(-13, v, 8, -13, v + 7, 8, chalk)
    b.edge(-13, v + 7, 8, 13, v + 7, 8, steel[0])
  }
  for (let i = 0; i < level; i++) b.box(10 - 3 * i, 12, 2.5, 2, 2, 5, ivory)
}

function office(b: Brush, level: number, powered: boolean) {
  slab(b, 1)
  b.shade(12, 12, 4)
  const roof = 26 + 7 * level
  b.box(-6, -6, 11, 11, 2, 6, iron)
  for (let z = 8; z < roof; z += 7) {
    b.box(-6, -6, 11, 11, z, 7, glass)
    for (let i = 0; i < 5; i++) {
      const u = -5 + i * 2
      b.edge(u, 5, z, u, 5, z + 6, '#165373')
      b.edge(5, u, z, 5, u, z + 6, navy)
      const reflection = ((z - 8) / 7 + i) % 5
      for (let h = 2; h <= 5; h++) {
        b.edge(u, 5, z + h, u + 1, 5, z + h, reflection === 2 ? '#99f0ed' : '#4faace')
        if (reflection === 3 && powered) b.edge(5, u, z + h, 5, u + 1, z + h, '#fae686')
      }
    }
    b.edge(-6, 5, z + 6, 5, 5, z + 6, '#aedee4')
    b.edge(5, -6, z + 6, 5, 5, z + 6, '#6097b8')
  }
  b.box(-6, 5, 1, 0.5, 2, roof - 2, porcelain, null)
  b.box(4, 5, 1, 0.5, 2, roof - 2, ivory, null)
  b.box(5, -6, 0.5, 1, 2, roof - 2, steel, null)
  b.box(-6.5, -6.5, 12, 12, roof, 2, porcelain)
  b.flat(-5.5, -5.5, 10, 10, roof + 2, '#8b9daa')
  b.box(-4, -4, 6, 7, roof + 2, 5, ivory)
  b.flat(-3, -3, 4, 5, roof + 7, '#acb9b7')
  b.line(3, -roof - 9, 3, -roof - 22, ink)
  b.rect(4, -roof - 22, 8, 5, '#a74634')
  b.rect(4, -roof - 22, 7, 4, '#fa6726')
  b.rect(6, -roof - 21, 2, 2, chalk)
  b.box(-3, 5, 5, 1, 2, 6, glass)
  b.box(-4, 5, 7, 2, 8, 2, copper)
  bush(b, 7, 7, 3)
  bush(b, 12, 4, 3)
}

function battery(b: Brush, level: number, powered: boolean) {
  slab(b, 1)
  b.shade(13, 12, 3)
  const h = 11 + 3 * level
  const green: Paint = ['#9add6a', '#61b952', '#2b754f']
  for (const v of [-6.5, 0.5]) {
    b.box(-6, v, 12, 5, 2, h, green)
    b.box(-6, v, 12, 5, h, 2, ivory)
    for (let u = -5; u < 5; u++) {
      b.edge(u, v + 5, 4, u, v + 5, h - 2, '#45904e')
      if (u % 3 === 0) b.edge(u, v, h + 2, u, v + 5, h + 2, '#d2d3bb')
    }
    b.box(6, v + 0.5, 0.5, 4, 3, h - 6, iron)
    for (let z = h - 5; z > 3; z -= 3) b.edge(6.5, v + 1, z, 6.5, v + 3, z, powered ? live : steel[1])
  }
  b.rect(-16, -h + 3, 9, 9, '#25614b')
  b.line(-11, -h + 4, -14, -h + 7, chalk)
  b.line(-14, -h + 7, -10, -h + 7, chalk)
  b.line(-10, -h + 7, -13, -h + 10, chalk)
}

function park(b: Brush) {
  b.flat(-7, -7, 14, 14, 0, '#629f40')
  b.flat(-6, -6, 12, 12, 0, '#80bd45')
  b.flat(-8, -1, 16, 2, 0, '#eccc8e')
  b.flat(-1, -8, 2, 16, 0, '#eccc8e')
  b.oval(0, 0, 15, 8, '#d6984b')
  b.oval(0, -1, 15, 7, '#f3d89c')
  for (const x of [-16, 13, 20]) {
    const y = x === 20 ? 1 : -2
    b.oval(x + 4, y, 7, 3, shadow)
    b.rect(x - 1, y - 10, 3, 11, '#654d38')
    bush(b, x, y - 4, 7)
    bush(b, x + 3, y - 6, 5)
    bush(b, x - 1, y - 11, 5)
  }
  b.oval(0, -1, 10, 5, '#6d6c5a')
  b.oval(0, -3, 10, 5, chalk)
  b.oval(0, -3, 8, 4, '#187eaa')
  b.oval(0, -2, 7, 3, '#4dd6dc')
  b.rect(-1, -10, 3, 8, '#8d9277')
  b.rect(-1, -10, 1, 7, white)
  b.oval(0, -9, 4, 2, ivory[2])
  b.oval(0, -10, 4, 1, white)
  b.oval(0, -10, 3, 1, '#4dd6dc')
  for (const sign of [-1, 1]) {
    b.line(0, -10, 2 * sign, -14, '#defdfa')
    b.line(2 * sign, -14, 5 * sign, -12, '#defdfa')
    b.line(5 * sign, -12, 6 * sign, -5, '#91edf0')
    bush(b, sign * 11, 6, 4)
    bush(b, sign * 6, 9, 3)
    b.rect(sign * 9, 3, 2, 2, '#fff35c')
    b.rect(sign * 6, 6, 2, 2, '#ff6437')
    b.rect(sign * 13, 1, 2, 2, '#e63751')
  }
}

function cooling(b: Brush, level: number) {
  const h = 28 + level * 4
  slab(b, 1)
  b.shade(13, 13, 4)
  b.oval(0, -2, 18, 9, ink)
  b.oval(0, -3, 17, 8, steel[1])
  b.oval(0, -4, 16, 7, navy)
  for (let x = -15; x < 16; x += 3) {
    const y = Math.floor(Math.sqrt(15 * 15 - x * x) / 2)
    b.rect(x, y - 11, 2, 8, steel[1])
    b.rect(x, y - 11, 1, 8, chalk)
  }
  // Stacked ellipses form the curved shell of the cooling tower.
  for (let j = 0; j < h - 7; j++) {
    const t = j / (h - 8)
    const w = Math.round(10 + 12 * (t - 0.7) ** 2)
    const y = -8 - j
    const stripe = j < 1 || (j >= h - 14 && j < h - 9)
    for (let x = -w; x <= w; x++) {
      const shade = stripe ? copper : ivory
      const color =
        x === -w || x === w
          ? ink
          : x < -w * 0.6
            ? shade[1]
            : x < 0
              ? shade[0]
              : x < w * 0.4
                ? shade[1]
                : x < w * 0.75
                  ? shade[2]
                  : stripe
                    ? '#ae351a'
                    : '#6e8190'
      const dy = Math.round(Math.sqrt(w * w - x * x) / 2)
      b.rect(x, y + dy, 1, 3, color)
    }
  }
  b.oval(0, -h + 1, 12, 6, ink)
  b.oval(0, -h, 11, 5, chalk)
  b.oval(0, -h, 9, 4, navy)
  b.oval(0, -h + 1, 8, 3, '#677f93')
}

function wind(b: Brush, level: number) {
  const h = 45 + level * 4
  b.oval(11, 0, 22, 2, shadow)
  b.oval(0, 0, 9, 5, '#3c5343')
  b.oval(0, -1, 8, 4, steel[1])
  b.oval(0, -2, 8, 4, chalk)
  for (let i = 2; i < h; i++) {
    const w = Math.round(4 - (2.5 * i) / h)
    const stripe = i < 6 || (i > 9 && i < 13)
    b.rect(-w, -i, w * 2 + 1, 1, ink)
    b.rect(1 - w, -i, w * 2 - 1, 1, stripe ? copper[2] : ivory[2])
    b.rect(1 - w, -i, w, 1, stripe ? copper[1] : white)
  }
  b.box(-1, -3, 3, 5, h - 4, 5, porcelain)
  b.edge(2, -2, h - 1, 2, 0, h - 1, copper[1])
}

function rotor(b: Brush, level: number, phase: number) {
  const h = 45 + level * 4
  for (let i = 0; i < 3; i++) {
    const angle = ((phase / 24 + i) * Math.PI * 2) / 3
    const c = Math.cos(angle),
      s = Math.sin(angle)
    for (let r = 1; r <= 24; r++) {
      const x = Math.round(c * r - 3),
        y = Math.round(s * r - h)
      const w = r >= 15 || r < 4 ? 1 : 2
      b.rect(x - w, y - w, 2 * w + 1, 2 * w + 1, ink)
    }
    for (let r = 1; r <= 24; r++) {
      const x = Math.round(c * r - 3),
        y = Math.round(s * r - h)
      const w = r >= 15 || r < 4 ? 0 : 1
      b.rect(x - w, y - w, 2 * w + 1, 2 * w + 1, r > 20 || r === 18 ? copper[1] : white)
      if (w) b.rect(x, y + 1, 2, 1, ivory[2])
    }
  }
  b.oval(-3, -h, 4, 4, ink)
  b.oval(-3, -h, 3, 3, amber)
  b.oval(-3, -h, 2, 2, copper[1])
  b.rect(-5, -h - 2, 2, 2, chalk)
}

function mist(b: Brush, top: number, phase: number) {
  for (let i = 0; i < 4; i++) {
    const t = (phase + i * 4) % 16
    const x = Math.round(Math.sin(t * 0.6) * 3 + t * 0.7)
    const r = 5 + Math.round(t / 4)
    const y = top - t * 2 - 3
    b.oval(x, y, r, r - 1, `rgba(246,254,246,${0.74 - t * 0.045})`)
    b.oval(x - 3, y - 2, r - 2, r - 3, `rgba(255,255,255,${0.62 - t * 0.037})`)
  }
}

function activity(b: Brush, level: number, phase: number) {
  const roof = 26 + 8 * (level - 1)
  b.beacon(-38, -roof - 15, phase === 0)
  // Alternating fan blade positions and data cabinet lights
  if (phase % 2) {
    for (const [x, y] of [
      [-4, -roof - 13],
      [10, -roof - 6],
    ]) {
      b.oval(x, y, 4, 2, '#536677')
      b.line(x - 4, y - 1, x + 4, y + 1, ink)
      b.line(x + 2, y - 2, x - 2, y + 2, ink)
      b.rect(x - 1, y, 2, 1, '#aec2c1')
    }
  }
  for (let i = -8; i < 8; i += 6) {
    const v = i + 1 + ((phase + i + 8) % 3)
    b.edge(13, v, 8, 13, v + 1, 8, amber)
  }
}

type Sprite = { canvas: HTMLCanvasElement; dx: number; dy: number }
const atlas = new Map<string, Sprite>()

function paint(kind: string, level: number, powered: boolean, mask: number, phase: number): Sprite {
  const canvas = document.createElement('canvas')
  const large = kind === 'grid' || kind === 'hall' || kind === 'substation' || kind === 'solar'
  const pole = kind === 'line'
  const dx = large ? 72 : pole ? 23 : 44
  const dy = pole ? 40 : large ? 76 : 85
  canvas.width = dx * 2
  canvas.height = dy + (large ? 34 : pole ? 12 : 18)
  const c = canvas.getContext('2d')!
  c.translate(dx, dy)
  const b = new Brush(c)
  switch (kind) {
    case 'hall':
      hall(b, level, powered)
      if (powered) activity(b, level, phase)
      break
    case 'grid':
      grid(b)
      b.beacon(-13, -67, phase === 0)
      break
    case 'substation':
      substation(b, level, powered)
      break
    case 'line':
      powerLine(b, mask, powered)
      break
    case 'solar':
      solar(b, level)
      break
    case 'wind':
      wind(b, level)
      rotor(b, level, phase)
      break
    case 'office':
      office(b, level, powered)
      break
    case 'cooling':
      cooling(b, level)
      if (powered) mist(b, -28 - level * 4, phase)
      break
    case 'battery':
      battery(b, level, powered)
      break
    case 'park':
      park(b)
      b.rect(-6, -12 + phase, 1, 2, white)
      b.rect(6, -13 + phase, 1, 2, white)
      b.rect(phase - 4, -1, 3, 1, white)
      break
  }
  return { canvas, dx, dy }
}

/**
 * Draw a facility centered on its footprint. Time is in milliseconds.
 * The low four mask bits indicate NE, SE, SW, NW line connections.
 * Set the matching high bit for a connection to a building instead of a pole.
 */
export function drawFacility(
  ctx: CanvasRenderingContext2D,
  kind: string,
  x: number,
  y: number,
  time: number,
  level: number,
  powered: boolean,
  mask: number,
): void {
  let phase = 0
  if (kind === 'wind') phase = Math.floor(time / 55) % 24
  if (kind === 'grid') phase = time % 1800 < 200 ? 0 : 1
  if (kind === 'park') phase = Math.floor(time / 140) % 5
  if (kind === 'cooling' && powered) phase = Math.floor(time / 90) % 16
  if (kind === 'hall' && powered) phase = Math.floor(time / 160) % 8
  const key = `${kind}:${level}:${+powered}:${kind === 'line' ? mask : 0}:${phase}`
  let sprite = atlas.get(key)
  if (!sprite) {
    sprite = paint(kind, level, powered, mask, phase)
    atlas.set(key, sprite)
  }
  const smoothing = ctx.imageSmoothingEnabled
  if (smoothing) ctx.imageSmoothingEnabled = false
  ctx.drawImage(sprite.canvas, Math.round(x) - sprite.dx, Math.round(y) - sprite.dy)
  if (smoothing) ctx.imageSmoothingEnabled = true
}
