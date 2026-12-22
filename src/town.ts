import type { State, Stats } from './sim.ts'
import { line, point, type Ctx } from './terrain.ts'
import { pos } from './world.ts'

const ink = '#263643',
  cream = '#fff9dc',
  red = '#eb413d',
  gold = '#ffd053'
const shadow = '#29364b66'

function pen(c: Ctx, x: number, y: number) {
  function box(color: string, a: number, b: number, w = 1, h = 1) {
    c.fillStyle = color
    c.fillRect(Math.round(x + a), Math.round(y + b), w, h)
  }
  function stroke(color: string, a: number, b: number, u: number, v: number) {
    line(c, x + a, y + b, x + u, y + v, color)
  }
  return { box, stroke }
}
type Pen = ReturnType<typeof pen>

function kevin({ box, stroke }: Pen, time: number) {
  // Straw nest. The two loose twigs stick out under the eggs.
  box('#6e4538', -6, -3, 13, 4)
  box('#bc703b', -7, -3, 15, 2)
  stroke('#8a522f', -8, -4, 4, 0)
  stroke('#fac963', -4, -1, 8, -4)
  box(cream, 4, -5, 2, 3)
  box(ink, -4, -10, 8, 7)
  box('#ad6939', -3, -10, 6, 7)
  box('#f3ca86', -2, -7, 4, 4)
  box(gold, -2, -3, 1, 2)
  box(gold, 1, -3, 1, 2)
  const turn = Math.round(Math.sin(time / 1300))
  const blink = time % 3100 > 2930
  box('#563a31', turn - 5, -13, 10, 6)
  box('#95552c', turn - 4, -14, 8, 8)
  for (const a of [-4, 0]) {
    box(cream, a + turn, -12, 4, 4)
    box(ink, a + turn + 1, -11, 2, blink ? 1 : 2)
  }
  box(cream, turn - 2, -8, 4, 1)
  box('#e9842d', turn - 1, -9, 2, 2)
}

function smoker({ box, stroke }: Pen, time: number) {
  box(shadow, -8, -1, 20, 3)
  for (const a of [-5, 5]) box(ink, a, -5, 2, 6)
  box(ink, -8, -9, 17, 7)
  box(ink, -6, -10, 13, 9)
  box('#733332', -7, -8, 15, 5)
  box(red, -6, -9, 13, 3)
  box('#ff9862', -5, -9, 9)
  box(ink, -7, -6, 15)
  box(cream, -2, -6, 4)
  box(gold, -6, -4, 2)
  box(ink, 4, -14, 3, 6)
  box(ink, 3, -15, 5, 2)
  for (let i = 0; i < 5; i++) {
    const rise = (time / 130 + 4 * i) % 20
    const a = 5 + rise * 0.32 + Math.sin(rise * 0.49 + time / 340) * 1.6
    const tint = rise < 8 ? '#fbf8deee' : rise < 15 ? '#fff9e5ad' : '#fffee677'
    stroke(tint, a, -15 - rise, a + 3, -16 - rise)
    box(tint, a, -16 - rise, Math.floor(2 + rise / 5), 2)
  }
}

function gerald({ box, stroke }: Pen, time: number) {
  const hide = '#b96537',
    mane = '#513234'
  box(shadow, -9, 0, 20, 2)
  const flick = Math.sin(time / 240) > 0 ? 2 : 0
  for (let i = 0; i < 3; i++) stroke(mane, -7 + i, -10, -10 + i - flick, -4)
  for (const a of [-7, -4, 3, 6]) {
    box(mane, a, -8, 2, 9)
    box(hide, a, -7, 1, 5)
    box(cream, a, -2, 2, 2)
  }
  box(mane, -7, -12, 15, 7)
  box(hide, -7, -11, 15, 5)
  box('#e69a4d', -6, -12, 11, 2)
  box('#914535', -5, -8, 7, 3)
  const bob = Math.round(Math.sin(time / 980))
  for (let i = 0; i < 6; i++) {
    stroke(i < 2 ? mane : hide, i + 2, -10, i + 5, -18 + bob)
  }
  box(mane, 5, -21 + bob, 2, 5)
  box(mane, 9, -21 + bob, 2, 5)
  box(mane, 6, -18 + bob, 7, 5)
  box(hide, 6, -18 + bob, 7, 4)
  box(cream, 11, -18 + bob, 2, 4)
  box(ink, 9, -17 + bob, 2, 2)
  box('#e5b381', 10, -14 + bob, 5, 3)
  box(ink, 13, -13 + bob)
  stroke(red, 6, -14 + bob, 10, -12 + bob)
  box(gold, 7, -13 + bob, 2, 2)
}

function pickets({ box, stroke }: Pen, time: number) {
  for (let i = 0; i < 6; i++) {
    const a = i * 9 - 24,
      b = Math.round(a * 0.5)
    const up = Math.sin(time / 220 + i) > 0.1 ? 2 : 0
    const skin = i % 2 ? '#ffcd96' : '#bd713f'
    box(shadow, a - 3, b, 8)
    box(ink, a - 2, b - 4, 2, 5)
    box(ink, a + 1, b - 4, 2, 5)
    box([red, '#427399', '#ed8627'][i % 3], a - 2, b - 7, 5, 4)
    box(skin, a - 2, b - 11, 5, 4)
    box(ink, a - 2, b - 12, 5, 2)
    box(ink, a - 1, b - 9)
    box(skin, a + 3, b - 7 - up, 2, 4)
    if (i % 2) continue
    box('#704637', a + 4, b - 16 - up, 1, 10)
    box(ink, a - 2, b - 22 - up, 13, 9)
    box(cream, a - 1, b - 21 - up, 11, 7)
    stroke(red, a + 1, b - 20 - up, a + 7, b - 16 - up)
    stroke(red, a + 1, b - 16 - up, a + 7, b - 20 - up)
  }
}

