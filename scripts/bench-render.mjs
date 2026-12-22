// Run node scripts/bench-render.mjs [samples per case]. See docs/performance.md.
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const samples = Number(process.argv[2] ?? 180)
if (!Number.isInteger(samples) || samples < 20) throw new Error('Use at least 20 samples.')
const warmup = 30
const cases = [
  { name: 'Desktop' },
  { name: 'Phone', phone: true },
  { name: 'Dense endgame', dense: true },
  { name: 'Overview', dense: true, overview: true },
]

// Playwright serializes this whole function into a fresh browser context per case.
async function measure({ samples, warmup, dense, overview }) {
  const { Scene } = await import('/src/scene.ts')
  const { start, compute, place, upgrade } = await import('/src/sim.ts')
  const canvas = document.querySelector('canvas')
  const scene = new Scene(canvas)
  const state = start(dense ? 3 : 0, 10)
  let stats = compute(state)
  if (dense) {
    scene.reset(state)
    // Use real prices, tree removal and terrain checks. Skip blocked sites.
    function build(kind, x, y) {
      if (!place(state, stats, scene.world, { kind, x, y, level: 1 })) stats = compute(state)
    }
    for (let y = 13; y <= 31; y++) build('line', 29, y)
    for (let y = 13; y <= 31; y += 3) {
      for (let x = 20; x <= 30; x++) build('line', x, y)
    }
    const large = ['hall', 'solar', 'hall', 'substation']
    const small = ['cooling', 'wind', 'park', 'office', 'battery']
    for (let y = 14; y <= 29; y += 3) {
      for (let x = 21; x < 29; x += 2) build(large[(x + y) % large.length], x, y)
    }
    for (let y = 14; y <= 30; y++) {
      for (let x = 21; x <= 30; x++) build(small[(x + y) % small.length], x, y)
    }
    for (const b of state.buildings) {
      if (['hall', 'cooling', 'substation'].includes(b.kind)) {
        for (let level = 2; level <= 3; level++) {
          const error = upgrade(state, b)
          if (error) throw new Error(error)
        }
      }
    }
    stats = compute(state)
    if (state.buildings.length < 100 || stats.gpus < 14000) throw new Error('Dense campus setup failed.')
    if (overview) scene.scale(-10)
  }

  const budget = 1000 / 60
  const paints = []
  let late = 0,
    previous
  for (let i = -warmup; i < samples; i++) {
    const timestamp = await new Promise(requestAnimationFrame)
    const begin = performance.now()
    scene.paint(state, stats, (i + warmup) * budget)
    const ms = performance.now() - begin
    if (i >= 0) {
      paints.push(ms)
      if (timestamp - previous > 1.5 * budget) late++
    }
    previous = timestamp
  }
  paints.sort((a, b) => a - b)
  return {
    viewport: innerWidth + '×' + innerHeight,
    canvas: canvas.width + '×' + canvas.height,
    zoom: scene.zoom,
    structures: state.buildings.length,
    GPUs: stats.gpus,
    'mean ms': +(paints.reduce((a, b) => a + b) / samples).toFixed(2),
    'p95 ms': +paints[Math.ceil(0.95 * samples) - 1].toFixed(2),
    '>16.67 ms': paints.filter((t) => t > budget).length,
    '>41 ms': paints.filter((t) => t > 41).length,
    'rAF gaps >25 ms': late,
  }
}

const server = await createServer({
  root: fileURLToPath(new URL('../', import.meta.url)),
  configFile: false,
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 5351, hmr: false, watch: null },
})
let browser
try {
  await server.listen()
  const url = server.resolvedUrls.local[0] + '__bench.html'
  browser = await chromium.launch()
  console.log('Headless Chromium', browser.version(), process.platform, process.arch, 'Node', process.version)
  console.log(warmup, 'warmups and', samples, 'timed Scene.paint calls per case')
  const results = []
  for (const test of cases) {
    const viewport = test.phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }
    const page = await browser.newPage({ viewport, isMobile: !!test.phone, hasTouch: !!test.phone })
    // Avoid starting the app's own animation loop or touching an existing save.
    await page.route(url, (route) =>
      route.fulfill({
        contentType: 'text/html',
        body:
          '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">' +
          '<canvas style="position:fixed;inset:0;width:100%;height:100%;image-rendering:pixelated"></canvas>',
      }),
    )
    await page.goto(url)
    results.push({ case: test.name, ...(await page.evaluate(measure, { ...test, samples, warmup })) })
    await page.close()
  }
  console.table(results)
  console.log('Budget columns count slow calls. Animation callback gaps do not measure displayed frames.')
} finally {
  await browser?.close()
  await server.close()
}
