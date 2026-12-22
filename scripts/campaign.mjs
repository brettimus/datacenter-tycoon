// Exercise the campaign through the same actions available to a player.
// Run "node scripts/campaign.mjs 100" to compare cautious and speculative bidding.
// The planner reads public offers, balances and choices, never the event deck or seed.
import { learn } from '../src/guide.ts'
import { pathToFileURL } from 'node:url'
import { events } from '../src/press.ts'
import {
  check,
  compute,
  enact,
  place,
  policies,
  resolve,
  scenarios,
  settle,
  sign,
  start,
  upgrade,
} from '../src/sim.ts'
import { makeWorld } from '../src/world.ts'

const policy = (id) => policies.findIndex((p) => p.id === id)
const score = (c) => (c.cash ?? 0) + (c.approval ?? 0) * 4500 + (c.grid ?? 0) * 4500 + (c.demand ?? 0) * 1000

export function runCampaign(scenario, seed, speculative = false, beforeClose) {
  const state = start(scenario, seed)
  const world = makeWorld(scenario)
  const target = scenarios[scenario].target / 1000
  if (!target) throw new Error('Free play has no deadline.')
  const reward = () => {
    const t = compute(state)
    check(state, t)
    learn(state, t)
  }
  const build = (kind, x, y) => () => place(state, compute(state), world, { kind, x, y, level: 1 })
  const improve = (x, y) => () =>
    upgrade(
      state,
      state.buildings.find((b) => b.x === x && b.y === y),
    )
  const chill = improve(25, 24)
  const hall = improve(23, 25)
  const sub = improve(23, 23)
  const solar = improve(25, 20)

  // Add cooling and transformers as the campus expands.
  const plan = [
    ...(scenario === 1 ? [chill] : []),
    hall,
    build('solar', 25, 20),
    ...(scenario === 1 ? [() => (enact(state, policy('liquid')) ? '' : 'pending')] : [chill]),
    hall,
    sub,
    solar,
    build('hall', 21, 23),
    chill,
    improve(21, 23),
    solar,
    improve(21, 23),
  ]
  if (target > 6) plan.push(sub, build('cooling', 25, 19), build('hall', 22, 21), improve(22, 21))
  if (target > 8)
    plan.push(
      improve(25, 19),
      improve(22, 21),
      build('substation', 22, 19),
      build('hall', 25, 22),
      improve(25, 19),
      improve(25, 22),
      improve(25, 22),
    )
  if (target > 12)
    plan.push(improve(22, 19), build('cooling', 24, 16), build('hall', 26, 17), improve(26, 17))
  let parks = 0

  while (!state.won && !state.lost && state.month < scenarios[scenario].months) {
    if (state.event >= 0) {
      const values = events[state.event].choices.map(score)
      resolve(state, values.indexOf(Math.max(...values)))
    }
    const stats = compute(state)
    if (stats.support < 66 || stats.noise > 0) {
      const park = build('park', 26 + Math.floor(parks / 5), 24 + (parks % 5))
      if (!park()) parks++
    }
    if (state.quota < target * 6.5 - 4 && state.cash >= 100000) enact(state, policy('quota'))
    while (plan.length && !plan[0]()) {
      plan.shift()
      reward()
    }
    // The speculative bidder takes the highest rates first and overbooks by up to 50%.
    const offers = speculative ? [...state.offers].sort((a, b) => b.rate - a.rate) : state.offers
    for (const offer of offers) {
      const t = compute(state)
      if (speculative ? t.committed + offer.qty <= 1.5 * t.gpus : offer.risk <= 4 && offer.qty <= t.free) {
        sign(state, offer.id)
        reward()
      }
    }
    beforeClose?.(state)
    settle(state)
    reward()
  }
  return state
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const count = Number(process.argv[2] ?? 100)
  if (!Number.isInteger(count) || count < 1) throw new Error('Supply a positive number of seeds.')
  console.table(
    scenarios.flatMap((sc, index) =>
      sc.target
        ? [false, true].map((speculative) => {
            const runs = Array.from({ length: count }, (_, seed) => runCampaign(index, seed, speculative))
            const wins = runs
              .filter((s) => s.won)
              .map((s) => s.month)
              .sort((a, b) => a - b)
            return {
              campaign: sc.name,
              bids: speculative ? 'speculative' : 'cautious',
              seeds: count,
              wins: wins.length,
              earliest: wins[0] ?? '-',
              median: wins[Math.floor(wins.length / 2)] ?? '-',
              latest: wins.at(-1) ?? '-',
              deadline: sc.months,
              meanFines: Math.round(runs.reduce((sum, s) => sum + s.fees, 0) / count),
              firstFailedSeed: wins.length === count ? 'none' : runs.findIndex((s) => !s.won),
            }
          })
        : [],
    ),
  )
}
