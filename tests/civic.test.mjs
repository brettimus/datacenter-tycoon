import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildPad,
  flights,
  launch,
  launchBlock,
  lot,
  padLine,
  padPrice,
  pave,
  pavingPrice,
  preserveLots,
} from '../src/civic.ts'
import { events } from '../src/press.ts'
import { earn } from '../src/records.ts'
import { route } from '../src/routing.ts'
import { ring } from '../src/rush.ts'
import { compute, place, quote, remove, resolve, scenarios, settle, start, upgrade } from '../src/sim.ts'
import { lotIndex, lotTiles, makeWorld, pos } from '../src/world.ts'

const pole = (x, y) => ({ kind: 'line', level: 1, x, y })
const find = (s, kind) => s.buildings.find((b) => b.kind === kind)

test('a dark hall earns no ribbon and the last flight earns one even after a power cut', () => {
  const s = start(0, 10)
  const world = makeWorld(0)
  const records = { times: [], ribbons: [] }
  s.cash = 2000000
  assert.equal(pave(s, false), '')
  const site = lot(s, 'cemetery')
  assert.equal(place(s, compute(s), world, site), '')
  assert.deepEqual(earn(records, s, compute(s)), [])
  const line = route(s, compute(s), world, site)
  for (const b of line.list) assert.equal(place(s, compute(s), world, b), '')
  assert.deepEqual(earn(records, s, compute(s)), ['Graveyard shift'])
  assert.equal(buildPad(s, world, true), '')
  for (const month of [0, 2, 4]) {
    s.month = month
    assert.deepEqual(earn(records, s, compute(s)), [])
    assert.equal(launch(s), '')
  }
  assert.equal(remove(s, find(s, 'line')), '')
  assert.deepEqual(earn(records, s, compute(s)), ['Three flights up'])
  assert.deepEqual(earn(records, s, compute(s)), [])
  assert.equal(buildPad(s, world, false, true), '')
  assert.equal(compute(s).padLive, true)
})

test('cutting the feeder cannot shrink a rush quote in the first month of orbital service', () => {
  const s = start(0, 10)
  s.day = 12
  assert.equal(buildPad(s, makeWorld(), false), '')
  assert.equal(launch(s), '')
  const cut = structuredClone(s)
  assert.equal(remove(cut, find(cut, 'line')), '')
  assert.equal(ring(s, compute(s)), true)
  assert.equal(ring(cut, compute(cut)), true)
  assert.deepEqual(s.call, cut.call)
})

function blocked(s, act) {
  const snapshot = structuredClone(s)
  const error = act()
  assert.ok(error)
  assert.deepEqual(s, snapshot, 'A refused project must leave cash, land, approval and the log intact')
  return error
}

function grounded(s) {
  const reason = launchBlock(s, compute(s))
  assert.equal(
    blocked(s, () => launch(s)),
    reason,
  )
}

