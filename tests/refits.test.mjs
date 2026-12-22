import test from 'node:test'
import assert from 'node:assert/strict'
import { refit, refits } from '../src/refits.ts'
import { money, remove, start, upgrade } from '../src/sim.ts'

function campus() {
  const s = start(3, 10)
  const hall = s.buildings.find((b) => b.kind === 'hall')
  assert.equal(upgrade(s, hall), '')
  assert.equal(upgrade(s, hall), '')
  return { s, hall }
}

function denied(s, b, id) {
  const before = structuredClone(s)
  assert.ok(refit(s, b, id))
  assert.deepEqual(s, before)
}

test('only a level 3 hall on this campus accepts a refit', () => {
  const s = start(3, 10)
  const hall = s.buildings.find((b) => b.kind === 'hall')
  const tower = s.buildings.find((b) => b.kind === 'cooling')
  denied(s, hall, 'dense')
  assert.equal(upgrade(s, hall), '')
  denied(s, hall, 'dense')
  assert.equal(upgrade(s, tower), '')
  assert.equal(upgrade(s, tower), '')
  denied(s, tower, 'quiet')
  assert.equal(upgrade(s, hall), '')
  denied(s, { ...hall }, 'efficient')
  denied(s, hall, 'constructor')
  assert.equal(remove(s, hall), '')
  denied(s, hall, 'quiet')
})

test('each refit charges the listed price once and survives a save', () => {
  assert.deepEqual(refits.map((kit) => kit.id).sort(), ['dense', 'efficient', 'quiet'])
  for (const kit of refits) {
    const { s, hall } = campus()
    s.cash = kit.cost - 1
    denied(s, hall, kit.id)
    s.cash++
    assert.equal(refit(s, hall, kit.id), '')
    assert.equal(s.cash, 0)
    assert.equal(hall.level, 3)
    assert.equal(hall.refit, kit.id)
    assert.ok(s.log[0].includes(kit.name))
    assert.ok(s.log[0].includes(money(kit.cost)))
    assert.ok(s.log[0].includes('23, 25'))
    const saved = JSON.parse(JSON.stringify(s))
    const loaded = saved.buildings.find((b) => b.kind === 'hall')
    assert.equal(loaded.refit, kit.id)
    saved.cash = kit.cost
    denied(saved, loaded, kit.id)
  }
})

test('switching kits replaces the old refit and charges the full price', () => {
  const { s, hall } = campus()
  const dense = refits.find((kit) => kit.id === 'dense')
  const quiet = refits.find((kit) => kit.id === 'quiet')
  s.cash = dense.cost + quiet.cost - 1
  assert.equal(refit(s, hall, dense.id), '')
  denied(s, hall, quiet.id)
  assert.equal(hall.refit, dense.id)
  s.cash++
  assert.equal(refit(s, hall, quiet.id), '')
  assert.equal(hall.refit, quiet.id)
  assert.equal(s.cash, 0)
  assert.ok(s.log[0].includes(quiet.name))
  assert.ok(s.log[1].includes(dense.name))
})