function fair({ box, stroke }: Pen, time: number) {
  for (let i = 0; i < 8; i++) {
    const x = -34 + i * 9
    const y = -22 + Math.round(9 * Math.sin((i * Math.PI) / 8))
    const y2 = -22 + Math.round(9 * Math.sin(((i + 1) * Math.PI) / 8))
    stroke(ink, x, y, x + 9, y2)
    const color = [red, gold, '#268ab5', cream][i % 4]
    const wave = Math.round(Math.sin(time / 270 + i))
    for (let j = 0; j < 4; j++) box(color, x + 1 + j, (y + y2) / 2 + 1 + j, 7 - j * 2)
    box(color, x + 4 + wave, (y + y2) / 2 + 5)
  }
  box(shadow, -8, 24, 24, 2)
  for (const x of [-7, 11]) box(ink, x, 6, 2, 19)
  const vendor = Math.round(Math.sin(time / 1300) * 4)
  box('#376d94', vendor, 15, 6, 3)
  box('#ffc07e', vendor, 11, 6, 5)
  box(ink, vendor + 1, 13)
  box(ink, vendor + 4, 13)
  box(ink, -8, 18, 22, 6)
  box('#bd6330', -7, 19, 20, 4)
  box(cream, -8, 18, 22, 2)
  for (let i = 0; i < 3; i++) {
    const x = i * 6 - 6
    box('#a74731', x, 16, 5, 2)
    box(gold, x + 1, 15, 3)
    box(cream, x + 1, 16, 2)
  }
  for (let i = 0; i < 6; i++) {
    const x = i * 4 - 9
    box(ink, x, 4, 4, 7)
    box(i % 2 ? red : cream, x, 5, 4, 5)
    box(i % 2 ? '#ba3438' : '#e0cba3', x, 9, 4, 2)
  }
}

function chairs({ box, stroke }: Pen, time: number) {
  for (const d of [-8, 7]) {
    const y = d / 2
    box(shadow, d - 5, y, 13, 2)
    stroke(ink, d - 4, y, d + 5, y - 7)
    stroke(ink, d - 4, y - 6, d + 5, y + 1)
    for (let i = 0; i < 8; i++) {
      const color = i === 0 || i === 7 ? ink : i % 2 ? cream : d < 0 ? red : '#3989c5'
      stroke(color, d - 4 + i, y - 5, d + i, y - 4)
      stroke(color, d + i, y - 4, d + 2 + i, y - 12)
    }
  }
  stroke('#745138', -2, -1, -2, -18)
  for (let i = -9; i <= 9; i++) {
    const h = Math.round(Math.abs(i) * 0.45)
    box(i < 0 ? gold : '#fa8e33', i - 2, -21 + h, 1, 6 - h)
  }
  box(red, -3, -23, 3, 3)
  box(cream, -1, -5, 3, 5)
  box(red, -1, -4, 3, 2)
  box('#eddfb6', Math.sin(time / 200) > 0 ? 0 : 1, -7, 1, 3)
}

/** Persistent details use the same animation clock as the rest of the map. */
export function drawTown(c: Ctx, s: State, t: Stats, time: number): void {
  const before = c.fillStyle
  const d = s.decisions
  if (d?.Kevin !== undefined) {
    const sub = s.buildings.find((b) => b.kind === 'substation')
    if (sub) {
      const [x, y] = point(sub.x + 0.5, sub.y + 0.5)
      kevin(pen(c, x - 16, y - 20 - sub.level * 2), time)
    }
  }
  if (d?.['Exhaust Vent Brisket'] === 1) {
    const hall = s.buildings.find((b) => b.kind === 'hall')
    if (hall) {
      const [x, y] = point(hall.x + 0.5, hall.y + 0.5)
      smoker(pen(c, x - 20, y - 25 - 8 * (hall.level - 1)), time)
    }
  }
  const horse = d?.['Horse Trailer GPUs']
  if (horse === 0 || horse === 1) {
    const plot = [22, 25, 27, 28].find((x) => !t.taken.has(pos(x, 28)))
    gerald(pen(c, ...point(plot ?? 22, plot ? 28 : 28.55)), time)
  }
  const pond = d?.['Miller Pond Is 84 Degrees']
  if (s.scenario === 0 && (pond === 1 || pond === 2)) {
    const site = [
      [21, 20],
      [21, 19],
      [17, 22],
      [18, 28],
    ].find(([x, y]) => !t.taken.has(pos(x, y)))
    if (site) chairs(pen(c, ...point(site[0], site[1])), time)
  }
  if (t.support < 40) pickets(pen(c, ...point(24, 28.55)), time)
  if (t.support >= 80) {
    const [x, y] = point(32.5, 26.5)
    fair(pen(c, x - 12, y - 4), time)
  }
  c.fillStyle = before
}