for (const [county, sc] of scenarios.entries()) {
  const world = makeWorld(county)
  test(sc.name + ' reserves both lots until the town permits a change of use', () => {
    const s = start(county, 10)
    const t = compute(s)
    assert.equal(t.parking, 0)
    assert.equal(t.spaceCost, 0)
    for (const kind of ['cemetery', 'playground']) {
      const tiles = world.filter((tile) => tile.civic === kind)
      assert.equal(tiles.length, 4)
      assert.deepEqual(
        tiles.map(({ x, y }) => pos(x, y)),
        lotTiles(lotIndex(s.actions, kind)),
      )
      for (const { x, y } of tiles) assert.ok(quote(s, t, world, pole(x, y)).error)
      blocked(s, () => place(s, t, world, lot(s, kind)))
    }

    const memorial = county % 2 === 1
    const cost = memorial ? 88000 : 40000
    assert.equal(pavingPrice(memorial), cost)
    s.cash = cost - 1
    blocked(s, () => pave(s, memorial))
    s.cash++
    assert.equal(pave(s, memorial), '')
    assert.equal(s.cash, 0)
    assert.equal(s.approval, sc.approval - (memorial ? 4 : 14))
    assert.equal(s.actions.paved, memorial ? 2 : 1)
    assert.equal(compute(s).parking, 4000)
    s.cash = sc.cash
    blocked(s, () => pave(s, !memorial))
    const site = lot(s, 'cemetery')
    const line = pole(site.x + 1, site.y + 1)
    assert.equal(place(s, compute(s), world, line), '')
    assert.equal(compute(s).parking, 3000)
    blocked(s, () => place(s, compute(s), world, site))
    const loaded = JSON.parse(JSON.stringify(s))
    preserveLots(loaded)
    assert.deepEqual(lot(loaded, 'cemetery'), site)
    assert.equal(compute(loaded).parking, 3000)
    assert.equal(remove(s, line), '')
    assert.equal(compute(s).parking, 4000)
    assert.equal(place(s, compute(s), world, site), '')
    assert.equal(compute(s).parking, 0)
    assert.equal(remove(s, site), '')
    assert.equal(compute(s).parking, 4000)
  })

  test(sc.name + ' buys the quoted route and repairs only the missing pole', () => {
    const s = start(county, 10)
    const swings = county % 2 === 0
    const t = compute(s)
    const plan = padLine(s, t, world)
    assert.equal(plan.error, '')
    assert.equal(plan.cost, 8000)
    assert.equal(plan.list.length, 4)
    assert.equal(padPrice(swings), swings ? 200000 : 140000)
    blocked(s, () => buildPad(s, world, swings, true))
    s.cash = plan.cost + padPrice(swings) - 1
    blocked(s, () => buildPad(s, world, swings))
    s.cash++
    assert.equal(buildPad(s, world, swings), '')
    assert.equal(s.cash, 0)
    assert.equal(s.actions.pad, swings ? 2 : 1)
    const approval = sc.approval - (swings ? 1 : 10)
    assert.equal(s.approval, approval)
    const live = compute(s)
    assert.equal(live.padLive, true)
    assert.equal(live.load, t.load + 2)
    assert.equal(live.upkeep, t.upkeep + 4 * 50)
    assert.equal(live.spaceCost, 1500)
    assert.equal(live.power, t.power + 2 * (county === 2 ? 1410 : 1050))
    assert.deepEqual(s.buildings.slice(-4), plan.list)
    s.cash = sc.cash
    blocked(s, () => buildPad(s, world, !swings))
    blocked(s, () => buildPad(s, world, !swings, true))
    const site = lot(s, 'playground')
    blocked(s, () => place(s, live, world, pole(site.x, site.y)))
    const cut = s.buildings.at(-2)
    assert.equal(remove(s, cut), '')
    const dark = compute(s)
    assert.equal(dark.padLive, false)
    assert.equal(dark.load, t.load)
    assert.equal(dark.spaceCost, 1500)
    grounded(s)
    assert.deepEqual(padLine(s, dark, world), { list: [cut], cost: 2000, error: '' })
    s.cash = 1999
    blocked(s, () => buildPad(s, world, !swings, true))
    s.cash++
    assert.equal(buildPad(s, world, !swings, true), '')
    assert.equal(s.cash, 0)
    assert.equal(s.approval, approval)
    assert.equal(s.actions.pad, swings ? 2 : 1)
    assert.equal(compute(s).padLive, true)
    assert.equal(compute(s).net, live.net)
  })

  test(sc.name + ' keeps legacy lines and relocates both municipal lots exactly once', () => {
    const s = start(county, 10)
    // Bottom row of each future lot, as built before the county reserved them.
    const lines = [pole(34, 31), pole(29, 24)]
    s.buildings.push(...lines)
    const before = structuredClone(s.buildings)
    preserveLots(s)
    assert.deepEqual(s.buildings, before)
    const moved = makeWorld(county, s.actions)
    const tiles = moved.filter((tile) => tile.civic)
    assert.equal(tiles.length, 8)
    for (const { x, y } of lines) assert.ok(!moved[pos(x, y)].civic)
    assert.equal(buildPad(s, moved, false), '')
    assert.equal(compute(s).padLive, true)
    assert.equal(pave(s, false), '')
    const site = lot(s, 'cemetery')
    assert.equal(place(s, compute(s), moved, { ...site, kind: 'park' }), '')
    for (const line of lines) assert.equal(remove(s, line), '')
    const loaded = JSON.parse(JSON.stringify(s))
    preserveLots(loaded)
    assert.deepEqual(loaded, s)
    assert.equal(compute(loaded).parking, 3000)
    assert.equal(compute(loaded).padLive, true)
  })
}

