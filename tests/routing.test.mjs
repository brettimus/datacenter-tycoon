import test from 'node:test'
import assert from 'node:assert/strict'
import { route } from '../src/routing.ts'
import { compute, place, quote, remove, start } from '../src/sim.ts'
import { makeWorld, N, pos, random } from '../src/world.ts'

const site = (kind, x, y) => ({ kind, x, y, level: 1 })
const pole = (x, y) => site('line', x, y)
const empty = { list: [], cost: 0, error: '' }
const fields = () => Array.from({ length: N * N }, () => ({ ground: 'field' }))
const campus = (...buildings) => ({ ...start(3, 10), buildings: [site('grid', 0, 0), ...buildings] })

function build(s, world, b, plan) {
  assert.equal(plan.error, '')
  if (!s.buildings.includes(b)) assert.equal(place(s, compute(s), world, b), '')
  const cash = s.cash
  for (const p of plan.list) {
    assert.equal(p.kind, 'line')
    assert.equal(place(s, compute(s), world, p), '')
    assert.ok(compute(s).online(p), 'each added pole must have a live feed')
  }
  assert.equal(cash - s.cash, plan.cost)
  assert.ok(compute(s).online(b))
}

test('existing and planned connections are free along any footprint edge', () => {
  const s = start(0, 8)
  const t = compute(s)
  const world = makeWorld()
  for (const b of [...s.buildings, site('hall', 21, 23), site('park', 26, 26), pole(25, 21)]) {
    assert.deepEqual(route(s, t, world, b), empty)
  }
  const hall = site('hall', 26, 22)
  const plan = route(s, t, world, hall)
  assert.deepEqual(plan, { list: [pole(25, 22)], cost: 2000, error: '' })
  build(s, world, hall, plan)
})

test('repairing a broken feeder reuses the disconnected substation and line', () => {
  const s = start(0, 1)
  const world = makeWorld()
  remove(
    s,
    s.buildings.find((b) => b.x === 24 && b.y === 20),
  )
  const t = compute(s)
  const disconnected = s.buildings.filter((b) => !t.online(b))
  assert.equal(disconnected.length, 5)
  for (const b of disconnected) {
    assert.deepEqual(route(s, t, world, b), { list: [pole(24, 20)], cost: 2000, error: '' })
  }
  const b = disconnected[0]
  build(s, world, b, route(s, t, world, b))
  assert.equal(compute(s).offline, 0)
})

test('a route can span multiple isolated wire networks and start on a planned pole', () => {
  const s = campus(pole(3, 0), site('substation', 4, 0), pole(7, 0), pole(8, 0))
  const world = fields()
  world[pos(2, 0)].ground = 'road'
  world[pos(6, 0)].ground = 'trees'
  world[pos(9, 0)].ground = 'trees'
  const b = pole(9, 0)
  const t = compute(s)
  s.cash = 0
  const before = structuredClone({ s, world, b, taken: t.taken, live: t.live })
  const plan = route(s, t, world, b)
  assert.deepEqual(plan, { list: [pole(2, 0), pole(6, 0)], cost: 5500, error: '' })
  assert.deepEqual({ s, world, b, taken: t.taken, live: t.live }, before)
  s.cash = 9000
  build(s, world, b, plan)
  assert.equal(s.cash, 0)
})

test('the least expensive detour can require more poles than a straight line through trees', () => {
  const world = fields()
  const b = site('cooling', 6, 0)
  const s = campus()
  for (let x = 2; x <= 6; x++) {
    world[pos(x, 0)].ground = 'trees'
    world[pos(x, 1)].ground = 'road'
  }
  const viaRoad = route(s, compute(s), world, b)
  assert.equal(viaRoad.cost, 10000)
  assert.equal(viaRoad.list.length, 5)
  assert.ok(viaRoad.list.every((p) => p.y === 1))
  s.cleared = [2, 3, 4, 5]
  const straight = route(s, compute(s), world, b)
  assert.equal(straight.cost, 8000)
  assert.equal(straight.list.length, 4)
  build(s, world, b, straight)
})

test('live consumers, diagonal contact, row ends and protected terrain cannot carry a line', () => {
  const world = fields()
  const s = campus(site('cooling', 2, 0))
  const t = compute(s)
  assert.ok(t.live[pos(2, 0)])
  for (const ground of ['river', 'bridge', 'field', 'lot']) {
    world[pos(2, 1)].ground = ground
    for (const b of [pole(3, 0), pole(2, 2), pole(N - 1, 0), site('hall', N - 1, 1)]) {
      const plan = route(s, t, world, b)
      assert.ok(plan.error)
      assert.deepEqual(plan.list, [])
      assert.equal(plan.cost, 0)
    }
  }
})

test('seeded routes reconnect planned and existing sites on all four county maps', () => {
  const kinds = ['battery', 'hall', 'solar', 'wind', 'substation', 'office', 'line']
  for (let county = 0; county < 4; county++) {
    const world = makeWorld(county)
    let solved = 0
    for (let seed = 0; seed < 80; seed++) {
      const s = start(county, seed)
      s.cash = 10000000
      const t = compute(s)
      const x = Math.floor(random(seed * 2) * N)
      const y = Math.floor(random(seed * 2 + 1) * N)
      const b = site(kinds[seed % kinds.length], x, y)
      if (quote(s, t, world, b).error) continue
      const plan = route(s, t, world, b)
      assert.equal(place(s, t, world, b), '')
      assert.deepEqual(route(s, compute(s), world, b), plan)
      if (plan.error) continue
      build(s, world, b, plan)
      solved++
    }
    assert.ok(solved > 10, 'too few connections on map ' + county)
  }
})

test('minimum costs match independent repeated relaxation on 120 random districts', () => {
  const size = 8
  const destination = site('office', 7, 7)
  const terrain = ['trees', 'meadow', 'road', 'lot', 'field', 'river', 'meadow']
  for (let seed = 0; seed < 120; seed++) {
    const world = fields()
    const s = campus()
    const price = []
    const distance = Array(size * size).fill(Infinity)
    for (let i = 0; i < distance.length; i++) {
      const x = i % size,
        y = Math.floor(i / size)
      const g = terrain[Math.floor(random(seed * 64 + i) * terrain.length)]
      world[pos(x, y)].ground = g
      if (x < 2 && y < 2) distance[i] = 0
      price.push(g === 'trees' ? 3500 : g === 'meadow' || g === 'road' ? 2000 : Infinity)
    }
    price[63] = 0
    world[pos(7, 7)].ground = 'meadow'
    let changed = true
    while (changed) {
      changed = false
      for (let i = 0; i < distance.length; i++) {
        const best =
          Math.min(
            distance[i - size] ?? Infinity,
            distance[i + size] ?? Infinity,
            i % size ? distance[i - 1] : Infinity,
            i % size === size - 1 ? Infinity : distance[i + 1],
          ) + price[i]
        if (best < distance[i]) {
          distance[i] = best
          changed = true
        }
      }
    }
    const plan = route(s, compute(s), world, destination)
    assert.equal(plan.error ? Infinity : plan.cost, distance.at(-1), 'seed ' + seed)
  }
})
