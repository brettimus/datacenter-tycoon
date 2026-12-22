import { each, place, compute, clamp, money, record, type Building, type State, type Stats } from './sim.ts'
import { N, pos, makeWorld, lotIndex, lotTiles, type ParcelKind, type Tile } from './world.ts'
import { route } from './routing.ts'

export const flights = [
  {
    name: 'The First Floor',
    price: 195000,
    by: 'County assessor',
    quote: 'I cannot tax the 1,500 GPUs until I inspect them. I have asked about a ladder.',
  },
  {
    name: 'The Addition',
    price: 270000,
    by: 'Help wanted',
    quote: 'Night guard for two modules. Some travel.',
  },
  {
    name: 'The Penthouse',
    price: 350000,
    by: 'Fire chief',
    quote: 'The finished data center has a street number now. We would still like directions.',
  },
]
export const notices = {
  paved: '“Grandfather paid for that space in 1931. We will not be feeding the meter.”',
  memorial: '“Families park free on Sundays. Plot 14 has received a ticket.”',
  pad: '“The second grade has filed a petition. It is in crayon and it cites the deed.”',
  swings: '“The new swings face the launchpad. Recess now ends with a countdown.”',
}

// Use a two-square footprint for the router and camera. The two municipal lots
// stay on the county map even when the player sells all the ordinary buildings.
export function lot(s: State, kind: ParcelKind): Building {
  const i = lotIndex(s.actions, kind)
  return { kind: 'hall', level: 1, x: i % N, y: Math.floor(i / N) }
}

export function graveyardHall(s: State, t: Stats) {
  if (!s.actions.paved) return
  const i = lotIndex(s.actions, 'cemetery')
  const b = t.taken.get(i)
  if (b?.kind === 'hall' && pos(b.x, b.y) === i) return b
}

// Early campaigns could put utility lines on these plots. Move the municipal
// site once and keep that location through later construction, undo and saves.
export function preserveLots(s: State) {
  const taken = new Set<number>()
  for (const b of s.buildings) each(b, (i) => taken.add(i))
  for (const kind of ['cemetery', 'playground'] as const) {
    if (kind === 'cemetery' && s.actions.paved) continue
    const original = lotIndex(s.actions, kind)
    if (lotTiles(original).some((i) => taken.has(i))) {
      const world = makeWorld(s.scenario, s.actions)
      const other = lotIndex(s.actions, kind === 'cemetery' ? 'playground' : 'cemetery')
      for (const i of lotTiles(other)) taken.add(i)
      for (const tile of world) if (tile.size > 1) for (const i of lotTiles(pos(tile.x, tile.y))) taken.add(i)
      const distance = (i: number) =>
        Math.abs((i % N) - (original % N)) + Math.abs(Math.floor(i / N) - Math.floor(original / N))
      const free = world
        .map((_, i) => i)
        .filter(
          (i) =>
            i % N < N - 1 &&
            i < N * (N - 1) &&
            lotTiles(i).every(
              (j) => !taken.has(j) && !world[j].civic && ['meadow', 'trees', 'lot'].includes(world[j].ground),
            ),
        )
        .sort((a, b) => distance(a) - distance(b))[0]
      if (free !== undefined) s.actions[kind === 'cemetery' ? 'graveSite' : 'padSite'] = free
    }
  }
}

export function padLine(s: State, t: Stats, world: Tile[]) {
  return route(s, t, world, lot(s, 'playground'))
}
export const padPrice = (swings: boolean) => (swings ? 200000 : 140000)
export const pavingPrice = (memorial: boolean) => (memorial ? 88000 : 40000)

export function pave(s: State, memorial: boolean) {
  if (s.actions.paved) return 'The cemetery is already paved.'
  const cost = pavingPrice(memorial)
  if (s.cash < cost) return 'Insufficient funds'
  s.cash -= cost
  s.approval = clamp(s.approval - (memorial ? 4 : 14), 0, 100)
  s.actions.paved = memorial ? 2 : 1
  record(s, 'Paved Plot 14 for ' + money(cost) + '. ' + (memorial ? notices.memorial : notices.paved))
  return ''
}
export function buildPad(s: State, world: Tile[], swings: boolean, repair = false) {
  if (Boolean(s.actions.pad) !== repair)
    return repair ? 'Build the launchpad first.' : 'The launchpad is already built.'
  const t = compute(s)
  if (t.padLive) return 'Already connected'
  const line = padLine(s, t, world)
  const cost = (repair ? 0 : padPrice(swings)) + line.cost
  if (line.error) return line.error
  if (s.cash < cost) return 'Insufficient funds'
  for (const b of line.list) place(s, t, world, b)
  if (repair) {
    record(s, 'The launchpad is back on the grid. Repairs cost ' + money(cost) + '.')
    return ''
  }
  s.cash -= padPrice(swings)
  s.approval = clamp(s.approval - (swings ? 1 : 10), 0, 100)
  s.actions.pad = swings ? 2 : 1
  record(s, 'Built a launchpad for ' + money(cost) + '. ' + (swings ? notices.swings : notices.pad))
  return ''
}
export function launchBlock(s: State, t: Stats) {
  const count = s.actions.modules || 0
  if (!s.actions.pad) return 'Build a launchpad first'
  if (!flights[count]) return 'Station complete'
  if (!t.padLive) return 'Reconnect the launchpad'
  if (s.actions.nextFlight > s.month) return 'Next rocket in ' + (s.actions.nextFlight - s.month) + ' mo'
  if (t.load > t.available) return 'Short by ' + (t.load - t.available) + ' MW'
  if (s.cash < flights[count].price) return 'Insufficient funds'
  return ''
}
export function launch(s: State) {
  const why = launchBlock(s, compute(s))
  if (why) return why
  const n = s.actions.modules || 0
  const f = flights[n]
  s.cash -= f.price
  s.actions.modules = n + 1
  s.actions.nextFlight = s.month + 2
  record(s, f.name + ' in orbit • ' + money(f.price) + ' • ' + f.quote)
  return ''
}
