import { gridBytes } from './grid-bytes.ts'

type GridModule = {
  memory: WebAssembly.Memory
  connect(size: number, width: number): void
}

function initGrid(): GridModule | undefined {
  try {
    const module = new WebAssembly.Module(gridBytes)
    return new WebAssembly.Instance(module).exports as GridModule
  } catch {
    // Older browsers and strict Content Security Policies can disable Wasm.
    return undefined
  }
}

const grid = initGrid()
let scratch = grid && new Uint8Array(grid.memory.buffer)
export const networkBackend = grid ? 'wasm' : 'js'

function checkSize(size: number, width: number) {
  if (!Number.isSafeInteger(width) || width < 1 || size % width !== 0) {
    throw new RangeError('Grid width must be a positive integer that divides the cell count.')
  }
}

/**
 * Mark grid-connected tiles in row-major order. Orthogonal links only.
 * 0 = empty, 1 = conductor, 2 = source, 3 = end load. Other values block.
 * Each result is an independent snapshot. The input stays intact.
 */
export function connect(cells: Uint8Array, width: number): Uint8Array {
  const size = cells.length
  // The Wasm module uses 32-bit addresses for two byte arrays and a u32 queue.
  const bytes = size * 6 + 3
  if (!grid || !scratch || bytes >= 2 ** 32) return connectReference(cells, width)
  checkSize(size, width)
  if (bytes > scratch.length) {
    const pages = Math.ceil((bytes - scratch.length) / 65536)
    grid.memory.grow(pages)
    scratch = new Uint8Array(grid.memory.buffer)
  }
  scratch.set(cells)
  grid.connect(size, width)
  return scratch.slice(size, size * 2)
}

/** Portable implementation and correctness oracle for the assembly version. */
export function connectReference(cells: Uint8Array, width: number): Uint8Array {
  checkSize(cells.length, width)
  const reached = new Uint8Array(cells.length)
  const queue = new Uint32Array(cells.length)
  let tail = 0

  for (let i = 0; i < cells.length; i++) {
    if (cells[i] === 2) {
      reached[i] = 1
      queue[tail++] = i
    }
  }

  function visit(i: number) {
    if (reached[i]) return
    if (cells[i] === 1) queue[tail++] = i
    else if (cells[i] !== 3) return
    reached[i] = 1
  }

  for (let head = 0; head < tail; head++) {
    const i = queue[head]
    if (i % width > 0) visit(i - 1)
    if (i % width < width - 1) visit(i + 1)
    if (i >= width) visit(i - width)
    if (i + width < cells.length) visit(i + width)
  }
  return reached
}
