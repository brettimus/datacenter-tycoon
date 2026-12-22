import test from 'node:test'
import assert from 'node:assert/strict'
import { compute, daysInMonth, localize, resolve, settle, start } from '../src/sim.ts'
import { events } from '../src/press.ts'
import { earn } from '../src/records.ts'

test('the calendar has real months, including the century leap rule', () => {
  assert.equal(daysInMonth(1), 28)
  assert.equal(daysInMonth(25), 29)
  assert.equal(daysInMonth((2100 - 1998) * 12 + 1), 28)
  assert.equal(daysInMonth(11), 31)
  assert.equal(daysInMonth(3), 30)
})

test('200 quarterly meetings per map respect the calendar and county', () => {
  for (let county = 0; county < 4; county++) {
    const s = start(county, 107)
    s.extended = true
    for (let quarter = 1; quarter <= 200; quarter++) {
      for (let m = 0; m < 3; m++) settle(s)
      const e = events[s.event]
      assert.ok(e)
      if (e.counties) assert.ok(e.counties.includes(county))
      if (e.months) assert.ok(e.months.includes(s.month % 12))
      assert.ok(!localize(s, e.body).includes('{town}'))
      assert.ok(!resolve(s, 0).includes('{town}'))
    }
  }
})

test('later consequences survive a save and fire exactly once', () => {
  const s = start(0, 777)
  s.event = events.findIndex((e) => e.title === "The Mayor's Nephew")
  resolve(s, 0)
  const loaded = JSON.parse(JSON.stringify(s))
  assert.equal(loaded.quota, 27)
  for (let i = 0; i < 4; i++) settle(loaded)
  assert.equal(loaded.quota, 27)
  assert.ok(settle(loaded).some((v) => v.includes('Trent')))
  assert.equal(loaded.quota, 25)
  settle(loaded)
  assert.equal(loaded.quota, 25)
})

test('records exclude free play, award each ribbon once and retain the best time', () => {
  const r = { times: [], ribbons: [] }
  const s = start(3, 14)
  s.actions.streak = 12
  assert.deepEqual(earn(r, s, compute(s)), [])
  s.scenario = 1
  s.won = true
  s.month = 24
  assert.deepEqual(earn(r, s, compute(s)), ['Perfect attendance'])
  s.month = 36
  assert.deepEqual(earn(r, s, compute(s)), [])
  assert.equal(r.times[1], 24)
})

test('continuing after bankruptcy preserves the result and permits new hearings', () => {
  const s = start()
  s.cash = -250000
  settle(s)
  assert.ok(s.lost)
  s.extended = true
  settle(s)
  settle(s)
  assert.ok(s.event >= 0)
  assert.equal(s.won, false)
})
