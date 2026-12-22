import test from 'node:test'
import assert from 'node:assert/strict'
import { advice, learn, plot, target } from '../src/guide.ts'
import { study } from '../src/research.ts'
import {
  check,
  compute,
  place,
  quote,
  remove,
  resolve,
  scenarios,
  settle,
  sign,
  start,
  upgrade,
} from '../src/sim.ts'
import { makeWorld } from '../src/world.ts'

const maps = scenarios.map((_, i) => makeWorld(i))
const prompt = (s) => advice(s, compute(s))

// Match the order of the two reward checks in the game's refresh function.
function refresh(s) {
  const t = compute(s)
  const goal = check(s, t)
  const lesson = learn(s, t)
  return { goal, lesson }
}

function build(s, kind) {
  const t = compute(s)
  const map = maps[s.scenario]
  const b = plot(s, t, map, kind)
  assert.ok(b, kind)
  assert.equal(quote(s, t, map, b).error, '')
  assert.equal(place(s, t, map, b), '')
  assert.ok(compute(s).online(b))
  return b
}

function raise(s, kind) {
  const b = target(s, compute(s), kind)
  assert.ok(b, kind)
  assert.equal(upgrade(s, b), '')
}

function opening(county = 0) {
  const s = start(county, 10)
  if (county === 1) {
    assert.equal(prompt(s).action, 'inspect:cooling')
    raise(s, 'cooling')
    refresh(s)
  }
  assert.equal(prompt(s).action, 'suggest:hall')
  const hall = build(s, 'hall')
  assert.deepEqual([hall.x, hall.y], [21, 23])
  assert.equal(refresh(s).goal.reward, 25000)
  assert.equal(prompt(s).action, 'contracts')
  assert.ok(sign(s, s.offers[0].id))
  assert.equal(refresh(s).goal.reward, 15000)
  assert.equal(prompt(s).action, 'suggest:solar')
  const solar = build(s, 'solar')
  assert.deepEqual([solar.x, solar.y], [25, 20])
  assert.equal(refresh(s).goal.reward, 20000)
  assert.equal(s.rank, 3)
  return s
}

for (const [county, sc] of scenarios.entries()) {
  test(sc.name + ' guides construction, the first booking, generation and research', () => {
    const s = opening(county)
    assert.ok(prompt(s).lesson)
    assert.equal(prompt(s).action, 'inspect:cooling')
    raise(s, 'cooling')
    if (county === 1) {
      // Dry Fork needs another tower after the first reaches level 3.
      assert.equal(refresh(s).lesson, undefined)
      assert.equal(prompt(s).action, 'suggest:cooling')
      build(s, 'cooling')
    }
    assert.equal(refresh(s).lesson.reward, 12000)
    assert.equal(prompt(s).action, 'inspect:substation')
    raise(s, 'substation')
    assert.equal(refresh(s).lesson.reward, 15000)
    assert.equal(prompt(s).action, 'research')
    assert.ok(study(s, 0))
    assert.equal(refresh(s).lesson.reward, 10000)
    assert.equal(prompt(s).goal.max, 4000)
    assert.equal(s.rank, 3)
    assert.equal(s.actions.lesson, 3)
  })
}

test('undo restores the lesson, money and ledger, and replay cannot duplicate a bonus', () => {
  const s = opening()
  const previous = structuredClone(s)
  raise(s, 'cooling')
  assert.equal(refresh(s).lesson.reward, 12000)
  const paid = structuredClone(s)
  // A site undo restores the saved state but keeps the current day.
  previous.day = 9
  assert.equal(refresh(previous).lesson, undefined)
  assert.equal(previous.actions.lesson, undefined)
  assert.equal(prompt(previous).action, 'inspect:cooling')
  assert.equal(previous.log.length, paid.log.length - 1)
  raise(previous, 'cooling')
  assert.equal(refresh(previous).lesson.reward, 12000)
  assert.equal(previous.cash, paid.cash)
  assert.equal(previous.log.length, paid.log.length)
  const loaded = JSON.parse(JSON.stringify(previous))
  refresh(loaded)
  assert.deepEqual(loaded, previous)
})

test('out-of-order progress pays all earned lessons once without changing the charter rank', () => {
  const s = start(3, 10)
  build(s, 'hall')
  build(s, 'solar')
  raise(s, 'cooling')
  raise(s, 'substation')
  raise(s, 'hall')
  raise(s, 'hall')
  assert.ok(study(s, 0))
  assert.equal(learn(s, compute(s)), undefined)
  assert.ok(sign(s, s.offers[0].id))
  const cash = s.cash
  assert.equal(refresh(s).lesson.reward, 12000 + 15000 + 10000 + 25000)
  assert.equal(s.cash - cash, 60000 + 62000)
  assert.equal(s.rank, 3)
  assert.equal(s.actions.lesson, 4)
  assert.equal(prompt(s).lesson, false)
  assert.equal(prompt(s).goal.max, scenarios[3].orders)
  const saved = structuredClone(s)
  refresh(s)
  assert.deepEqual(s, saved)
})

