import assert from 'node:assert/strict'
import { connect, connectReference, networkBackend } from '../src/network.ts'

// Report medians of batch averages, including the copies at the Wasm boundary.
function measure(fn, cells, width) {
  const reps = Math.ceil(2_000_000 / cells.length)
  const batches = []
  let check = 0
  for (let batch = 0; batch < 9; batch++) {
    const start = performance.now()
    for (let i = 0; i < reps; i++) check += fn(cells, width)[0]
    if (batch > 1) batches.push(((performance.now() - start) * 1000) / reps)
  }
  assert.equal(check, reps * 9)
  return batches.sort((a, b) => a - b)[3]
}

console.log('Backend:', networkBackend, 'Runtime:', process.version, process.platform, process.arch)
const results = []
for (const size of [32, 96, 256]) {
  for (const dense of [false, true]) {
    const cells = new Uint8Array(size * size)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (dense || x % 12 === 0 || y % 12 === 0) cells[y * size + x] = 1
        else if (x % 12 === 1 && y % 2 === 1) cells[y * size + x] = 3
      }
    }
    cells[0] = 2
    assert.deepEqual(connect(cells, size), connectReference(cells, size))
    const js = measure(connectReference, cells, size)
    const actual = measure(connect, cells, size)
    results.push({
      side: size,
      layout: dense ? 'all wires' : 'streets',
      'reference µs': js.toFixed(2),
      'game µs': actual.toFixed(2),
      speedup: (js / actual).toFixed(2) + 'x',
    })
  }
}
console.table(results)