test('Plot 14 offers the same paving deal once, then leaves the quarterly deck', () => {
  const index = events.findIndex((e) => e.title === 'Plot 14')
  const s = start(0, 10)
  const manual = structuredClone(s)
  assert.equal(pave(manual, false), '')
  s.event = index
  assert.ok(resolve(s, 3))
  assert.equal(s.cash, manual.cash)
  assert.equal(s.approval, manual.approval)
  assert.equal(compute(s).parking, 4000)
  blocked(s, () => pave(s, true))
  s.agenda = [index]
  s.month = 2
  settle(s)
  assert.ok(s.event >= 0 && s.event !== index)
  assert.ok(!s.agenda.includes(index))
})

test('the pad needs a valid route but does not charge for poles already installed', () => {
  const s = start(0, 10)
  const world = makeWorld(0)
  const closed = world.map((tile) => ({ ...tile, ground: 'lot' }))
  assert.ok(padLine(s, compute(s), closed).error)
  blocked(s, () => buildPad(s, closed, false))
  for (const line of padLine(s, compute(s), world).list) {
    assert.equal(place(s, compute(s), world, line), '')
    assert.ok(compute(s).online(line))
  }
  assert.deepEqual(padLine(s, compute(s), world), { list: [], cost: 0, error: '' })
  s.cash = padPrice(false)
  assert.equal(buildPad(s, world, false), '')
  assert.equal(s.cash, 0)
  assert.equal(compute(s).padLive, true)
})

test('the launchpad is an end load and can launch at the exact power limit', () => {
  const s = start(0, 10)
  const world = makeWorld(0)
  assert.equal(buildPad(s, world, false), '')
  const site = lot(s, 'playground')
  const beyond = pole(site.x + 2, site.y)
  assert.equal(place(s, compute(s), world, beyond), '')
  s.quota = 9
  const t = compute(s)
  assert.equal(t.padLive, true)
  assert.equal(t.online(beyond), false)
  assert.equal(t.load, t.available)
  assert.equal(launch(s), '')
})

test('Dry Fork grid cuts prevent launch until the isolation system restores enough power', () => {
  const s = start(1, 10)
  grounded(s)
  assert.equal(buildPad(s, makeWorld(1), false), '')
  s.weather = 3
  const t = compute(s)
  assert.equal(t.available, 4)
  assert.equal(t.load, 9)
  grounded(s)
  s.policies.push('island')
  assert.equal(compute(s).available, 12)
  s.cash = flights[0].price - 1
  grounded(s)
  s.cash++
  assert.equal(launch(s), '')
  assert.equal(s.cash, 0)
})

test('flights cost the listed price, take two months to turn around and stop at three modules', () => {
  const s = start(3, 10)
  assert.equal(buildPad(s, makeWorld(3), true), '')
  assert.deepEqual(
    flights.map((f) => f.price),
    [195000, 270000, 350000],
  )
  for (const [i, f] of flights.entries()) {
    const cash = s.cash
    assert.equal(launch(s), '')
    assert.equal(s.cash, cash - f.price)
    assert.equal(s.actions.nextFlight, s.month + 2)
    const t = compute(s)
    assert.equal(t.orbital, (i + 1) * 1500)
    assert.equal(t.spaceCost, 1500 + (i + 1) * 12000)
    assert.equal(t.load, 9)
    grounded(s)
    settle(s)
    grounded(s)
    settle(s)
    if (s.event >= 0) resolve(s, 0)
  }
  grounded(s)
})