test('the first solar farm can earn its bonus on the next weather change', () => {
  const s = start(0, 10)
  build(s, 'hall')
  assert.ok(sign(s, s.offers[0].id))
  s.weather = 2
  build(s, 'solar')
  refresh(s)
  assert.equal(s.rank, 2)
  assert.equal(prompt(s).goal.value, 2)
  settle(s)
  assert.equal(s.month, 1)
  assert.equal(compute(s).renewable, 4)
  const cash = s.cash
  assert.equal(refresh(s).goal.reward, 20000)
  assert.equal(s.cash, cash + 20000)
  assert.ok(prompt(s).lesson)
  s.weather = 2
  refresh(s)
  assert.equal(s.rank, 3)
})

test('suggestions move off occupied plots and skip unaffordable or protected parcels', () => {
  for (const kind of ['hall', 'solar']) {
    const s = start(0, 10)
    const map = maps[0]
    const first = plot(s, compute(s), map, kind)
    assert.equal(place(s, compute(s), map, { ...first, kind: 'park' }), '')
    const before = structuredClone(s)
    const other = plot(s, compute(s), map, kind)
    assert.deepEqual(s, before)
    assert.notDeepEqual(other, first)
    assert.deepEqual(build(s, kind), other)
    const blocked = map.map((tile) => ({ ...tile, ground: 'lot' }))
    assert.equal(plot(s, compute(s), blocked, kind), undefined)
    s.cash = 0
    assert.equal(plot(s, compute(s), map, kind), undefined)
  }
})

test('a disconnected opening plot can host a park but cannot be a suggested hall', () => {
  const s = start(0, 10)
  const map = maps[0].map((tile) => ({
    ...tile,
    ground: [21, 22].includes(tile.x) && [23, 24].includes(tile.y) ? 'meadow' : 'lot',
  }))
  const pole = s.buildings.find((b) => b.kind === 'line')
  assert.equal(remove(s, pole), '')
  const t = compute(s)
  assert.equal(plot(s, t, map, 'hall'), undefined)
  assert.ok(plot(s, t, map, 'park'))
  assert.equal(target(s, t, 'hall'), undefined)
  assert.equal(prompt(s).action, 'repair')
  assert.equal(place(s, t, maps[0], pole), '')
  assert.ok(plot(s, compute(s), map, 'hall'))
})

test('advice responds to cash, permit rules and the active power limit', () => {
  const s = start(0, 10)
  s.cash = 0
  assert.equal(prompt(s).action, 'finance')
  s.cash = 480000
  s.approval = 20
  assert.equal(prompt(s).action, 'council')
  assert.equal(plot(s, compute(s), maps[0], 'hall'), undefined)
  s.policies.push('permit')
  assert.equal(prompt(s).action, 'suggest:hall')
  build(s, 'hall')
  refresh(s)
  s.quota = 8
  assert.equal(prompt(s).action, 'grid')
  s.quota = 40
  raise(s, 'cooling')
  raise(s, 'hall')
  raise(s, 'hall')
  assert.equal(prompt(s).action, 'inspect:substation')
  raise(s, 'substation')
  assert.equal(compute(s).support, 13)
  assert.equal(prompt(s).action, 'council')
  build(s, 'park')
  assert.equal(prompt(s).action, 'contracts')
})

test('monthly progress returns to delivery goals and free play ends the guide without a vote', () => {
  const s = opening(3)
  raise(s, 'cooling')
  raise(s, 'substation')
  raise(s, 'hall')
  raise(s, 'hall')
  build(s, 'park')
  assert.ok(study(s, 0))
  refresh(s)
  s.offers = []
  s.orders[0].risk = 0
  s.completed = scenarios[3].orders - 1
  assert.equal(prompt(s).action, 'month')
  for (let month = 1; month <= 4; month++) {
    settle(s)
    if (s.event >= 0) resolve(s, 0)
    const { goal } = refresh(s)
    if (month < 4) {
      assert.equal(prompt(s).goal.value, s.completed)
      assert.equal(s.rank, 3)
    } else assert.equal(goal.reward, 45000)
  }
  assert.equal(s.rank, 4)
  assert.equal(prompt(s).goal, undefined)
  assert.equal(prompt(s).action, 'awards')
})

test('a tree-covered suggestion needs enough cash to clear the entire footprint', () => {
  const s = start(0, 10)
  const map = maps[0].map((tile) => ({ ...tile, ground: 'trees' }))
  const t = compute(s)
  const b = plot(s, t, map, 'hall')
  const cost = quote(s, t, map, b).cost
  s.cash = cost - 1
  assert.equal(plot(s, t, map, 'hall'), undefined)
  s.cash++
  assert.deepEqual(plot(s, t, map, 'hall'), b)
  assert.equal(place(s, t, map, b), '')
  assert.equal(s.cleared.length, 4)
  assert.equal(s.cash, 0)
})

test('an existing save with finished research needs no second project to progress', () => {
  const s = opening()
  raise(s, 'cooling')
  raise(s, 'substation')
  s.policies.push('fans')
  const loaded = JSON.parse(JSON.stringify(s))
  assert.equal(refresh(loaded).lesson.reward, 12000 + 15000 + 10000)
  assert.equal(loaded.actions.lesson, 3)
  assert.equal(prompt(loaded).goal.value, 2000)
  assert.equal(prompt(loaded).goal.max, 4000)
  assert.equal(loaded.study, undefined)
})
