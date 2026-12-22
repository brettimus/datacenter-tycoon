import test from 'node:test'
import assert from 'node:assert/strict'
import { runCampaign } from '../scripts/campaign.mjs'
import { clients, events } from '../src/press.ts'
import {
  catalog,
  check,
  compute,
  enact,
  objectives,
  place,
  policies,
  policyBlock,
  quote,
  refund,
  remove,
  resolve,
  scenarios,
  settle,
  sign,
  start,
  upgrade,
  upgradeCost,
} from '../src/sim.ts'
import { makeWorld, N, pos } from '../src/world.ts'

const world = makeWorld(10)
const make = (kind, x, y) => ({ kind, x, y, level: 1 })
const find = (s, kind) => s.buildings.find((b) => b.kind === kind)
const build = (s, kind, x, y) => place(s, compute(s), world, make(kind, x, y))
const policy = (id) => policies.findIndex((p) => p.id === id)

test('the first invoice pays for electricity, maintenance and interest exactly once', () => {
  const s = start(0, 10)
  s.debt = 100000
  const t = compute(s)
  assert.equal(t.gpus, 1000)
  assert.equal(t.load, 7)
  assert.equal(t.utility, 7)
  assert.equal(t.power, 7350)
  assert.equal(t.upkeep, 8050)
  assert.equal(t.interest, 1200)
  assert.equal(t.spot, 31000)
  assert.equal(t.net, 14400)
  const cash = s.cash
  settle(s)
  assert.equal(s.cash, cash + 14400)
  assert.deepEqual(s.history, [{ net: 14400, cash: s.cash, gpus: 1000 }])
  assert.equal(s.earned, 31000)
  assert.equal(s.fees, 0)
})

test('placement checks every tile, land protection, roads, cash and outer boundaries', () => {
  const s = start(0, 10)
  const before = structuredClone(s)
  for (const ground of ['river', 'bridge', 'field', 'lot']) {
    const { x, y } = world.find((tile) => tile.ground === ground)
    assert.ok(build(s, 'line', x, y), ground)
  }
  assert.ok(build(s, 'hall', 22, 24)) // Only the eastern half overlaps.
  assert.ok(build(s, 'hall', N - 1, 25))
  assert.ok(build(s, 'park', -1, 0))
  assert.ok(build(s, 'grid', 26, 26))
  assert.ok(remove(s, find(s, 'grid')))
  assert.ok(build(s, 'park', 31, 25))
  assert.deepEqual(s, before)
  assert.equal(build(s, 'line', 31, 25), '')
  s.cash = 0
  assert.ok(build(s, 'park', 26, 26))
  assert.equal(s.cash, 0)
})

test('forest removal is paid once, and demolition refunds only the structure', () => {
  const s = start(0, 10)
  const { x, y } = world.find((tile) => tile.ground === 'trees')
  const park = make('park', x, y)
  const initial = s.cash
  const base = catalog.park[1]
  assert.deepEqual(quote(s, compute(s), world, park), { cost: base + 1500, error: '' })
  assert.equal(place(s, compute(s), world, park), '')
  assert.ok(s.cleared.includes(pos(x, y)))
  assert.equal(s.cash, initial - base - 1500)
  assert.equal(remove(s, park), '')
  assert.equal(s.cash, initial - base - 1500 + refund(park))
  assert.equal(quote(s, compute(s), world, park).cost, base)
})

test('cutting and repairing a feeder disconnects and restores the entire campus', () => {
  const s = start(0, 10)
  const pole = s.buildings.find((b) => b.x === 24 && b.y === 20)
  assert.equal(remove(s, pole), '')
  const cut = compute(s)
  assert.equal(cut.gpus, 0)
  assert.equal(cut.offline, 5)
  assert.equal(cut.net, -cut.upkeep)
  assert.equal(build(s, 'line', 24, 20), '')
  assert.equal(compute(s).gpus, 1000)
  assert.equal(compute(s).offline, 0)
  // The new hall touches the substation on its far edge only.
  assert.equal(build(s, 'hall', 21, 23), '')
  assert.equal(compute(s).gpus, 2000)
})

test('cooling and electricity independently constrain capacity during grid cuts', () => {
  const s = start(0, 10)
  const hall = find(s, 'hall')
  for (let i = 0; i < 2; i++) {
    const cash = s.cash - upgradeCost(hall)
    assert.equal(upgrade(s, hall), '')
    assert.equal(s.cash, cash)
  }
  assert.ok(upgrade(s, hall))
  assert.equal(hall.level, 3)
  assert.equal(compute(s).gpus, 2000)
  assert.equal(upgrade(s, find(s, 'cooling')), '')
  assert.equal(compute(s).gpus, 3000)
  s.weather = 3
  assert.equal(compute(s).gpus, 2100)
  assert.equal(build(s, 'battery', 25, 22), '')
  assert.equal(compute(s).gpus, 2700)
  assert.equal(build(s, 'solar', 25, 20), '')
  assert.equal(compute(s).gpus, 3000)
  assert.equal(compute(s).utility, 14)
  s.weather = 1
  assert.equal(compute(s).renewable, 6)
  s.weather = 2
  assert.equal(compute(s).renewable, 2)
  assert.equal(compute(s).available, 20) // The transformer caps supply.
})

