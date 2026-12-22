import { payment, closeRush, type Call, type Rush, type Receipt } from './rush.ts'
import { projects, advanceResearch, risk, type Study } from './research.ts'
import { N, pos, lotTiles, lotIndex, random, type Tile } from './world.ts'
import { connect } from './network.ts'
import { events, clients } from './press.ts'

export const catalog = {
  hall: [
    'Data hall',
    125000,
    2,
    6,
    3500,
    'Houses 1,000 GPUs. Connect one edge to a live line or substation.',
  ],
  line: ['Power line', 2000, 1, 0, 50, 'Drag to lay a run of poles. Lines can cross roads.'],
  substation: [
    'Substation',
    65000,
    2,
    0,
    900,
    'Adds 20 MW of distribution capacity. Connect to the regional grid.',
  ],
  cooling: ['Cooling', 32000, 1, 1, 950, 'Cools 2,000 GPUs across the campus. Connect to power.'],
  solar: ['Solar farm', 55000, 2, 0, 450, 'Supplies up to 6 MW in sunny months. Connect to the grid.'],
  wind: ['Wind farm', 79000, 1, 0, 750, 'Generates 3–9 MW depending on wind. Neighbors object to turbines.'],
  battery: ['Battery', 46000, 1, 0, 300, 'Buffers 4 MW during grid cuts and demand spikes.'],
  park: ['Park', 19000, 1, 0, 600, 'Adds 4 approval. Absorbs 3 noise beside a hall or turbine, 1 elsewhere.'],
  office: [
    'Office',
    72000,
    1,
    1,
    1800,
    'Raises spot prices by 10% per level, up to 50%. Staff can negotiate a smaller order each quarter.',
  ],
  grid: [
    'Regional grid',
    0,
    2,
    0,
    0,
    'The county utility supplies the campus. Expand its quota at the council.',
  ],
} as const
export type Kind = keyof typeof catalog
export const kinds = Object.keys(catalog) as Kind[]
export type Building = {
  kind: Kind
  x: number
  y: number
  level: number
  refit?: 'dense' | 'quiet' | 'efficient'
}
export type Order = {
  id: number
  client: number
  qty: number
  rate: number
  risk: number
  left: number
  good: number
}
export const scenarios = [
  {
    name: 'Pell Junction',
    blurb: 'A riverside town with a spare substation. Deliver five orders and keep your neighbors on side.',
    cash: 480000,
    grid: 24,
    approval: 68,
    target: 8000,
    months: 48,
    orders: 5,
  },
  {
    name: 'Dry Fork',
    blurb: 'The drought cut the grid allowance. Cooling towers run at half capacity.',
    cash: 365000,
    grid: 14,
    approval: 58,
    target: 8000,
    months: 36,
    orders: 6,
  },
  {
    name: 'Ironwood',
    blurb: 'A hostile council, high rates and a rush to deliver 14,000 GPUs in three years.',
    cash: 515000,
    grid: 20,
    approval: 45,
    target: 14000,
    months: 36,
    orders: 9,
  },
  {
    name: 'Free play',
    blurb: 'A generous grant, unlimited time and no bankruptcy. Experiment with the entire county.',
    cash: 10000000,
    grid: 160,
    approval: 90,
    target: 0,
    months: 0,
    orders: 3,
  },
]
export type State = {
  version: 1
  study?: Study
  call?: Call
  rush?: Rush
  receipt?: Receipt
  overdrive?: boolean
  scenario: number
  month: number
  day: number
  cash: number
  approval: number
  quota: number
  price: number
  debt: number
  buildings: Building[]
  cleared: number[]
  offers: Order[]
  orders: Order[]
  log: string[]
  history: { net: number; cash: number; gpus: number }[]
  event: number
  agenda: number[]
  bulletins?: string[]
  defaults?: { client: number; qty: number; loss: number }[]
  decisions?: Record<string, number>
  seed: number
  completed: number
  won: boolean
  lost: string
  extended: boolean
  actions: Record<string, number>
  policies: string[]
  weather: number
  market: number
  rank: number
  fees: number
  earned: number
}
export const money = (n: number) => (n < 0 ? '−' : '') + '$' + Math.abs(Math.round(n)).toLocaleString('en-US')
export const number = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 1 })
export function daysInMonth(month: number) {
  const year = 1998 + Math.floor(month / 12)
  const feb = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28
  return [31, feb, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month % 12]
}
export const date = (s: State, day = true) =>
  'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[s.month % 12] +
  (day ? ' ' + Math.min(daysInMonth(s.month), Math.floor(s.day)) + ',' : '') +
  ' ' +
  (1998 + Math.floor(s.month / 12))
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const record = (s: State, msg: string) => {
  s.log.unshift(date(s) + ' • ' + msg)
  s.log.length = Math.min(60, s.log.length)
}
export const within = (b: Building, x: number, y: number) =>
  x >= b.x && x < b.x + catalog[b.kind][2] && y >= b.y && y < b.y + catalog[b.kind][2]
