import test from 'node:test'
import assert from 'node:assert/strict'
import { study, risk, projects, blockResearch } from '../src/research.ts'
import { start, compute, sign, settle } from '../src/sim.ts'

test('research uses spot capacity after orders and before each invoice', () => {
  const s = start(0, 125)
  const cash = s.cash
  assert.ok(study(s, 0))
  assert.equal(s.cash, cash - projects[0].fee)
  assert.equal(study(s, 2), false)
  const t = compute(s)
  assert.equal(t.research, 250)
  assert.equal(t.spot, 750 * 31)
  settle(s)
  assert.equal(s.study.months, 1)
  assert.equal(compute(s).load, 7)
  settle(s)
  assert.equal(s.study, undefined)
  assert.equal(compute(s).load, 6.5)
  assert.equal(compute(s).research, 0)
  assert.equal(compute(s).free, 1000)
  assert.equal(study(s, 0), false)
  assert.ok(study(s, 1))
})
test('fully booked halls halt research without losing progress or fines', () => {
  const s = start(0, 10)
  assert.ok(study(s, 4))
  settle(s)
  assert.ok(sign(s, s.offers[1].id))
  const t = compute(s)
  assert.equal(t.research, 0)
  assert.equal(t.fines, 0)
  assert.match(settle(s).join(' '), /stalled/)
  assert.equal(s.study.months, 1)
  s.orders = []
  settle(s)
  assert.equal(risk(s, 1), 0.5)
  assert.equal(risk(s, 10), 5)
})
test('dependencies and fees are enforced, project state survives a save', () => {
  const s = start(0, 10)
  assert.match(blockResearch(s, 3), /Requires/)
  s.cash = 1
  assert.equal(study(s, 2), false)
  s.cash = 300000
  assert.ok(study(s, 2))
  const loaded = JSON.parse(JSON.stringify(s))
  for (let i = 0; i < 3; i++) settle(loaded)
  assert.ok(study(loaded, 3))
  assert.equal(study(s, 3), false)
})
test('late research reduces missing GPU penalties and grid cuts', () => {
  const s = start(0, 10)
  s.policies.push('island', 'broker', 'batch', 'loops')
  s.weather = 3
  const t = compute(s)
  assert.equal(t.transformer, 25)
  assert.equal(t.price, 43)
  assert.equal(t.supply, 22)
  assert.equal(t.heating, 1200)
  sign(s, s.offers[2].id)
  assert.equal(compute(s).fines, 4000)
})