test('office sales, chip efficiency and drought relief apply to live units only', () => {
  const s = start(1, 10)
  assert.equal(compute(s).cooling, 1000)
  assert.equal(build(s, 'office', 26, 26), '')
  assert.equal(compute(s).price, 31)
  assert.equal(build(s, 'office', 25, 22), '')
  assert.equal(compute(s).price, 34)
  assert.equal(enact(s, policy('liquid')), true)
  assert.equal(compute(s).cooling, 2000)
  assert.equal(compute(start(2, 10)).power, 7 * 1410)
  const standard = start(0, 10)
  assert.equal(enact(standard, policy('efficient')), true)
  assert.equal(compute(standard).load, 6)
  assert.equal(enact(standard, policy('efficient')), false)
})

test('orders use signing priority and charge a fine for each undelivered GPU', () => {
  const s = start(0, 10)
  const [small, medium] = s.offers
  assert.equal(sign(s, small.id), true)
  assert.equal(sign(s, small.id), false)
  assert.equal(sign(s, medium.id), true)
  const t = compute(s)
  assert.deepEqual(t.delivery, [500, 500])
  assert.equal(t.sales, 500 * (small.rate + medium.rate))
  assert.equal(t.fines, 500 * 25)
  assert.equal(t.spot, 0)
  assert.equal(t.free, 0)
  const initial = s.cash
  settle(s)
  const badDebt = s.defaults.reduce((n, d) => n + d.loss, 0)
  assert.equal(s.cash, initial + t.sales - t.fines - t.power - t.upkeep - badDebt)
  assert.equal(s.earned, t.sales - badDebt)
  assert.equal(s.fees, t.fines)
  assert.equal(small.good, 1)
  assert.equal(medium.good, 0)
})

test('a fulfilled short order gets credit, and active customers cannot bid again', () => {
  const s = start(0, 10)
  const [order] = s.offers
  assert.equal(sign(s, order.id), true)
  for (let i = 0; i < 3; i++) settle(s)
  assert.equal(s.completed, 0)
  assert.equal(order.left, 1)
  assert.ok(s.offers.every((o) => o.client !== order.client))
  assert.equal(new Set(s.offers.map((o) => o.client)).size, s.offers.length)
  resolve(s, 1)
  settle(s)
  assert.equal(s.completed, 1)
  assert.equal(s.orders.length, 0)
})

test('a client withdrawal stops future revenue and gives no completion credit', () => {
  const s = start(0, 4)
  const risky = s.offers[2]
  assert.equal(sign(s, risky.id), true)
  const cash = s.cash
  const forecast = compute(s)
  const notices = settle(s)
  assert.equal(s.cash, cash + forecast.net - forecast.sales)
  assert.equal(s.history[0].net, forecast.net - forecast.sales)
  assert.equal(s.earned, 0)
  assert.equal(compute(s).idle, 1000)
  assert.equal(compute(s).spot, 0)
  assert.ok(notices.includes(clients[risky.client].twist))
  assert.equal(s.orders.length, 0)
  assert.equal(s.completed, 0)
  assert.equal(compute(s).sales, 0)
  assert.equal(compute(s).fines, 0)
  settle(s)
  assert.equal(compute(s).idle, 0)
  assert.ok(compute(s).spot > 0)
})

test('milestone rewards pay once even when several goals are met in one tick', () => {
  const s = start(0, 10)
  upgrade(s, find(s, 'hall'))
  sign(s, s.offers[0].id)
  assert.equal(build(s, 'solar', 25, 20), '')
  const cash = s.cash
  check(s, compute(s))
  check(s, compute(s))
  assert.equal(s.rank, 3)
  assert.equal(s.cash, cash + 25000 + 15000 + 20000)
  assert.equal(objectives(s, compute(s))[3].max, scenarios[0].orders)
})

test('low support blocks permits and quota votes until local support recovers', () => {
  const s = start(0, 10)
  s.approval = 29
  assert.ok(build(s, 'hall', 21, 23))
  assert.ok(upgrade(s, find(s, 'hall')))
  assert.equal(enact(s, policy('quota')), false)
  assert.equal(build(s, 'park', 26, 26), '')
  assert.equal(compute(s).support, 33)
  assert.equal(enact(s, policy('fair')), true)
  assert.equal(enact(s, policy('quota')), true)
  assert.equal(s.quota, 36)
  assert.equal(enact(s, policy('quota')), false)
  assert.equal(build(s, 'hall', 21, 23), '')
  assert.equal(compute(s).support, 35)
  for (let i = 0; i < 3; i++) settle(s)
  resolve(s, 1)
  assert.equal(policyBlock(s, policy('fair')), '')
})

