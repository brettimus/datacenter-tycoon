// Follow the guide through the first lab project without entering the menus.
// Include the short phone layouts that can lose whole rows of construction tools.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const url = process.argv[2] || 'http://localhost:5328'
const sizes = [
  [320, 568],
  [360, 640],
  [375, 667],
  [390, 844],
  [667, 375],
  [768, 1024],
  [920, 574],
  [1280, 720],
  [1440, 900],
]
const browser = await chromium.launch()
try {
  for (const [width, height] of sizes) {
    const touch = width < 1000
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: 'reduce',
    })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(4500)
    async function press(locator) {
      await (touch ? locator.tap() : locator.click())
    }
    const action = (a, root = 'dialog') => press(p.locator(root + ` [data-a="${a}"]`))
    const guide = (a) => action(a, 'aside')
    try {
      await p.goto(url)
      await action('speed:0', '#game')
      await p.evaluate(() => document.fonts.ready)
      const tools = await p.locator('.tools button').evaluateAll((nodes) =>
        nodes.map((b) => {
          const r = b.getBoundingClientRect()
          return {
            visible:
              r.x >= -1 &&
              r.y >= 0 &&
              r.right <= innerWidth + 1 &&
              r.bottom <= innerHeight + 1 &&
              document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('button') === b,
            label: getComputedStyle(b.querySelector('span')).display !== 'none',
          }
        }),
      )
      assert.equal(tools.length, 12)
      assert.ok(
        tools.every((t) => t.visible),
        'A tool is hidden',
      )
      if (width <= 390)
        assert.ok(
          tools.every((t) => t.label),
          'A phone tool is missing its label',
        )
      await guide('suggest:hall')
      await guide('atmarker')
      await guide('contracts')
      const sign = p.locator('dialog [data-a="sign:0"]')
      if (height >= 640 && width <= 390)
        assert.ok(
          await sign.evaluate(
            (b) => b.getBoundingClientRect().bottom <= b.closest('.page').getBoundingClientRect().bottom + 1,
          ),
          'First signature is below the fold',
        )
      await press(sign)
      await action('close')
      await guide('suggest:solar')
      await guide('atmarker')
      await guide('inspect:cooling')
      assert.match(await p.locator('dialog').innerText(), /\+2,000 GPUs/)
      await action('upgrade')
      await guide('inspect:substation')
      await action('upgrade')
      await guide('research')
      await action('study:0')
      await action('close')
      assert.match(await p.locator('aside').innerText(), /Go up a floor/)
      if (height > 610) assert.match(await p.locator('aside').innerText(), /4,000/)
      assert.deepEqual(errors, [])
      console.log('PASS', width + '×' + height, '• tools, placement, first signature, cooling, power and lab')
    } catch (e) {
      console.error(width, height, errors)
      throw e
    } finally {
      await p.close()
    }
  }
} finally {
  await browser.close()
}
