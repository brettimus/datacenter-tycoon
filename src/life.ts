/** Animated pixel details drawn at the same resolution as the scenery. */
type Context = CanvasRenderingContext2D
const ink = '#263643'
const white = '#fff6db'
const gold = '#ffcb36'
const orange = '#eb7832'
const shadow = 'rgba(25,60,53,.34)'

function pen(ctx: Context, x: number, y: number, right: boolean) {
  const cx = Math.round(x),
    cy = Math.round(y)
  return (color: string, dx: number, dy: number, w = 1, h = 1) => {
    ctx.fillStyle = color
    ctx.fillRect(cx + (right ? dx : 1 - dx - w), cy + dy, w, h)
  }
}

function pedestrian(
  ctx: Context,
  x: number,
  y: number,
  phase: number,
  right: boolean,
  seed: number,
  protest: boolean,
) {
  const dot = pen(ctx, x, y, right)
  const stride = Math.sin(phase)
  const step = Math.round(stride)
  const up = Math.abs(step)
  const worker = seed % 3 !== 0
  const skin = ['#ffce94', '#be774c', '#ec9c69'][Math.floor(seed / 3) % 3]
  const coat = protest ? '#dd4640' : worker ? '#fc8726' : '#446ba3'
  dot(shadow, -3, 0, 7)
  dot(ink, -1, -3, 3, 2)
  dot(ink, -1 - step, -1, 2)
  dot(ink, 1 + step, -1, 2)
  dot(ink, -2, -6 - up, 5, 4)
  dot(coat, -1, -6 - up, 4, 3)
  dot(worker ? gold : white, 0, -6 - up, 2, 1)
  dot(worker ? gold : '#c93739', 1, -5 - up, 1, 2)
  dot(ink, -2, -9 - up, 5, 3)
  dot(skin, -1, -9 - up, 4, 3)
  dot(ink, 1, -8 - up)
  dot(worker ? orange : ink, -2, -10 - up, 5, 2)
  if (worker) {
    dot(gold, -1, -11 - up, 3)
    dot(gold, -2, -10 - up, 6)
  } else {
    dot('#725246', -2, -10 - up, 4)
    dot(ink, -2, -8 - up, 2)
  }
  if (protest) {
    dot('#6d452d', 4, -12 - up, 1, 9)
    dot(skin, 3, -6 - up, 2)
    dot(ink, 0, -18 - up, 9, 7)
    dot(white, 1, -17 - up, 7, 5)
    for (let i = 0; i < 5; i++) {
      dot('#ca322b', 2 + i, -17 + i - up)
      dot('#ca322b', 6 - i, -17 + i - up)
    }
  } else {
    dot(coat, -2 + step, -6 - up, 2, 3)
    dot(skin, -2 + step, -4 - up, 2)
  }
}

/** Walking residents. Support below 40 brings pickets to the street. */
export function life(ctx: Context, x: number, y: number, time: number, support: number, seed: number): void {
  const prev = ctx.fillStyle
  const protest = support < 40
  const pair = seed % 5 === 0 && !protest
  const t = (time / (protest ? 320 : 155) + seed * 1.73) % 32
  const dx = (8 - Math.abs(16 - t)) * (pair ? 0.75 : 1)
  const dy = (seed % 2 ? 0.5 : -0.5) * dx
  const phase = (t * Math.PI) / 2
  if (pair) pedestrian(ctx, x + dx - 3, y + dy - 2, phase + 2, t < 16, seed + 1, false)
  pedestrian(ctx, x + dx + (pair ? 3 : 0), y + dy, phase, t < 16, seed, protest)
  ctx.fillStyle = prev
}

function bird(ctx: Context, x: number, y: number, t: number, duckling: boolean, mallard: boolean) {
  const dot = pen(ctx, x, y, Math.cos(t) > 0)
  const bob = Math.sin(t * 7) > 0.6 ? 1 : 0
  const r = duckling ? 2 : 3
  const head = duckling ? gold : mallard ? '#126553' : white
  dot('#377f94', -r, 0, 2 * r + 1)
  dot('#aaeff6', -r - 3 - bob, 0, 3)
  dot('#aaeff6', r + 1 + bob, 0, 2)
  dot('#91e4f0', -r + 1, 2 + bob, r)
  dot(duckling ? '#ed933a' : mallard ? '#965633' : '#b4c7bc', -r, -r, 2 * r + 1, r)
  dot(duckling ? gold : mallard ? '#bdad83' : white, -r - 1, -r, 2 * r, r - 1)
  dot(head, r - 2, -2 * r + bob, 3, 3)
  dot(ink, r, -2 * r + 1 + bob)
  dot(orange, r + 1, -2 * r + 2 + bob, 2)
}

/** A slow circuit with an occasional duckling following in the wake. */
export function ducks(ctx: Context, x: number, y: number, time: number, seed: number): void {
  const prev = ctx.fillStyle
  const t = time / 2300 + seed
  const draw = (phase: number, small: boolean) =>
    bird(ctx, x + 13 * Math.sin(phase), y + 7 * Math.cos(phase), phase, small, seed % 3 === 0)
  if (seed % 2) draw(t - 1.28, true)
  draw(t, false)
  ctx.fillStyle = prev
}

/** Cattle switch between grazing and looking up. */
export function cows(ctx: Context, x: number, y: number, time: number, seed: number): void {
  const prev = ctx.fillStyle
  const t = time / 1200 + seed
  const dot = pen(ctx, x + (seed % 9) - 4, y, seed % 2 === 0)
  const patch = seed % 3 === 0 ? '#91432f' : ink
  const muzzle = Math.sin(t) < 0.45 ? -2 : -6
  dot(shadow, -9, 0, 20, 2)
  for (const leg of [-6, -4, 2, 4]) {
    const h = leg === -6 || leg === 2 ? 0 : -1
    dot(ink, leg, h - 4, 2, 5)
    dot('#ded4b7', leg, h - 3, 2, 3)
  }
  dot(ink, -7, -9, 14, 7)
  dot('#c6bcaa', -6, -8, 12, 5)
  dot(white, -6, -9, 12, 5)
  dot(patch, -6, -9, 4, 4)
  dot(patch, -4, -7, 3, 3)
  dot(patch, 1, -9, 3, 3)
  dot(patch, -7, -8, 1, 6)
  dot(ink, Math.cos(t * 6) > 0 ? -8 : -7, -3, 1, 2)
  dot(white, 4, muzzle - 5, 6, 5)
  dot(patch, 3, muzzle - 5, 3, 2)
  dot(patch, 9, muzzle - 5, 2)
  dot(ink, 6, muzzle - 3)
  dot(ink, 9, muzzle - 3)
  dot('#e69188', 6, muzzle - 1, 5, 2)
  dot('#8e493e', 7, muzzle)
  dot('#8e493e', 9, muzzle)
  if (muzzle === -2) dot('#588632', 11, muzzle + (Math.sin(t * 8) > 0 ? 1 : 0), 2)
  ctx.fillStyle = prev
}
