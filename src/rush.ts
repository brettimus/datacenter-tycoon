import type { State, Stats } from './sim.ts'
import { deals } from './deals.ts'
import { random } from './world.ts'

export type Call = { client: number; qty: number }
export type Rush = Call & { double: boolean }
export type Receipt = Rush & { paid: number; credit: boolean }

// Intro call, then once between each pair of county meetings. Never advance the
// economic random stream. A player can ignore the phone for the whole campaign.
export function ring(s: State, t: Stats) {
  if (s.rush || s.call || s.actions.phoned === s.month + 1 || s.event !== -1) return false
  if ((s.month && s.month % 3 !== 1) || s.day < 12) return false
  s.actions.phoned = s.month + 1
  const i = s.month === 0 ? 0 : 1 + Math.floor(s.month / 3)
  const client = (3 + 5 * i) % deals.length
  // Ask for some of the spot pool. A fully booked campus has to add a floor.
  const share = i === 0 ? 0.625 : 0.48 + random(s.seed + 730) * 0.24
  // Callers remember last month's output. Briefly cutting the live
  // feeder cannot make installed capacity disappear from the quote.
  const installed = t.offline
    ? s.buildings.reduce((n, b) => n + (b.kind === 'hall' ? b.level + Number(b.refit === 'dense') : 0), 0) *
        1000 +
      t.orbital
    : 0
  const base = Math.max(
    t.free,
    Math.max(installed, s.history.at(-1)?.gpus || 0) - t.committed - t.idle - t.research,
  )
  const qty = Math.max(500, Math.round((base * share) / 125) * 125)
  s.call = { client, qty }
  delete s.receipt
  return true
}

export function bid(c: Call, double: boolean): Rush {
  return { ...c, qty: c.qty * (double ? 2 : 1), double }
}

export function takeRush(s: State, double: boolean) {
  if (!s.call || s.rush) return false
  s.rush = bid(s.call, double)
  delete s.call
  return true
}

export const payment = (job: Rush, ok: boolean) =>
  job.qty * (ok ? (job.double ? 70 : 60) : job.double ? -28 : -20)

export function closeRush(s: State, paid: number) {
  delete s.call
  if (!s.rush) return ''
  const job = s.rush
  delete s.rush
  const key = paid > 0 ? 'rushWins' : 'rushLosses'
  s.actions[key] = (s.actions[key] || 0) + 1
  let credit = false
  if (job.double && paid > 0) {
    s.actions.rushBig = (s.actions.rushBig || 0) + 1
    if (s.actions.rushBig % 3 === 0) {
      credit = true
      s.completed++
    }
  }
  s.receipt = { ...job, paid, credit }
  const d = deals[job.client]
  return (
    d.title +
    ' • ' +
    (paid > 0 ? d.success : d.failure) +
    (credit ? ' The county counted three double jobs as one contract.' : '')
  )
}
