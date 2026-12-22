import { projects } from './research.ts'
import { graveyardHall } from './civic.ts'
import type { State, Stats } from './sim.ts'

// A record counts only at a campaign month end. Free play keeps its own ledger.
export const ribbons = [
  ['Good neighbor', 'Finish a month with 90% approval and 5,000 GPUs online.'],
  ['The entire phone book', 'Keep four companies under contract at once.'],
  ['The meter stopped', 'Run 5,000 GPUs on local generation alone.'],
  ['Perfect attendance', 'Fill every GPU order for twelve consecutive months.'],
  ['County science fair', 'Put all seven research projects into service.'],
  ['The zoning board remembers', 'Reach 20,000 GPUs at one campus.'],
  ['Black ink', 'Close a month with $1 million in profit.'],
  ['Professional witness', 'Resolve fifteen different hearings in one game.'],
  ['Graveyard shift', 'Power a data hall that covers all four cemetery plots.'],
  ['Three flights up', 'Put all three server modules in orbit.'],
]
export type Records = { times: number[]; ribbons: boolean[] }
export function earn(records: Records, s: State, t: Stats) {
  if (s.scenario === 3 || s.lost) return []
  if (s.won) records.times[s.scenario] = Math.min(records.times[s.scenario] || Infinity, s.month)
  const hall = graveyardHall(s, t)
  const results = [
    t.support >= 90 && t.gpus >= 5000,
    s.orders.length >= 4,
    t.gpus >= 5000 && t.renewable >= t.load,
    (s.actions.streak || 0) >= 12,
    projects.every((p) => s.policies.includes(p.id)),
    t.gpus >= 20000,
    (s.history.at(-1)?.net || 0) >= 1e6,
    Object.keys(s.decisions || {}).length >= 15,
    !!hall && t.online(hall),
    s.actions.modules === 3,
  ]
  const newRibbons: string[] = []
  results.forEach((passed, i) => {
    if (!passed || records.ribbons[i]) return
    records.ribbons[i] = true
    newRibbons.push(ribbons[i][0])
  })
  return newRibbons
}
