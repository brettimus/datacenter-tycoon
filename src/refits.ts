import { money, record, type Building, type State } from './sim.ts'

type Refit = 'dense' | 'quiet' | 'efficient'

export const refits: { id: Refit; name: string; cost: number; detail: string }[] = [
  {
    id: 'dense',
    name: 'Rack Pack ’98',
    cost: 195000,
    detail: 'Fit 1,000 more GPUs. The extra racks need 6 MW and cooling for 1,000 GPUs. Noise rises by 1.',
  },
  {
    id: 'quiet',
    name: 'The Librarian',
    cost: 140000,
    detail: 'Enclose the fans. This hall loses all 3 noise points.',
  },
  {
    id: 'efficient',
    name: 'Watt Miser',
    cost: 155000,
    detail: 'Replace the power supplies. This hall draws 5 MW less.',
  },
]

export function refit(s: State, b: Building, id: string): string {
  if (!s.buildings.includes(b) || b.kind !== 'hall' || b.level !== 3) return 'Select a level 3 data hall'
  const kit = refits.find((option) => option.id === id)
  if (!kit) return 'Unknown refit'
  const hall = b as Building & { refit?: Refit }
  if (hall.refit === id) return 'Already installed'
  if (s.cash < kit.cost) return 'Insufficient funds'

  // Each hall has one kit. Replacing it costs the full price of the new kit.
  s.cash -= kit.cost
  hall.refit = kit.id
  record(s, 'Plot ' + b.x + ', ' + b.y + ' • Installed ' + kit.name + ' for ' + money(kit.cost) + '.')
  return ''
}