export function each(b: Building, f: (i: number) => void) {
  const n = catalog[b.kind][2]
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) f(pos(b.x + i, b.y + j))
}
function rnd(s: State) {
  return random(++s.seed)
}
export function start(scenario = 0, seed = Date.now() % 1000000): State {
  const preset = scenarios[scenario]
  const s: State = {
    version: 1,
    scenario,
    month: 0,
    day: 1,
    cash: preset.cash,
    approval: preset.approval,
    quota: preset.grid,
    price: 100,
    debt: 0,
    buildings: [],
    cleared: [],
    offers: [],
    orders: [],
    log: [],
    history: [],
    event: -1,
    agenda: [],
    seed,
    completed: 0,
    won: false,
    lost: '',
    extended: false,
    actions: {},
    policies: [],
    weather: 0,
    market: 31,
    rank: 0,
    fees: 0,
    earned: 0,
  }
  function add(kind: Kind, x: number, y: number) {
    s.buildings.push({ kind, x, y, level: 1 })
  }
  add('grid', 24, 17)
  for (let y = 19; y <= 22; y++) add('line', 24, y)
  add('substation', 23, 23)
  add('hall', 23, 25)
  add('cooling', 25, 24)
  record(s, 'The county sold you its old telephone exchange. One hall is online.')
  refresh(s)
  return s
}
const masks = [-N, 1, N, -1]
export function parkBuffer(taken: Map<number, Building>, x: number, y: number) {
  return masks.some((d) => {
    const i = pos(x, y) + d
    const k = taken.get(i)?.kind
    return Math.abs((i % N) - x) <= 1 && (k === 'wind' || k === 'hall')
  })
    ? 3
    : 1
}
export function compute(s: State) {
  const cells = new Uint8Array(N * N)
  const taken = new Map<number, Building>()
  const count = (k: Kind) => s.buildings.filter((b) => b.kind === k).length
  for (const b of s.buildings)
    each(b, (i) => {
      taken.set(i, b)
      cells[i] =
        b.kind === 'grid' ? 2 : b.kind === 'substation' || b.kind === 'line' ? 1 : b.kind === 'park' ? 0 : 3
    })
  const pad = s.actions.pad ? lotTiles(lotIndex(s.actions, 'playground')) : []
  for (const i of pad) cells[i] = 3
  const live = connect(cells, N)
  const padLive = pad.some((i) => live[i])
  const modules = s.actions.modules || 0
  const orbital = modules * 1500
  const parking = s.actions.paved
    ? lotTiles(lotIndex(s.actions, 'cemetery')).filter((i) => !taken.has(i)).length * 1000
    : 0
  const spaceCost = (pad.length ? 1500 : 0) + modules * 12000
  const online = (b: Building) =>
    b.kind === 'park' ||
    !!live[pos(b.x, b.y)] ||
    (catalog[b.kind][2] === 2 && [1, N, N + 1].some((v) => !!live[pos(b.x, b.y) + v]))
  const mask = (b: Building) =>
    masks.reduce((m, offset, k) => {
      const a = pos(b.x, b.y),
        i = a + offset
      return !cells[i] || Math.abs((i % N) - b.x) > 1
        ? m
        : m + ((taken.get(i)?.kind === 'line' ? 1 : 17) << k)
    }, 0)
  const units = (kind: Kind) =>
    s.buildings.reduce((n, b) => n + (b.kind === kind && online(b) ? b.level : 0), 0)
  const policy = (k: string) => s.policies.includes(k)
  const halls = units('hall'),
    solar = units('solar'),
    wind = units('wind'),
    batteries = units('battery')
  const renewable =
    solar * ((policy('tracking') ? 2 : 0) + (s.weather === 1 ? 6 : s.weather === 2 ? 2 : 4)) +
    wind * (s.weather === 2 ? 9 : s.weather === 1 ? 3 : 6)
  const supply = Math.max(0, s.quota - (s.weather === 3 ? (policy('island') ? 2 : 10) : 0))
  const transformer = (policy('island') ? 25 : 20) * units('substation')
  const available = Math.min(transformer, supply + renewable + batteries * 4)
  const custom = (id: Building['refit']) =>
    s.buildings.filter((b) => b.kind === 'hall' && b.refit === id && online(b)).length
  const dense = custom('dense')
  const racks = halls + dense
  const boost = s.overdrive ? racks : 0
  const load =
    (padLive ? 2 : 0) +
    6 * dense -
    5 * custom('efficient') +
    boost * 2 +
    s.buildings.reduce((n, b) => n + (online(b) ? catalog[b.kind][3] * b.level : 0), 0) -
    (policy('efficient') ? halls : 0) -
    (policy('fans') ? units('cooling') * 0.5 : 0)
  const cooling =
    units('cooling') * (s.scenario === 1 ? 1000 : 2000) + (policy('liquid') ? units('cooling') * 1000 : 0)
  // Half-MW units and integral GPUs keep the numerator exact up to the final division.
  const cap = Math.min(1000 * racks, cooling) * (s.overdrive ? 1.25 : 1)
  const groundGPUs = Math.floor((load > available ? (cap * available) / load : cap) / 10) * 10
  const gpus = groundGPUs + orbital
  const idle = Math.min(gpus, s.defaults?.reduce((sum, d) => sum + d.qty, 0) || 0)
  const price =
    (policy('batch') ? 12 : 0) +
    Math.round(((s.market * s.price) / 100) * (1 + Math.min(0.5, 0.1 * units('office'))))
  const utility = Math.max(0, Math.min(supply, Math.min(load, available) - renewable))
  const power = Math.round(utility * (s.scenario === 2 ? 1410 : 1050))
  const upkeep = s.buildings.reduce((n, b) => n + catalog[b.kind][4] * b.level, 0) + 2500
  const interest = Math.round(s.debt * 0.012)
  const fine = policy('broker') ? 8 : 25
  const heating = policy('loops') ? Math.floor(groundGPUs * 1.2) : 0
  let free = gpus - idle,
    sales = 0,
    fines = 0
  const delivery = s.orders.map((o) => {
    const served = Math.min(o.qty, free)
    free -= served
    sales += served * o.rate
    fines += (o.qty - served) * fine
    return served
  })
  const required = s.study ? projects[s.study.index].units : 0
  const research = free >= required ? required : 0
  free -= research
  // One-off work gets only unbooked GPUs. A partial batch consumes its
  // reserved cycles but pays nothing and incurs the full cancellation fee.
  const rushUnits = Math.min(free, s.rush?.qty || 0)
  free -= rushUnits
  const rushCash = s.rush ? payment(s.rush, rushUnits === s.rush.qty) : 0
  const overtime = boost * 6000
  const spot = free * price,
    net =
      spot + sales + heating + parking - spaceCost + rushCash - overtime - fines - power - upkeep - interest
  const committed = s.orders.reduce((n, o) => n + o.qty, 0)
  const offline = s.buildings.filter((b) => !online(b)).length
  const limit = policy('permit') ? 15 : 30
  const support = clamp(s.approval + units('park') * 4, 0, 100)
  const buffer = s.buildings.reduce((n, b) => n + (b.kind === 'park' ? parkBuffer(taken, b.x, b.y) : 0), 0)
  const noise = Math.max(0, racks - 3 * custom('quiet') + wind - buffer - (policy('quiet') ? 6 : 2))
  return {
    groundGPUs,
    orbital,
    padLive,
    parking,
    spaceCost,
    rushUnits,
    rushCash,
    overtime,
    racks,
    idle,
    research,
    heating,
    fine,
    taken,
    live,
    online,
    mask,
    count,
    units,
    halls,
    cooling,
    renewable,
    transformer,
    available,
    load,
    gpus,
    price,
    utility,
    power,
    upkeep,
    interest,
    free,
    sales,
    fines,
    delivery,
    spot,
    net,
    committed,
    offline,
    support,
    buffer,
    noise,
    supply,
    limit,
  }
}
export type Stats = ReturnType<typeof compute>
export function quote(s: State, t: Stats, world: Tile[], b: Building) {
  const { kind, x, y } = b
  let cost: number = catalog[kind][1],
    error = ''
  const n = catalog[kind][2]
  if (x < 0 || y < 0 || x + n > N || y + n > N || kind === 'grid')
    return { error: 'Outside the building area', cost }
  each(b, (i) => {
    const g = world[i].ground
    if (t.taken.has(i)) error = 'Space occupied'
    else if (world[i].civic === 'cemetery' && s.actions.paved) return
    else if (world[i].civic === 'cemetery') error = 'Cemetery • Open Projects to pave this lot.'
    else if (world[i].civic === 'playground')
      error = s.actions.pad ? 'Launchpad' : 'Playground • Open Projects for the launchpad.'
    else if (g === 'trees' && !s.cleared.includes(i)) cost += 1500
    else if (g !== 'meadow' && g !== 'trees' && !(kind === 'line' && g === 'road'))
      error =
        g === 'river' || g === 'bridge'
          ? 'Protected waterway'
          : g === 'field'
            ? 'Protected farmland'
            : g === 'lot'
              ? 'Town property'
              : 'Road right of way'
  })
  if (!error && kind === 'hall' && t.support < t.limit)
    error = 'Permit denied. Raise approval to ' + t.limit + '%.'
  if (!error && cost > s.cash) error = 'Insufficient funds'
  return { cost, error }
}
export function place(s: State, t: Stats, world: Tile[], b: Building) {
  const q = quote(s, t, world, b)
  if (q.error) return q.error
  each(b, (i) => {
    if (world[i].ground === 'trees' && !s.cleared.includes(i)) s.cleared.push(i)
  })
  s.cash -= q.cost
  s.buildings.push(b)
  if (b.kind === 'hall' || b.kind === 'wind') s.approval = Math.max(0, s.approval - 3)
  return ''
}
export const upgradeCost = (b: Building) => Math.round(catalog[b.kind][1] * (0.59 + 0.14 * b.level))
export const canUpgrade = (b: Building) => b.level < 3 && !['line', 'grid', 'park'].includes(b.kind)
export function upgrade(s: State, b: Building) {
  if (!s.buildings.includes(b) || !canUpgrade(b)) return 'No upgrades available'
  if (b.kind === 'hall' && compute(s).support < compute(s).limit) return 'Council permit denied'
  const cost = upgradeCost(b)
  if (s.cash < cost) return 'Insufficient funds'
  s.cash -= cost
  if (b.kind === 'hall' || b.kind === 'wind') s.approval = Math.max(0, s.approval - 2)
  b.level++
  return ''
}
export const refund = (b: Building) => Math.round(catalog[b.kind][1] * b.level * 0.4)
export function remove(s: State, b: Building) {
  if (b.kind === 'grid' || !s.buildings.includes(b)) return 'Regional grid is protected'
  s.cash += refund(b)
  s.buildings.splice(s.buildings.indexOf(b), 1)
  return ''
}