test('month close books parking as revenue and subtracts pad and orbit fees exactly once', () => {
  const s = start(2, 10)
  const before = compute(s)
  assert.equal(pave(s, true), '')
  assert.equal(buildPad(s, makeWorld(2), true), '')
  assert.equal(launch(s), '')
  const t = compute(s)
  const cash = s.cash
  const net = before.net + 4000 + 1500 * 31 - 13500 - 4 * 50 - 2 * 1410
  assert.equal(t.net, net)
  settle(s)
  assert.equal(s.earned, 4000 + 2500 * 31)
  assert.equal(s.fees, 0)
  assert.equal(s.cash, cash + net)
  assert.deepEqual(s.history, [{ cash: s.cash, net, gpus: 2500 }])
})

test('orbit survives a cooling or grid failure and contributes to jobs without earning ground bonuses', () => {
  const s = start(3, 10)
  assert.equal(buildPad(s, makeWorld(3), false), '')
  assert.equal(launch(s), '')
  s.policies.push('loops')
  s.overdrive = true
  const boosted = compute(s)
  assert.equal(boosted.groundGPUs, 1250)
  assert.equal(boosted.gpus, 2750)
  assert.equal(boosted.heating, 1500)
  assert.equal(boosted.overtime, 6000)
  assert.equal(remove(s, find(s, 'cooling')), '')
  assert.equal(compute(s).gpus, 1500)
  assert.equal(remove(s, find(s, 'line')), '')
  s.orders = [{ id: 1, client: 0, qty: 500, rate: 44, risk: 0, left: 1, good: 3 }]
  s.study = { index: 0, months: 0 }
  s.rush = { client: 0, qty: 500, double: false }
  const t = compute(s)
  assert.equal(t.padLive, false)
  assert.equal(t.spaceCost, 13500)
  assert.equal(t.groundGPUs, 0)
  assert.equal(t.heating, 0)
  assert.equal(t.overtime, 0)
  assert.equal(t.gpus, 1500)
  assert.deepEqual(t.delivery, [500])
  assert.equal(t.research, 250)
  assert.equal(t.rushUnits, 500)
  assert.equal(t.free, 250)
  settle(s)
  assert.equal(s.completed, 1)
  assert.equal(s.study.months, 1)
  assert.equal(s.earned, 500 * 44 + 500 * 60 + 250 * 31)
})

test('the December charter vote counts orbital capacity and still requires local support', () => {
  const s = start(0, 10)
  s.cash = 2000000
  s.quota = 60
  s.approval = 90
  s.completed = scenarios[0].orders
  const world = makeWorld(0)
  assert.equal(buildPad(s, world, true), '')
  for (const kind of ['hall', 'hall', 'substation', 'cooling']) assert.equal(upgrade(s, find(s, kind)), '')
  assert.equal(place(s, compute(s), world, { kind: 'hall', level: 1, x: 21, y: 23 }), '')
  assert.equal(compute(s).groundGPUs, 4000)
  for (const month of [7, 9]) {
    s.month = month
    assert.equal(launch(s), '')
  }
  s.month = 11
  const short = structuredClone(s)
  settle(short)
  assert.equal(short.history[0].gpus, 7000)
  assert.equal(short.won, false)
  assert.equal(launch(s), '')
  const unpopular = structuredClone(s)
  unpopular.approval = 50
  settle(unpopular)
  assert.equal(unpopular.won, false)
  assert.equal(unpopular.quota, 56)
  settle(s)
  assert.equal(s.history[0].gpus, 8500)
  assert.equal(s.won, true)
  assert.equal(s.quota, 64)
})
