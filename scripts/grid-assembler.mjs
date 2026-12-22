// Folded WebAssembly text to binary, restricted to the grid solver's integer subset.
function requireForm(ok, message) {
  if (!ok) throw new SyntaxError(message)
}

function parse(text) {
  const root = []
  const stack = [root]
  for (const token of text.replace(/;;[^\n]*/g, '').match(/[()]|[^\s()]+/g) ?? []) {
    if (token === '(') {
      const node = []
      stack.at(-1).push(node)
      stack.push(node)
    } else if (token === ')') {
      requireForm(stack.length > 1, 'Unexpected closing parenthesis')
      stack.pop()
    } else stack.at(-1).push(token)
  }
  requireForm(stack.length === 1, 'Unclosed parenthesis')
  requireForm(root.length === 1 && root[0][0] === 'module', 'Expected one module')
  return root[0].slice(1)
}

// Unsigned LEB128 for lengths and indices. Signed LEB128 for i32/i64 literals.
function unsigned(n) {
  const bytes = []
  while (n >= 128) {
    bytes.push((n & 127) | 128)
    n >>>= 7
  }
  return [...bytes, n]
}

function literal(bits, value) {
  requireForm(typeof value === 'string' && /^(?:-?\d+|0x[\da-fA-F]+)$/.test(value), 'Invalid integer')
  let n = BigInt(value)
  requireForm(n >= -(1n << BigInt(bits - 1)) && n < 1n << BigInt(bits), 'Integer out of range')
  n = BigInt.asIntN(bits, n)
  const bytes = []
  while (n < -64n || n > 63n) {
    bytes.push(Number(n & 127n) | 128)
    n >>= 7n
  }
  return [...bytes, Number(n & 127n)]
}

const vector = (items) => [...unsigned(items.length), ...items.flat()]
const section = (id, items) => (items.length ? [id, ...vector(vector(items))] : [])
const named = (name) => typeof name === 'string' && /^\$[\w.-]+$/.test(name)

function define(table, name, index) {
  requireForm(named(name), 'Expected a $name')
  requireForm(!table.has(name), 'Duplicate name ' + name)
  table.set(name, index)
}

function lookup(table, name) {
  requireForm(table.has(name), 'Unknown name ' + name)
  return table.get(name)
}

function type(name) {
  requireForm(name === 'i32' || name === 'i64', 'Unsupported type ' + name)
  return name === 'i32' ? 0x7f : 0x7e
}

// Each entry lists the number of input expressions followed by the instruction bytes.
// Memory arguments are alignment exponents and byte offsets.
const ops = new Map(
  Object.entries({
    'i32.add': [2, 0x6a],
    'i32.sub': [2, 0x6b],
    'i32.rem_u': [2, 0x70],
    'i32.and': [2, 0x71],
    'i32.shl': [2, 0x74],
    'i32.eq': [2, 0x46],
    'i32.lt_u': [2, 0x49],
    'i32.le_u': [2, 0x4d],
    'i32.ge_u': [2, 0x4f],
    'i64.eqz': [1, 0x50],
    'i64.and': [2, 0x83],
    'i64.xor': [2, 0x85],
    'i64.shr_u': [2, 0x88],
    'i32.load8_u': [1, 0x2d, 0, 0],
    'i32.load': [1, 0x28, 2, 0],
    'i32.store8': [2, 0x3a, 0, 0],
    'i32.store': [2, 0x36, 2, 0],
    'memory.fill': [3, 0xfc, 0x0b, 0],
  }),
)

function constant(op, args) {
  requireForm(args.length === 1, 'Expected one literal for ' + op)
  return op === 'i32.const' ? [0x41, ...literal(32, args[0])] : [0x42, ...literal(64, args[0])]
}