export const policies = [
  {
    id: 'quota',
    title: 'Buy a larger grid allocation',
    body: '+12 MW from the utility. Costs 4 approval points.',
    cost: 85000,
    need: 40,
    wait: 3,
  },
  {
    id: 'fair',
    title: 'Underwrite the county fair',
    body: '+9 approval. Your logo goes on the prize pig.',
    cost: 32000,
    need: 0,
    wait: 3,
  },
  {
    id: 'quiet',
    title: 'Fit acoustic walls',
    body: 'Run four more hall levels or turbines before neighbors complain.',
    cost: 95000,
    need: 30,
    wait: 0,
  },
  {
    id: 'permit',
    title: 'Federal infrastructure status',
    body: 'Apply for permits with 15% local approval instead of 30%.',
    cost: 140000,
    need: 35,
    wait: 0,
  },
  {
    id: 'efficient',
    title: 'Federal chip exchange',
    body: 'Trade in first-generation boards. Save 1 MW per hall level.',
    cost: 155000,
    need: 50,
    wait: 0,
  },
  {
    id: 'liquid',
    title: 'Water reclamation grant',
    body: 'Cool 1,000 extra GPUs per cooling level.',
    cost: 100000,
    need: 55,
    wait: 0,
  },
  {
    id: 'bond',
    title: 'Issue a municipal bond',
    body: 'Receive $120,000. Pledge 6 points of approval. No interest.',
    cost: -120000,
    need: 65,
    wait: 12,
  },
]
export function policyBlock(s: State, i: number) {
  const p = policies[i]
  if (s.policies.includes(p.id)) return 'Enacted'
  if (s.actions[p.id] > s.month) return 'Wait ' + (s.actions[p.id] - s.month) + ' mo'
  if (compute(s).support < p.need) return 'Needs ' + p.need + '% approval'
  if (p.cost > 0 && s.cash < p.cost) return 'Insufficient funds'
  return ''
}
export function enact(s: State, i: number) {
  const p = policies[i]
  if (policyBlock(s, i)) return false
  s.cash -= p.cost
  if (p.wait) s.actions[p.id] = s.month + p.wait
  else s.policies.push(p.id)
  if (p.id === 'quota') {
    s.quota += 12
    s.approval = Math.max(0, s.approval - 4)
  }
  if (p.id === 'fair') s.approval = Math.min(100, s.approval + 9)
  if (p.id === 'bond') s.approval = Math.max(0, s.approval - 6)
  record(s, 'Passed • ' + p.title)
  return true
}
function refresh(s: State) {
  const t = compute(s)
  const list = clients.map((_, i) => i).filter((i) => !s.orders.some((o) => o.client === i))
  s.offers = []
  for (let i = 0; i < 3 && list.length; i++) {
    const client = list.splice(Math.floor(rnd(s) * list.length), 1)[0]
    const qty = Math.max(500, Math.round((t.gpus * [0.45, 0.95, 1.5][i]) / 500) * 500)
    const risk = [1, 4, 10][i]
    s.offers.push({
      id: s.month * 3 + i,
      client,
      qty,
      rate: [39, 45, 56][i] + Math.floor(rnd(s) * 5),
      risk,
      left: [4, 6, 9][i],
      good: 0,
    })
  }
}
// Each quarter the sales desk can trade a lower rate for a four-month booking.
// A smaller order retains the same client and default risk.
export function counter(s: State, t: Stats, o: Order): Order | undefined {
  if (!t.units('office') || s.actions.counter === 1 + Math.floor(s.month / 3) || o.qty < 500) return
  const qty = Math.floor(Math.min(t.free, o.qty / 2) / 250) * 250
  if (!qty) return
  return { ...o, qty, rate: o.rate - 10, left: 4 }
}
export function sign(s: State, id: number, negotiate = false) {
  const offer = s.offers.find((v) => v.id === id)
  if (!offer) return false
  const o = negotiate ? counter(s, compute(s), offer) : offer
  if (!o) return false
  if (negotiate) s.actions.counter = 1 + Math.floor(s.month / 3)
  s.orders.push(o)
  s.actions.signed = 1
  s.offers = s.offers.filter((v) => v.id !== id)
  record(s, clients[o.client].company + ' booked ' + number(o.qty) + ' GPUs for ' + o.left + ' months.')
  return true
}
export function resolve(s: State, i: number) {
  const e = events[s.event],
    c = e?.choices[i]
  if (!c) return ''
  if (e.title === 'Plot 14' && i === 3) s.actions.paved = 1
  s.cash += c.cash || 0
  s.approval = clamp(s.approval + (c.approval || 0), 0, 100)
  s.quota = Math.max(4, s.quota + (c.grid || 0))
  s.price = clamp(s.price + (c.demand || 0), 70, 130)
  s.event = -1
  s.decisions ??= {}
  s.decisions[e.title] = i
  if (!i) {
    if (e.title === "The Mayor's Nephew") s.actions.cable = s.month + 5
    if (e.title === 'Rack 12 Wants a Weekend') s.actions.weekend = s.month + 2
    if (e.title === 'Boone Time') s.actions.radio = s.month + 8
  }
  const result = localize(s, c.result)
  record(s, localize(s, e.title) + ' • ' + result)
  return result
}
export function localize(s: State, text: string) {
  return text.replaceAll('{town}', s.scenario === 3 ? 'Lake County' : scenarios[s.scenario].name)
}
export const weather = ['Clear', 'Sun belt', 'High winds', 'Grid cuts']
function drawEvent(s: State) {
  const allowed = (i: number) =>
    (!events[i].counties || events[i].counties!.includes(s.scenario)) &&
    (events[i].title !== 'Plot 14' || !s.actions.paved) &&
    (events[i].title !== 'The Ladder Truck' || s.buildings.some((b) => b.kind === 'hall' && b.level >= 3))
  const seasonal = (i: number) => !events[i].months || events[i].months!.includes(s.month % 12)
  const scope = ['Local', 'Business', 'Federal'][s.month / 3 - 1]
  const all = events.map((_, i) => i).filter(allowed)
  // Keep out-of-season cards in the deck for the next eligible quarter.
  s.agenda = s.agenda.filter(allowed)
  if (!s.agenda.some(seasonal)) {
    s.agenda = [...new Set([...s.agenda, ...all])]
  }
  let pool = s.agenda.filter((i) => seasonal(i) && (!scope || events[i].scope === scope))
  if (!pool.length) pool = s.agenda.filter(seasonal)
  const local = pool.filter((i) => events[i].counties?.length === 1)
  if (local.length && (s.month === 3 || rnd(s) < 0.25)) pool = local
  s.event = pool[Math.floor(rnd(s) * pool.length)]
  s.agenda.splice(s.agenda.indexOf(s.event), 1)
}
function followUp(s: State, notices: string[]) {
  if (s.actions.nextFlight === s.month && s.actions.modules < 3)
    notices.push('The next rocket is assembled. Check Projects for flight clearance.')
  if (s.actions.cable === s.month) {
    s.quota = Math.max(4, s.quota - 2)
    notices.push('Trent borrowed two phases for his workshop. You lost 2 MW. He left the van.')
  }
  if (s.actions.weekend === s.month) {
    s.approval = clamp(s.approval + 4, 0, 100)
    notices.push('Rack 13 got Sunday. The union sent you a fruit basket. Approval rose four points.')
  }
  if (s.actions.radio === s.month) {
    s.cash += 22000
    notices.push('Boone sold a mattress ad. Your share of the first eight months came to $22,000.')
  }
}
export function settle(s: State) {
  const t = compute(s)
  const closed = date(s, false)
  s.defaults = []
  s.actions.streak = s.orders.length && !t.fines ? (s.actions.streak || 0) + 1 : 0
  s.month++
  s.day = 1
  s.cash += t.net
  s.earned += t.parking + t.sales + t.spot + t.heating + Math.max(0, t.rushCash)
  s.fees += t.fines + Math.max(0, -t.rushCash)
  s.history.push({ net: t.net, cash: s.cash, gpus: t.gpus })
  if (s.history.length > 120) s.history.shift()
  s.approval = clamp(
    s.approval +
      (t.heating ? 1 : 0) -
      Math.min(4, Math.ceil(t.noise / 3)) -
      (t.fines ? 2 : 0) -
      (t.overtime ? 4 : 0) +
      (t.noise === 0 && t.support < 65 ? 1 : 0),
    0,
    100,
  )
  const notices: string[] = []
  s.overdrive = false
  const result = closeRush(s, t.rushCash)
  if (result) notices.push(result)
  followUp(s, notices)
  const lab = advanceResearch(s, t)
  if (lab) {
    notices.push(lab)
    if (!s.study) s.actions.labDone = 1
  }
  s.orders = s.orders.filter((o, i) => {
    o.left--
    if (t.delivery[i] === o.qty) o.good++
    if (o.left === 0) {
      if (t.delivery[i] === o.qty && o.good >= 4) {
        s.completed++
        notices.push(clients[o.client].company + ' paid the last invoice. Contract complete.')
      } else notices.push(clients[o.client].company + ' closed a short order. No completion credit.')
      return false
    }
    if (rnd(s) < risk(s, o.risk) / 100) {
      const loss = t.delivery[i] * o.rate
      s.cash -= loss
      s.earned -= loss
      s.history.at(-1)!.net -= loss
      s.history.at(-1)!.cash = s.cash
      s.defaults!.push({ client: o.client, qty: t.delivery[i], loss })
      record(
        s,
        clients[o.client].company +
          ' • ' +
          money(loss) +
          ' unpaid. ' +
          number(t.delivery[i]) +
          ' GPUs idle for one month.',
      )
      notices.push(clients[o.client].twist)
      return false
    }
    return true
  })
  record(
    s,
    closed + ' closed at ' + money(s.history.at(-1)!.net) + ' net. ' + number(t.gpus) + ' GPUs online.',
  )
  s.weather = [0, 0, 0, 1, 1, 2, 2, 3][Math.floor(rnd(s) * 8)]
  s.market = Math.round(24 + rnd(s) * 14)
  if (s.weather === 3)
    notices.push('Grid cuts • ' + (s.policies.includes('island') ? 2 : 10) + ' MW unavailable this month.')
  if (s.month % 3 === 0) refresh(s)
  if (s.month % 12 === 0) {
    const win = compute(s).support >= 55
    s.quota = Math.max(4, s.quota + (win ? 4 : -4))
    notices.push(
      win
        ? 'County vote passed. The utility granted 4 MW.'
        : 'The county voted to reclaim 4 MW. You needed 55% approval.',
    )
  }
  s.bulletins = notices.filter((m) => !clients.some((c) => c.twist === m))
  notices.forEach((msg) => record(s, msg))
  const sc = scenarios[s.scenario]
  const now = compute(s)
  // A new weather roll cannot change the hardware delivered to the December vote.
  if (
    !s.won &&
    !s.lost &&
    sc.target &&
    s.month % 12 === 0 &&
    t.gpus >= sc.target &&
    s.completed >= sc.orders &&
    now.support >= 60 &&
    s.history.at(-1)!.net > 0
  ) {
    s.won = true
    record(s, 'County charter secured. ' + sc.name + ' voted to keep the campus.')
  }
  if (!s.extended && sc.target && !s.won) {
    if (s.cash < -100000) s.lost = 'The bank called in its loans. Cash fell below −$100,000.'
    else if (s.month >= sc.months) s.lost = 'The county charter expired before the campus met its targets.'
  }
  if (s.month % 3 === 0 && (!s.lost || s.extended)) drawEvent(s)
  return notices
}
export function objectives(s: State, t: Stats) {
  const sc = scenarios[s.scenario]
  return [
    { title: 'Double capacity', detail: 'Bring 2,000 GPUs online', value: t.gpus, max: 2000, reward: 25000 },
    {
      title: 'Land a contract',
      detail: 'Sign your first GPU order',
      value: s.actions.signed || s.orders.length + s.completed,
      max: 1,
      reward: 15000,
    },
    {
      title: 'Make your own power',
      detail: 'Supply 4 MW from renewables',
      value: t.renewable,
      max: 4,
      reward: 20000,
    },
    {
      title: 'Deliver the goods',
      detail: 'Complete ' + sc.orders + ' contracts',
      value: s.completed,
      max: sc.orders,
      reward: 45000,
    },
    {
      title: 'Earn the charter',
      detail: 'Meet the county targets',
      value: s.won ? 1 : 0,
      max: 1,
      reward: 100000,
    },
  ].slice(0, sc.target ? 5 : 4)
}
export function check(s: State, t: Stats) {
  let goal
  const list = objectives(s, t)
  while (s.rank < list.length && list[s.rank].value >= list[s.rank].max) {
    goal = list[s.rank++]
    s.cash += goal.reward
    record(s, goal.title + ' • Received ' + money(goal.reward))
  }
  return goal
}
