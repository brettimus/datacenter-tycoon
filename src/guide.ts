import {
  canUpgrade,
  catalog,
  money,
  objectives,
  quote,
  record,
  scenarios,
  upgradeCost,
  type State,
  type Stats,
  parkBuffer,
  each,
  type Kind,
} from './sim.ts'
import { projects } from './research.ts'
import { N, type Tile } from './world.ts'

// These are optional milestones inside the long first delivery objective.
// Keep the charter rank stable for existing saves and for players who skip them.
function lessons(s: State, t: Stats) {
  return [
    { title: 'Beat the heat', detail: 'Cool 4,000 GPUs', value: t.cooling, max: 4000, reward: 12000 },
    { title: 'More headroom', detail: 'Distribute 40 MW', value: t.transformer, max: 40, reward: 15000 },
    {
      title: 'Open the lab',
      detail: 'Start a research project',
      value: Number(!!s.study || projects.some((p) => s.policies.includes(p.id))),
      max: 1,
      reward: 10000,
    },
    { title: 'Go up a floor', detail: 'Run 4,000 GPUs', value: t.gpus, max: 4000, reward: 25000 },
  ]
}
export function learn(s: State, t: Stats) {
  if (s.rank !== 3) return
  let reward = 0,
    title = ''
  const list = lessons(s, t)
  for (let i = s.actions.lesson || 0; i < list.length; i++) {
    const m = list[i]
    if (m.value < m.max) break
    s.actions.lesson = i + 1
    s.cash += m.reward
    record(s, m.title + ' • Received ' + money(m.reward))
    title = m.title
    reward += m.reward
  }
  if (reward) return { title, reward }
}

export function target(s: State, t: Stats, k: Kind) {
  return s.buildings
    .filter((b) => b.kind === k && t.online(b) && canUpgrade(b))
    .sort((a, b) => a.level - b.level)[0]
}
export function advice(s: State, t: Stats) {
  const stage = s.rank === 3 ? s.actions.lesson || 0 : -1
  const lesson = lessons(s, t)[stage]
  const goal = lesson || objectives(s, t)[s.rank]
  const next = (action: string, label: string, hint: string) => ({
    goal,
    action,
    label,
    hint,
    lesson: !!lesson,
  })
  const sc = scenarios[s.scenario]
  const funds = () =>
    s.rank >= 3 && t.net > 0
      ? next(
          'month',
          'Run to month end',
          'Save up for construction. Expected profit is ' + money(t.net) + '.',
        )
      : next('finance', 'Visit the bank', 'Wait for the next payment or take out a loan.')
  const build = (kind: Kind, hint: string) => {
    if (s.cash < catalog[kind][1]) return funds()
    return next('suggest:' + kind, 'Build ' + catalog[kind][0].toLowerCase(), hint)
  }
  const raise = (kind: Kind, hint: string) => {
    const b = target(s, t, kind)
    if (!b) return build(kind, 'Add a ' + catalog[kind][0].toLowerCase() + ' beside a live line.')
    if (s.cash < upgradeCost(b)) return funds()
    return next('inspect:' + kind, 'Upgrade ' + catalog[kind][0].toLowerCase(), hint)
  }
  const chill = () =>
    raise('cooling', 'Select a cooling tower to expand it. One tower serves the whole site.')
  const more = () => {
    const cooling = t.cooling < (t.racks + 1) * 1000
    const load =
      t.load +
      (s.policies.includes('efficient') ? 5 : 6) +
      (s.overdrive ? 2 : 0) +
      (cooling ? (s.policies.includes('fans') ? 0.5 : 1) : 0)
    if (load > t.transformer) return raise('substation', 'Raise the power limit before you add a floor.')
    if (load > t.available)
      return raise(
        'solar',
        'The next floor needs ' + (load - t.available) + ' more MW. Expand local power first.',
      )
    if (cooling) return chill()
    return raise('hall', 'Select a hall to add a floor. Level 3 unlocks special equipment.')
  }
  if (!goal) return next('awards', 'View records', 'See your county records and blue ribbons.')
  if (t.offline) return next('repair', 'Connect a site', 'A red marker means a site needs a power line.')
  if (t.load > t.transformer && t.available === t.transformer)
    return raise('substation', 'Your substations can only carry ' + t.transformer + ' MW.')
  if (t.load > t.available)
    return next('grid', 'Check the grid', 'Power is short. Add generation or ask the council for more.')
  if (t.cooling < t.racks * 1000 || (s.rank === 0 && t.cooling < 2000)) return chill()
  if (t.support < t.limit)
    return next('council', 'Visit council', 'Fund the fair or build parks to get your permit back.')
  if (s.rank === 0) return build('hall', 'Put a data hall on the + plot beside the substation.')
  if (s.rank === 1)
    return next('contracts', 'Find a client', 'Sign a small order. Look for low default risk.')
  if (s.rank === 2) return build('solar', 'Connect a solar farm to a line. High winds favor turbines.')
  if (stage === 0) return chill()
  if (stage === 1) return raise('substation', 'Select the yellow substation to raise its power limit.')
  if (stage === 2)
    return next('research', 'Visit the lab', 'Start a project. The lab runs on GPUs left after orders.')
  if (stage === 3 || t.committed > t.gpus - t.idle) return more()
  if (s.rank === 3 && s.offers.some((o) => o.qty <= t.free && o.risk <= 4))
    return next(
      'contracts',
      'Review offers',
      'You have room for another order. Check the price and the risk.',
    )
  if (t.noise > 0 || (sc.target && t.support < 60))
    return build('park', 'Put a park by a hall or turbine for triple the noise reduction.')
  if (t.gpus < sc.target) return more()
  if (s.rank === 3 && s.offers.length && !s.orders.length)
    return next('contracts', 'Review offers', 'Sign a contract to put your site to work.')
  const due = Math.min(...s.orders.map((o) => o.left))
  const message =
    due < Infinity ? 'Next order ends in ' + due + ' mo.' : 'New offers in ' + (3 - (s.month % 3)) + ' mo.'
  return next(
    'month',
    'Run to month end',
    s.rank === 3
      ? message + ' Three double rush jobs count as one order.'
      : 'The vote is in ' + (12 - (s.month % 12)) + ' mo. Keep December profitable.',
  )
}

// Find a legal powered plot near the original exchange, including when a
// returning player has already occupied the opening plot.
export function plot(s: State, t: Stats, world: Tile[], kind: Kind, compact = false) {
  const [x, y] = kind === 'solar' ? [compact ? 22 : 25, 20] : [21, 23]
  let fallback
  for (let r = 0; r <= 7; r++) {
    for (let dx = -r; dx <= r; dx++)
      for (let dy = -r; dy <= r; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue
        const b = { x: x + dx, y: y + dy, kind, level: 1 }
        if (quote(s, t, world, b).error) continue
        if (kind === 'park') {
          if (parkBuffer(t.taken, b.x, b.y) === 3) return b
          fallback ??= b
          continue
        }
        let live = false
        each(b, (i) => {
          if (
            [-1, 1, -N, N].some((d) => {
              const j = i + d,
                k = t.taken.get(j)?.kind
              return t.live[j] && (k === 'grid' || k === 'substation' || k === 'line')
            })
          )
            live = true
        })
        if (live) return b
      }
  }
  return fallback
}
