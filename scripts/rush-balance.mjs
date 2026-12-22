// node scripts/rush-balance.mjs [seed count] [first seed]
// Keep the campaign builder and contract policy constant across bidding strategies.
import assert from 'node:assert/strict'
import { runCampaign } from './campaign.mjs'
import { catalog, compute, place, remove, scenarios, settle } from '../src/sim.ts'
import { makeWorld } from '../src/world.ts'
import { bid, ring, takeRush } from '../src/rush.ts'

const count = Number(process.argv[2] ?? 64)
const first = Number(process.argv[3] ?? 0)
assert.ok(Number.isSafeInteger(count) && count > 0, 'Use a positive seed count.')
assert.ok(Number.isSafeInteger(first) && first >= 0, 'Use a nonnegative first seed.')

const worlds = scenarios.map((_, i) => makeWorld(i))

function choose(strategy, s, t) {
  const single = bid(s.call, false)
  const double = bid(s.call, true)
  const safe = t.free >= single.qty ? single : null
  if (strategy === 'skip') return null
  if (strategy === 'safe') return safe
  if (strategy === 'reckless' || t.free >= double.qty) return double
  if (strategy === 'double' || strategy === 'outage') return safe
  // Stretch pays for overdrive whenever it can finish a double. Margin also
  // checks that the extra earnings beat the ordinary job or the spot market.
  const boosted = compute({ ...s, rush: double, overdrive: true })
  if (boosted.rushUnits < double.qty) return safe
  const alternative = safe ? compute({ ...s, rush: single }) : t
  if (strategy === 'margin' && boosted.net <= alternative.net) return safe
  return { ...double, boost: true }
}

function play(county, seed, strategy) {
  const id = scenarios[county].name + ' / ' + strategy + ' / seed ' + seed
  const invoices = []
  let calls = 0,
    stamps = 0,
    credits = 0
  let pending,
    repairs = 0
  function checkReceipt(s) {
    if (!pending) return
    const receipt = s.receipt
    assert.equal(receipt?.paid, pending.payment, id)
    if (receipt.double && receipt.paid > 0) stamps++
    if (receipt.credit) credits++
    assert.equal(credits, Math.floor(stamps / 3), id)
    assert.equal(s.completed, pending.ordinaryOrders + Number(receipt.credit), id)
    pending = undefined
  }

  const state = runCampaign(county, seed, false, (s) => {
    checkReceipt(s)
    assert.ok(!s.call && !s.rush && !s.overdrive, id)
    s.day = s.month === 0 ? 12 : 5
    // Exploit probe. Briefly cut the feeder before a scheduled call to reduce
    // the requested batch. Repair it immediately and include the rebuilding cost.
    const wire =
      strategy === 'outage' &&
      s.month % 3 === 1 &&
      s.cash >= catalog.line[1] &&
      s.buildings.find((b) => b.kind === 'line' && b.x === 24 && b.y === 19)
    const cash = s.cash
    if (wire) assert.equal(remove(s, wire), '', id)
    const initial = compute(s)
    const rang = ring(s, initial)
    if (wire) {
      assert.equal(place(s, compute(s), worlds[county], wire), '', id)
      repairs += cash - s.cash
    }
    if (!rang) return
    const t = wire ? compute(s) : initial
    calls++
    assert.equal(ring(s, t), false, id)
    const choice = choose(strategy, s, t)
    if (!choice) return

    // Close the same month without the rush to isolate its actual financial effect.
    // Both branches see the same contract defaults, weather and economic decisions.
    const skipped = structuredClone(s)
    settle(skipped)
    // Extra hardware capacity can also finish a normal order. Compare delivery
    // priority and county credits with the same power setting on both sides.
    let ordinaryOrders = skipped.completed
    if (choice.boost) {
      s.overdrive = true
      const boosted = structuredClone(s)
      settle(boosted)
      ordinaryOrders = boosted.completed
    }
    const available = choice.boost ? compute(s) : t
    assert.ok(takeRush(s, choice.double), id)
    assert.equal(takeRush(s, choice.double), false, id)
    assert.equal(s.rush.qty, choice.qty, id)
    const after = compute(s)
    assert.deepEqual(after.delivery, available.delivery, id)
    assert.equal(after.research, available.research, id)
    pending = { payment: after.rushCash, ordinaryOrders }
    invoices.push({
      month: s.month,
      baseline: skipped.history.at(-1).net,
      missed: after.rushUnits < choice.qty,
      boosted: !!choice.boost,
    })
  })
  checkReceipt(state)
  const filled = state.actions.rushWins || 0
  const failed = state.actions.rushLosses || 0
  assert.ok(calls > 0, id)
  assert.equal(filled + failed, invoices.length, id)
  assert.equal(failed, invoices.filter((i) => i.missed).length, id)
  assert.equal(state.actions.rushBig || 0, stamps, id)
  let gain = -repairs,
    losingBoosts = 0
  for (const invoice of invoices) {
    const delta = state.history[invoice.month].net - invoice.baseline
    if (invoice.missed) assert.ok(delta < 0, 'Profitable failed job in ' + id)
    if (invoice.boosted && delta < 0) losingBoosts++
    gain += delta
  }
  return {
    win: state.won ? state.month : 0,
    calls,
    filled,
    failed,
    stamps,
    credits,
    boosts: invoices.filter((i) => i.boosted).length,
    losingBoosts,
    gain,
  }
}

const rows = []
for (const [county, scenario] of scenarios.entries()) {
  if (!scenario.target) continue
  for (const strategy of ['skip', 'safe', 'double', 'stretch', 'margin', 'reckless', 'outage']) {
    const runs = Array.from({ length: count }, (_, i) => play(county, first + i, strategy))
    const sum = (key) => runs.reduce((n, r) => n + r[key], 0)
    const wins = runs
      .map((r) => r.win)
      .filter(Boolean)
      .sort((a, b) => a - b)
    rows.push({
      county: scenario.name,
      strategy,
      charters: wins.length,
      medianMonth: wins[Math.floor(wins.length / 2)] ?? '-',
      calls: sum('calls'),
      filled: sum('filled'),
      missed: sum('failed'),
      stamps: sum('stamps'),
      credits: sum('credits'),
      boosts: sum('boosts'),
      losingBoosts: sum('losingBoosts'),
      meanGain: Math.round(sum('gain') / count),
    })
  }
}
console.log(`Seeds ${first} through ${first + count - 1} per strategy. One stamp per successful double.`)
console.log('Mean gain is dollars per campaign versus skipping each accepted job in the same month.')
console.log('Outage tests temporary disconnection before calls and deducts the cost of repairs.')
console.table(rows)
