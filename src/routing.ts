import { catalog, each, quote, type Building, type State, type Stats } from './sim.ts'
import { N, type Tile } from './world.ts'

const pole = (i: number): Building => ({ kind: 'line', level: 1, x: i % N, y: Math.floor(i / N) })
const steps = [-N, 1, N, -1]

/** Price only the missing poles, in construction order from the live grid to the site. */
export function route(s: State, t: Stats, world: Tile[], b: Building) {
  const list: Building[] = []
  const size = catalog[b.kind][2]
  if (
    !Number.isInteger(b.x) ||
    !Number.isInteger(b.y) ||
    b.x < 0 ||
    b.y < 0 ||
    b.x + size > N ||
    b.y + size > N
  )
    return { list, cost: 0, error: 'Outside the building area' }
  if (b.kind === 'park' || b.kind === 'grid' || t.online(b)) return { list, cost: 0, error: '' }

  // Start at every tile of the footprint. A planned site never needs a pole under it.
  const prev = new Int32Array(N * N).fill(-2)
  const roots: number[] = []
  each(b, (i) => {
    prev[i] = -1
    roots.push(i)
  })

  // Dijkstra with FIFO buckets for equal prices. Each tile has the same entry cost
  // from every direction, so the first predecessor to reach it is already optimal.
  const pending = new Map<number, number[]>([[0, roots]])
  const budget = { ...s, cash: Infinity }
  while (pending.size) {
    const cost = Math.min(...pending.keys())
    // Reused lines and substations append to this same bucket at no extra cost.
    for (const i of pending.get(cost)!) {
      if (t.live[i]) {
        for (let j = i; prev[j] !== -1; j = prev[j]) {
          if (!t.taken.has(j)) list.push(pole(j))
        }
        return { list, cost, error: '' }
      }
      for (const step of steps) {
        const j = i + step
        if (prev[j] !== -2 || Math.abs((i % N) - (j % N)) > 1) continue
        prev[j] = i
        const occupied = t.taken.get(j)
        let total = cost
        if (occupied) {
          if (occupied.kind !== 'grid' && occupied.kind !== 'line' && occupied.kind !== 'substation') continue
        } else {
          const q = quote(budget, t, world, pole(j))
          if (q.error) continue
          total += q.cost
        }
        if (!pending.has(total)) pending.set(total, [])
        pending.get(total)!.push(j)
      }
    }
    pending.delete(cost)
  }
  return { list, cost: 0, error: 'No route to the grid.' }
}