function body(fn, functions, globals, names) {
  function emit(node, labels) {
    requireForm(Array.isArray(node), 'Expected a folded instruction')
    const [op, ...args] = node
    const seq = (nodes, scope) => nodes.flatMap((child) => emit(child, scope))
    // A folded instruction evaluates its operands in source order before the opcode.
    function emitOp(count, ...bytes) {
      requireForm(args.length === count, 'Wrong operand count for ' + op)
      return [...seq(args, labels), ...bytes]
    }
    if (ops.has(op)) return emitOp(...ops.get(op))
    switch (op) {
      case 'i32.const':
      case 'i64.const':
        return constant(op, args)
      case 'i64.load':
        requireForm(args.shift() === 'align=1', 'Expected i64.load align=1')
        return emitOp(1, 0x29, 0, 0)
      case 'local.get':
        return emitOp(0, 0x20, ...unsigned(lookup(fn.locals, args.shift())))
      case 'local.set':
        return emitOp(1, 0x21, ...unsigned(lookup(fn.locals, args.shift())))
      case 'global.get':
        return emitOp(0, 0x23, ...unsigned(lookup(globals, args.shift())))
      case 'global.set':
        return emitOp(1, 0x24, ...unsigned(lookup(globals, args.shift())))
      case 'call': {
        const id = lookup(names, args.shift())
        return emitOp(functions[id].arity, 0x10, ...unsigned(id))
      }
      case 'block':
      case 'loop': {
        const name = args.shift()
        requireForm(named(name), 'Expected named ' + op)
        return [op === 'block' ? 0x02 : 0x03, 0x40, ...seq(args, [name, ...labels]), 0x0b]
      }
      case 'br':
      case 'br_if': {
        const label = args.shift()
        const depth = labels.indexOf(label)
        requireForm(depth >= 0, 'Unknown label ' + label)
        return emitOp(op === 'br' ? 0 : 1, op === 'br' ? 0x0c : 0x0d, ...unsigned(depth))
      }
      case 'if': {
        const [condition, yes, no] = args
        requireForm(args.length <= 3 && yes?.[0] === 'then' && (!no || no[0] === 'else'), 'Invalid if')
        // An unnamed if also counts toward the branch depth.
        const scope = [null, ...labels]
        return [
          ...emit(condition, labels),
          0x04,
          0x40,
          ...seq(yes.slice(1), scope),
          ...(no ? [0x05, ...seq(no.slice(1), scope)] : []),
          0x0b,
        ]
      }
      default:
        throw new SyntaxError('Unsupported instruction ' + op)
    }
  }

  return vector([
    ...vector(fn.groups.map(([count, t]) => [...unsigned(count), t])),
    ...fn.code.flatMap((node) => emit(node, [])),
    0x0b,
  ])
}

export function assemble(text) {
  const types = [],
    functions = [],
    memories = [],
    globals = [],
    exports = []
  const signatures = new Map()
  const names = new Map(),
    globalNames = new Map()

  function expose(node, kind, index) {
    requireForm(
      node?.[0] === 'export' &&
        node.length === 2 &&
        typeof node[1] === 'string' &&
        /^"[\w.-]+"$/.test(node[1]),
      'Invalid export',
    )
    const bytes = [...new TextEncoder().encode(node[1].slice(1, -1))]
    exports.push([...vector(bytes), kind, ...unsigned(index)])
  }

  // Resolve declarations before code generation so calls can reference later functions.
  for (const field of parse(text)) {
    requireForm(Array.isArray(field), 'Expected a module field')
    const [op, ...args] = field
    if (op === 'memory') {
      requireForm(
        !memories.length &&
          args.length === 2 &&
          typeof args[1] === 'string' &&
          /^\d+$/.test(args[1]) &&
          +args[1] <= 65536,
        'Invalid memory',
      )
      expose(args[0], 2, 0)
      memories.push([0, ...unsigned(+args[1])])
    } else if (op === 'global') {
      const [name, mut, init] = args
      requireForm(
        args.length === 3 && mut?.[0] === 'mut' && mut.length === 2 && init?.[0] === mut[1] + '.const',
        'Invalid global',
      )
      define(globalNames, name, globals.length)
      globals.push([type(mut[1]), 1, ...constant(init[0], init.slice(1)), 0x0b])
    } else if (op === 'func') {
      if (named(args[0])) define(names, args.shift(), functions.length)
      if (args[0]?.[0] === 'export') expose(args.shift(), 0, functions.length)
      const params = [],
        groups = [],
        locals = new Map()
      while (args[0]?.[0] === 'param' || args[0]?.[0] === 'local') {
        const declaration = args.shift()
        const [kind, name, t] = declaration
        requireForm(
          declaration.length === 3 && (kind === 'local' || !groups.length),
          'Invalid local declaration',
        )
        define(locals, name, locals.size)
        const value = type(t)
        if (kind === 'param') params.push(value)
        else if (groups.at(-1)?.[1] === value) groups.at(-1)[0]++
        else groups.push([1, value])
      }
      const signature = params.join()
      if (!signatures.has(signature)) {
        signatures.set(signature, types.length)
        types.push([0x60, ...vector(params), 0])
      }
      functions.push({ id: signatures.get(signature), arity: params.length, locals, groups, code: args })
    } else throw new SyntaxError('Unsupported module field ' + op)
  }

  const bytes = Uint8Array.from([
    0,
    0x61,
    0x73,
    0x6d,
    1,
    0,
    0,
    0,
    ...section(1, types),
    ...section(
      3,
      functions.map((fn) => unsigned(fn.id)),
    ),
    ...section(5, memories),
    ...section(6, globals),
    ...section(7, exports),
    ...section(
      10,
      functions.map((fn) => body(fn, functions, globalNames, names)),
    ),
  ])
  requireForm(WebAssembly.validate(bytes), 'WebAssembly validation failed')
  return bytes
}
