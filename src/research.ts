import type { State, Stats } from './sim.ts'

export const projects = [
  {
    id: 'fans',
    name: 'Variable-speed fans',
    fee: 38000,
    units: 250,
    months: 2,
    requires: '',
    effect: 'Run the fans at half speed on quiet days. Cooling towers use 50% less electricity.',
  },
  {
    id: 'loops',
    name: 'District heating',
    fee: 115000,
    units: 800,
    months: 4,
    requires: 'fans',
    effect:
      'Pipe waste heat to town. Every 1,000 active ground GPUs earn $1,200 a month. Recover one point of approval each month.',
  },
  {
    id: 'tracking',
    name: 'Sun-tracking mounts',
    fee: 62000,
    units: 400,
    months: 3,
    requires: '',
    effect: 'Add 2 MW per level to each solar farm in any weather.',
  },
  {
    id: 'island',
    name: 'Grid isolation',
    fee: 145000,
    units: 900,
    months: 5,
    requires: 'tracking',
    effect: 'The utility can interrupt only 2 MW during a grid cut. Each substation level handles 25 MW.',
  },
  {
    id: 'credit',
    name: 'Credit checks',
    fee: 45000,
    units: 300,
    months: 2,
    requires: '',
    effect:
      'Check which of the billionaires actually have a billion dollars. Halve the monthly risk on every contract.',
  },
  {
    id: 'broker',
    name: 'Capacity exchange',
    fee: 160000,
    units: 1500,
    months: 4,
    requires: 'credit',
    effect: 'Rent spare racks from other operators. Cut the penalty per missing GPU from $25 to $8.',
  },
  {
    id: 'batch',
    name: 'Night batch queue',
    fee: 220000,
    units: 2000,
    months: 6,
    requires: 'broker',
    effect: 'Run film renders after midnight. Each unbooked GPU earns another $12 a month.',
  },
]
export type Study = { index: number; months: number }
export const risk = (s: State, base: number) => base / (s.policies.includes('credit') ? 2 : 1)
export function blockResearch(s: State, i: number) {
  const p = projects[i]
  if (!p) return 'Unknown project'
  if (s.policies.includes(p.id)) return 'Complete'
  if (s.study) return 'Lab occupied'
  if (p.requires && !s.policies.includes(p.requires))
    return 'Requires ' + projects.find((r) => r.id === p.requires)!.name
  if (s.cash < p.fee) return 'Insufficient funds'
  return ''
}
export function study(s: State, i: number) {
  if (blockResearch(s, i)) return false
  s.study = { index: i, months: 0 }
  s.cash -= projects[i].fee
  return true
}
export function advanceResearch(s: State, t: Stats) {
  if (!s.study) return ''
  const project = projects[s.study.index]
  if (!t.research) return 'Research stalled. Free up ' + project.units + ' GPUs for ' + project.name + '.'
  if (++s.study.months < project.months) return ''
  s.policies.push(project.id)
  s.study = undefined
  return 'Research complete • ' + project.name + '. ' + project.effect
}