test('annual utility votes grant or reclaim 4 MW and never lower the quota below 4 MW', () => {
  for (const [approval, quota, expected] of [
    [60, 24, 28],
    [40, 24, 20],
    [40, 6, 4],
  ]) {
    const s = start(0, 10)
    Object.assign(s, { month: 10, approval, quota })
    settle(s)
    assert.equal(s.quota, quota)
    settle(s)
    assert.equal(s.quota, expected)
    assert.equal(s.won, false)
  }
})

test('quarterly hearings rotate scopes, apply each choice once and survive a save round-trip', () => {
  let s = start(0, 10)
  const seen = new Set()
  for (const scope of ['Local', 'Business', 'Federal']) {
    for (let i = 0; i < 3; i++) settle(s)
    const event = events[s.event]
    assert.equal(event.scope, scope)
    assert.ok(!seen.has(s.event))
    seen.add(s.event)
    const restored = JSON.parse(JSON.stringify(s))
    const cash = s.cash
    const choice = event.choices[1]
    assert.equal(resolve(s, 1), choice.result)
    assert.equal(s.cash, cash + (choice.cash ?? 0))
    assert.equal(resolve(s, 1), '')
    resolve(restored, 1)
    assert.deepEqual(restored, s)
    s = restored
  }
})

test('bankruptcy and expiry end a campaign, while free play keeps bounded records', () => {
  const bank = start(0, 10)
  remove(bank, find(bank, 'line'))
  bank.cash = -99000
  settle(bank)
  assert.ok(bank.lost)
  const slow = start(1, 10)
  slow.month = scenarios[1].months - 1
  settle(slow)
  assert.ok(slow.lost)
  assert.notEqual(slow.lost, bank.lost)
  const sandbox = start(3, 10)
  sandbox.cash = -1000000
  for (let i = 0; i < 144; i++) {
    settle(sandbox)
    if (sandbox.event >= 0) resolve(sandbox, 1)
  }
  assert.equal(sandbox.history.length, 120)
  assert.ok(sandbox.log.length <= 60)
  assert.equal(sandbox.lost, '')
  assert.equal(sandbox.won, false)
})

for (const [index, scenario] of scenarios.entries()) {
  if (scenario.target === 0) continue
  test(scenario.name + ' can win from a fresh start through player actions', () => {
    const s = runCampaign(index, 10)
    const t = compute(s)
    assert.equal(s.won, true, s.lost)
    assert.equal(s.lost, '')
    assert.equal(s.month % 12, 0)
    assert.ok(s.month <= scenario.months)
    assert.ok(s.completed >= scenario.orders)
    assert.ok(t.gpus >= scenario.target)
    assert.ok(t.support >= 60)
    assert.ok(s.history.at(-1).net > 0)
    assert.equal(s.rank, objectives(s, t).length)
  })
}

test('a short final delivery loses completion credit despite the earlier payments', () => {
  const s = start(0, 10)
  const [order] = s.offers
  sign(s, order.id)
  for (let i = 0; i < 3; i++) settle(s)
  resolve(s, 1)
  remove(s, find(s, 'line'))
  settle(s)
  assert.equal(order.good, 3)
  assert.equal(s.completed, 0)
  assert.equal(s.orders.length, 0)
  assert.equal(s.fees, order.qty * 25)
})

test('bonds cannot be issued twice in a year and federal permits lower the support threshold', () => {
  const s = start(0, 10)
  const cash = s.cash
  assert.ok(enact(s, policy('bond')))
  assert.equal(s.cash, cash + 120000)
  assert.equal(compute(s).interest, 0)
  assert.equal(compute(s).support, 62)
  assert.equal(enact(s, policy('bond')), false)
  assert.ok(enact(s, policy('permit')))
  s.approval = 14
  assert.ok(build(s, 'hall', 21, 23))
  s.approval = 15
  assert.equal(build(s, 'hall', 21, 23), '')
  assert.ok(upgrade(s, find(s, 'hall')))
})

test('wind output follows the weather and noise limits affect monthly support', () => {
  const s = start(0, 10)
  assert.equal(build(s, 'wind', 25, 21), '')
  assert.equal(upgrade(s, find(s, 'wind')), '')
  s.weather = 1
  assert.equal(compute(s).renewable, 6)
  s.weather = 2
  assert.equal(compute(s).renewable, 18)
  assert.equal(compute(s).noise, 1)
  const before = compute(s).support
  settle(s)
  assert.equal(compute(s).support, before - 1)
  assert.ok(enact(s, policy('quiet')))
  assert.equal(compute(s).noise, 0)
  settle(s)
  assert.equal(compute(s).support, before)
})
