import test from 'node:test'
import assert from 'node:assert/strict'
import { compute, counter, start, place, sign, settle, remove } from '../src/sim.ts'
import { ring, takeRush } from '../src/rush.ts'
import { makeWorld } from '../src/world.ts'

const add = (s, kind, x, y) => {
  const b = { kind, x, y, level: 1 }
  assert.equal(place(s, compute(s), makeWorld(s.scenario), b), '')
  return b
}
test('park buffers follow shared edges as the neighborhood changes', () => {
  const s = start(0, 314)
  const p = add(s, 'park', 21, 22)
  assert.equal(compute(s).buffer, 1)
  const b = add(s, 'hall', 21, 23)
  assert.equal(compute(s).buffer, 3)
  assert.equal(compute(s).support, 69)
  remove(s, b)
  assert.equal(compute(s).buffer, 1)
  remove(s, p)
  assert.equal(compute(s).buffer, 0)
})
test('the sales desk cuts terms and size, keeps risk and can only negotiate once a quarter', () => {
  const s = start(0, 14)
  const o = s.offers[2]
  assert.equal(sign(s, o.id, true), false)
  const office = add(s, 'office', 25, 20)
  const deal = counter(s, compute(s), o)
  assert.deepEqual(deal, { ...o, qty: 750, rate: o.rate - 10, left: 4 })
  assert.equal(sign(s, o.id, true), true)
  assert.deepEqual(s.orders[0], deal)
  assert.equal(sign(s, o.id, true), false)
  remove(s, office)
  add(s, 'office', 25, 20)
  assert.equal(sign(s, s.offers[0].id, true), false)
  assert.equal(compute(s).free, 250)
  s.month = 3
  assert.equal(counter(s, compute(s), s.offers[0]).qty, 250)
})
test('the phone waits, rings once and expires without changing the books or events', () => {
  const s = start(0, 123)
  const other = structuredClone(s)
  const t = compute(s)
  assert.equal(ring(s, t), false)
  s.day = 12
  assert.ok(ring(s, t))
  assert.deepEqual(s.call, { client: 3, qty: 625 })
  delete s.call
  assert.equal(ring(s, t), false)
  settle(s)
  settle(other)
  assert.equal(s.cash, other.cash)
  assert.equal(s.seed, other.seed)
  assert.equal(s.weather, other.weather)
  s.day = 4
  assert.equal(ring(s, compute(s)), false)
  s.day = 12
  assert.ok(ring(s, compute(s)))
  settle(s)
  assert.equal(s.call, undefined)
  assert.equal(s.actions.rushLosses, undefined)
})
test('after accepting a rush job the player can still lose it to new regular orders or research', () => {
  const s = start(0, 123)
  s.day = 12
  ring(s, compute(s))
  s.overdrive = true
  assert.ok(takeRush(s, true))
  assert.equal(takeRush(s, false), false)
  assert.equal(compute(s).rushCash, 87500)
  s.overdrive = false
  sign(s, s.offers[0].id)
  s.study = { index: 0, months: 0 }
  const t = compute(s)
  assert.equal(t.sales, s.orders[0].rate * 500)
  assert.equal(t.research, 250)
  assert.equal(t.rushUnits, 250)
  assert.equal(t.spot, 0)
  assert.equal(t.rushCash, -35000)
  const save = JSON.parse(JSON.stringify(s))
  settle(save)
  assert.equal(save.actions.rushLosses, 1)
  assert.equal(save.fees, 35000)
  assert.equal(save.receipt.paid, -35000)
  assert.equal(save.cash, s.cash + t.net)
  assert.equal(save.earned, t.sales)
  assert.equal(save.rush, undefined)
})
test('only every third successful double earns a contract credit', () => {
  const s = start(0, 123)
  for (let i = 1; i <= 6; i++) {
    s.rush = { client: 1, qty: 500, double: true }
    settle(s)
    assert.equal(s.completed, Math.floor(i / 3))
    assert.equal(s.receipt.credit, i % 3 === 0)
  }
  assert.equal(s.actions.rushWins, 6)
})
test('a feeder cut cannot reduce an offer on an otherwise unchanged site', () => {
  const s = start(0, 21)
  add(s, 'hall', 21, 23)
  settle(s)
  s.day = 12
  const a = structuredClone(s)
  remove(a, a.buildings[1])
  assert.equal(compute(a).gpus, 0)
  assert.ok(ring(a, compute(a)))
  assert.ok(ring(s, compute(s)))
  assert.equal(a.call.qty, s.call.qty)
})
