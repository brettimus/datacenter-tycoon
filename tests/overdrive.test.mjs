import assert from 'node:assert/strict'
import test from 'node:test'
import { refit } from '../src/refits.ts'
import { compute, place, remove, settle, sign, start, upgrade } from '../src/sim.ts'
import { makeWorld } from '../src/world.ts'

const find = (s, kind) => s.buildings.find((b) => b.kind === kind)
function raise(s, building, level) {
  while (building.level < level) assert.equal(upgrade(s, building), '')
  return building
}
function build(s, kind, x, y, level) {
  const b = { kind, x, y, level: 1 }
  assert.equal(place(s, compute(s), makeWorld(s.scenario), b), '')
  assert.ok(compute(s).online(b))
  return raise(s, b, level)
}
function campus() {
  const s = start(3, 10)
  raise(s, find(s, 'substation'), 2)
  raise(s, find(s, 'cooling'), 2)
  raise(s, find(s, 'hall'), 3)
  return s
}

test('the extra rack adds load, noise and capacity without counting as a fourth hall level', () => {
  const s = campus()
  const before = compute(s)
  assert.equal(refit(s, find(s, 'hall'), 'dense'), '')
  const t = compute(s)
  assert.equal(t.halls, 3)
  assert.equal(t.racks, 4)
  assert.equal(t.gpus, before.gpus + 1000)
  assert.equal(t.noise, before.noise + 1)
  assert.equal(t.load, before.load + 6)
  assert.equal(t.upkeep, before.upkeep)
  s.policies.push('efficient')
  assert.equal(compute(s).load, t.load - 3)
})

test('switching refits replaces all prior benefits and combines with campus policies', () => {
  const s = campus()
  const hall = find(s, 'hall')
  build(s, 'hall', 21, 23, 3)
  const base = compute(s)
  assert.equal(refit(s, hall, 'quiet'), '')
  assert.equal(compute(s).noise, base.noise - 3)
  s.policies.push('quiet')
  assert.equal(compute(s).noise, 0)
  s.policies = ['efficient', 'fans']
  assert.equal(refit(s, hall, 'efficient'), '')
  const t = compute(s)
  assert.equal(t.load, base.load - 5 - 6 - 1)
  assert.equal(t.noise, base.noise)
  assert.equal(t.power, t.load * 1050)
})

test('unpowered halls contribute no refit effects, overtime or approval cost', () => {
  for (const id of ['dense', 'quiet', 'efficient']) {
    const s = campus()
    assert.equal(refit(s, find(s, 'hall'), id), '')
    assert.equal(remove(s, find(s, 'line')), '')
    s.overdrive = true
    const t = compute(s)
    assert.equal(t.racks, 0)
    assert.equal(t.overtime, 0)
    assert.equal(t.gpus, 0)
    assert.equal(t.load, 0)
    assert.equal(t.noise, 0)
    const approval = s.approval
    settle(s)
    assert.equal(s.approval, approval)
    assert.ok(!s.overdrive)
  }
})

test('overdrive adds 25% to cooled throughput and charges per connected rack for one month', () => {
  const s = campus()
  assert.equal(refit(s, find(s, 'hall'), 'dense'), '')
  const normal = compute(s)
  s.overdrive = true
  const loaded = JSON.parse(JSON.stringify(s))
  const t = compute(loaded)
  assert.equal(t.load, normal.load + 8)
  assert.equal(t.gpus, 5000)
  assert.equal(t.overtime, 24000)
  assert.equal(t.net, normal.net + 1000 * 31 - 8 * 1050 - 24000)
  settle(loaded)
  assert.equal(loaded.approval, s.approval - 4 - 1) // Overtime and two noise points.
  assert.equal(loaded.earned, 5000 * 31)
  assert.equal(loaded.fees, 0)
  assert.equal(loaded.cash, s.cash + t.net)
  assert.deepEqual(loaded.history, [{ cash: loaded.cash, net: t.net, gpus: 5000 }])
  const next = compute(loaded)
  assert.equal(next.overtime, 0)
  assert.equal(next.load, normal.load)
  assert.equal(next.gpus, normal.gpus)
})

test('Dry Fork cooling binds before overdrive, even with the water grant', () => {
  const s = campus()
  s.scenario = 1
  assert.equal(refit(s, find(s, 'hall'), 'dense'), '')
  assert.equal(compute(s).gpus, 2000)
  s.overdrive = true
  assert.equal(compute(s).gpus, 2500)
  s.policies.push('liquid')
  assert.equal(compute(s).gpus, 5000)
})

