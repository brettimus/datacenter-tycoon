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
  if (s.month === 0 ? s.day < 12 : s.month % 3 !== 1 || s.day < 5) return false
  s.actions.phoned = s.month + 1
  const i = s.month === 0 ? 0 : 1 + Math.floor(s.month / 3)
  const client = (3 + 5 * i) % deals.length
  // Ask for some of the spot pool. A fully booked campus has to add a floor.
  const share = 0.62 + random(s.seed + 730) * 0.36
  const qty = i === 0 ? 500 : Math.max(500, Math.round((t.free * share) / 250) * 250)
  s.call = { client, qty }
  s.receipt = undefined
  return true
}

export function bid(c: Call, double: boolean): Rush {
  return { ...c, qty: c.qty * (double ? 2 : 1), double }
}

export function takeRush(s: State, double: boolean) {
  if (!s.call || s.rush) return false
  s.rush = bid(s.call, double)
  s.call = undefined
  return true
}

export const payment = (job: Rush, ok: boolean) =>
  job.qty * (ok ? (job.double ? 82 : 65) : job.double ? -28 : -20)

export function closeRush(s: State, paid: number) {
  s.call = undefined
  if (!s.rush) return ''
  const job = s.rush
  s.rush = undefined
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
