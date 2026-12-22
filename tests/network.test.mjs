import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { connect, connectReference, networkBackend } from '../src/network.ts'

const cwd = new URL('../', import.meta.url)

test('the checked-in assembly is current and actually runs', () => {
  execFileSync(process.execPath, ['scripts/assemble.mjs', '--check'], { cwd })
  assert.equal(networkBackend, 'wasm')
})

test('a browser policy can block assembly without disconnecting loads', async t => {
  t.mock.method(WebAssembly, 'Module', function () { throw new Error('Wasm is blocked') })
  const fallback = await import('../src/network.ts?blocked')
  assert.equal(fallback.networkBackend, 'js')
  assert.deepEqual([...fallback.connect(Uint8Array.of(2, 1, 3, 1), 4)], [1, 1, 1, 0])
})

for (const solver of [connectReference, connect]) {
  test(solver.name + ' handles junctions, rings, isolated loads, and several feeds', () => {
    const cells = Uint8Array.of(
      2, 1, 1, 3, 1, 1,
      1, 3, 1, 0, 0, 0,
      1, 1, 1, 3, 3, 2,
      3, 0, 0, 0, 1, 3,
    )
    const original = cells.slice()
    const result = solver(cells, 6)
    assert.deepEqual(cells, original)
    assert.deepEqual([...result], [
      1, 1, 1, 1, 0, 0,
      1, 1, 1, 0, 0, 0,
      1, 1, 1, 1, 1, 1,
      1, 0, 0, 0, 0, 1,
    ])
  })

  test(solver.name + ' never wraps, bridges diagonals or feeds through consumers', () => {
    const cells = Uint8Array.of(0, 2, 1, 0)
    assert.deepEqual([...solver(cells, 2)], [0, 1, 0, 0])
    for (const width of [1, 7]) {
      const row = Uint8Array.of(3, 2, 3, 1, 99, 2, 1)
      assert.deepEqual([...solver(row, width)], [1, 1, 1, 0, 0, 1, 1])
    }
  })

  test(solver.name + ' validates geometry', () => {
    assert.equal(solver(new Uint8Array(0), 4).length, 0)
    for (const width of [-1, 0, 2.5, 3, NaN, Infinity]) {
      assert.throws(() => solver(new Uint8Array(4), width), RangeError)
    }
  })
}

test('repeated solves retain earlier results and reset all state after memory growth', () => {
  const snapshot = connect(Uint8Array.of(2, 1, 3), 3)
  const cells = new Uint8Array(513 * 513).fill(1)
  cells[cells.length - 1] = 2
  assert.ok(connect(cells, 513).every(x => x === 1))
  assert.ok(connect(cells.fill(2), 513).every(x => x === 1))
  assert.ok(connect(cells.fill(1), 513).every(x => x === 0))
  assert.deepEqual([...connect(Uint8Array.of(3, 3, 3), 1)], [0, 0, 0])
  assert.deepEqual([...snapshot], [1, 1, 1])
})

test('all 4096 possible maps of 3 by 2 match the JS solver', () => {
  for (let n = 0; n < 4096; n++) {
    const cells = Uint8Array.from({ length: 6 }, (_, i) => (n >>> (i * 2)) & 3)
    assert.deepEqual(connect(cells, 3), connectReference(cells, 3))
  }
})

test('seeded mixed-density maps, including unaligned rows and short tails', () => {
  let seed = 0x7d000132
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
  for (let k = 0; k < 1000; k++) {
    const width = 1 + Math.floor(random() * 43)
    const cells = new Uint8Array(width * (1 + Math.floor(random() * 63)))
    const density = random()
    for (let i = 0; i < cells.length; i++) {
      if (random() < density) cells[i] = 1
      if (random() < 0.1) cells[i] = 3
      if (random() < 0.02) cells[i] = 2
    }
    assert.deepEqual(connect(cells, width), connectReference(cells, width), 'map ' + k)
  }
})