test('a power shortage can make overdrive deliver fewer GPUs', () => {
  const s = campus()
  assert.equal(refit(s, find(s, 'hall'), 'dense'), '')
  s.quota = 30
  s.weather = 3
  assert.equal(compute(s).gpus, 3070)
  s.overdrive = true
  assert.equal(compute(s).gpus, 2940)
  s.policies.push('island')
  assert.equal(compute(s).gpus, 4110)
})

test('a power fraction with an exact 6,500 GPU result delivers the whole job', () => {
  const s = campus()
  build(s, 'hall', 21, 23, 3)
  build(s, 'hall', 22, 21, 3)
  raise(s, find(s, 'cooling'), 3)
  build(s, 'cooling', 25, 19, 3)
  build(s, 'cooling', 25, 20, 3)
  s.policies.push('fans', 'efficient')
  s.quota = 39
  s.overdrive = true
  s.rush = { client: 0, qty: 6500, double: true }
  const t = compute(s)
  assert.equal(t.load, 67.5)
  assert.equal(t.available, 39)
  // 11,250 × 39 ÷ 67.5 is exact. Rounding the fraction first can lose 10 GPUs.
  assert.equal(t.gpus, 6500)
  assert.equal(t.rushCash, 6500 * 82)
})

test('overdrive can finish a rush job after standing orders and the lab take their shares', () => {
  const s = start(0, 10)
  assert.ok(sign(s, s.offers[0].id))
  s.orders[0].risk = 0
  s.study = { index: 0, months: 1 }
  s.rush = { client: 3, qty: 500, double: false }
  assert.equal(compute(s).rushCash, -10000)
  s.overdrive = true
  const t = compute(s)
  assert.deepEqual(t.delivery, [500])
  assert.equal(t.research, 250)
  assert.equal(t.rushUnits, 500)
  assert.equal(t.free, 0)
  assert.equal(t.rushCash, 32500)
  settle(s)
  assert.equal(s.earned, 500 * s.orders[0].rate + 32500)
  assert.equal(s.actions.labDone, 1)
  assert.ok(s.policies.includes('fans'))
  assert.equal(compute(s).load, 6.5)
})

test('batch and heating bonuses include extra throughput, but only spare GPUs get the spot rate', () => {
  const s = start(0, 10)
  s.policies.push('batch', 'loops')
  s.overdrive = true
  s.rush = { client: 2, qty: 1000, double: true }
  const t = compute(s)
  assert.equal(t.spot, 250 * (31 + 12))
  assert.equal(t.heating, 1250 * 1.2)
  assert.equal(t.rushCash, 82000)
  const approval = s.approval
  settle(s)
  assert.equal(s.earned, t.spot + t.heating + t.rushCash)
  assert.equal(s.approval, approval - 4 + 1)
})

test('an unpaid invoice removes only the booked sale and keeps the overtime expense', () => {
  const s = start(0, 10)
  assert.ok(sign(s, s.offers[2].id))
  s.orders[0].risk = 100
  s.policies.push('broker')
  s.overdrive = true
  const cash = s.cash
  const t = compute(s)
  assert.equal(t.fines, 250 * 8)
  assert.equal(t.overtime, 6000)
  settle(s)
  assert.equal(s.cash, cash + t.net - t.sales)
  assert.equal(s.history[0].net, t.net - t.sales)
  assert.equal(s.earned, 0)
  assert.equal(s.fees, t.fines)
  assert.equal(s.approval, 68 - 4 - 2)
  assert.equal(compute(s).idle, 1000)
  assert.equal(compute(s).free, 0)
})

test('the charter vote uses December throughput and approval after the overtime charge', () => {
  const s = campus()
  assert.equal(refit(s, find(s, 'hall'), 'dense'), '')
  build(s, 'hall', 21, 23, 3)
  build(s, 'cooling', 25, 19, 2)
  raise(s, find(s, 'substation'), 3)
  s.scenario = 0
  s.completed = 5
  s.month = 11
  s.overdrive = true
  for (const approval of [65, 66]) {
    const vote = structuredClone(s)
    vote.approval = approval
    settle(vote)
    assert.equal(vote.history[0].gpus, 8750)
    assert.equal(vote.approval, approval - 6)
    assert.equal(vote.won, approval === 66)
    assert.equal(compute(vote).gpus, 7000)
  }
})
