import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import wabt from 'wabt'
import { assemble } from '../scripts/grid-assembler.mjs'
import { gridBytes } from '../src/grid-bytes.ts'

// Only the tests use an external assembler. Compare actual modules byte for byte.
const reference = await wabt()
function compare(text) {
  const bytes = assemble(text)
  const module = reference.parseWat('fixture.wat', text)
  try {
    module.resolveNames()
    module.validate()
    assert.deepEqual(bytes, Uint8Array.from(module.toBinary({}).buffer))
  } finally {
    module.destroy()
  }
  return bytes
}

test('the grid kernel is identical to both the WABT build and the shipped bytes', async () => {
  const text = await readFile(new URL('../src/grid.wat', import.meta.url), 'utf8')
  assert.deepEqual(compare(text), gridBytes)
})

test('forward calls, shadowed branch labels and grouped local declarations', () => {
  const bytes = compare(`(module
    (memory (export "ram") 1)
    (func (export "write") (param $x i32)
      (local $a i32) (local $b i32) (local $c i64) (local $d i32)
      (block $exit
        (block $exit
          (if (local.get $x) (then (br $exit)))
          (br $exit))
        (call $save (local.get $x))))
    (func $save (param $n i32)
      (i32.store (i32.const 0) (local.get $n))))`)
  const instance = new WebAssembly.Instance(new WebAssembly.Module(bytes))
  instance.exports.write(456)
  assert.equal(new DataView(instance.exports.ram.buffer).getInt32(0, true), 456)
})

test('signed LEB128 boundaries and large function, type and index encodings', () => {
  const constants = [-2147483648, -8193, -8192, -65, -64, -1, 0, 63, 64, 8191, 8192, '0xffffffff']
  const params = Array.from({ length: 130 }, (_, i) => '(param $p' + i + ' i32)')
  const funcs = Array.from({ length: 130 }, (_, i) => '(func $f' + i + ')')
  compare(`(module
    (global $big (mut i64) (i64.const -9223372036854775808))
    ${funcs.join('\n')}
    (func (export "test") ${params.join(' ')}
      (call $f129)
      (global.set $big (i64.const 0xffffffffffffffff))
      ${constants.map((n) => '(local.set $p129 (i32.const ' + n + '))').join('\n')}))`)
})

test('malformed or unsupported source fails before byte emission', () => {
  for (const [source, error] of [
    ['(module', /Unclosed/],
    ['(module))', /Unexpected/],
    ['(module) (module)', /one module/],
    ['(module (table 1 funcref))', /Unsupported module field/],
    ['(module (memory (export "ram") 65537))', /Invalid memory/],
    ['(module (func $f) (func $f))', /Duplicate name/],
    ['(module (func (param $x i32) (local $x i32)))', /Duplicate name/],
    ['(module (func (param $x f32)))', /Unsupported type/],
    ['(module (func (call $unknown)))', /Unknown name/],
    ['(module (func (br $unknown)))', /Unknown label/],
    ['(module (func i32.const 1))', /folded instruction/],
    ['(module (func (i32.pow)))', /Unsupported instruction/],
    ['(module (func (i32.add (i32.const 1))))', /operand count/],
    ['(module (func (i32.const nope)))', /Invalid integer/],
    ['(module (func (i32.const 4294967296)))', /out of range/],
    ['(module (func (i64.const -9223372036854775809)))', /out of range/],
    ['(module (func (if (i32.const 1) (else))))', /Invalid if/],
  ])
    assert.throws(() => assemble(source), error, source)
})

test('WebAssembly validation rejects a well-formed assignment of the wrong type', () => {
  assert.throws(
    () => assemble('(module (func (local $x i32) (local.set $x (i64.const 7))))'),
    /validation failed/,
  )
})
