// Run node scripts/projects.mjs [URL]. Set SMOKE_SCREENSHOTS to save the key screens.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { chromium } from 'playwright'

const url = process.argv[2] || 'http://localhost:5328'
const images = process.env.SMOKE_SCREENSHOTS

async function projects(browser, touch) {
  const name = touch ? 'phone' : 'desktop'
  const page = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: touch ? 2 : 1,
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: touch ? 'reduce' : 'no-preference',
  })
  page.setDefaultTimeout(4500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  const press = (target) => (touch ? target.tap() : target.click())
  const game = page.locator('#game')
  const dialog = page.getByRole('dialog')
  const control = (key) => dialog.locator(`[data-a="${key}"]`)
  const act = (key) => press(control(key))
  const hud = (key) => press(game.locator(`[data-a="${key}"]`))
  const close = () => press(dialog.locator('.bar [data-a="close"]'))
  const tag = () => press(game.locator('.site-tag'))
  const stats = () => game.locator('header').innerText()
  const number = (n) => n.toLocaleString('en-US')
  const capacity = async (n) =>
    assert.equal(await game.locator('header [data-a="capacity"] strong').innerText(), number(n))
  async function capture(label) {
    if (!images) return
    await page.clock.runFor(64)
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: join(images, name + '-projects-' + label + '.png') })
  }
  async function open(key) {
    await press(game.locator('.projects[data-a="projects"]'))
    await act(key)
  }
  async function reload() {
    const saved = await stats()
    await page.reload()
    await hud('speed:0')
    assert.equal(await stats(), saved, 'Reload must restore funds, power, GPUs and approval')
  }
  async function orbit(n) {
    const canvas = dialog.locator('#orbit')
    await canvas.waitFor()
    assert.match(await canvas.getAttribute('aria-label'), new RegExp(n + ' module'))
    assert.ok((await dialog.locator('.orbit').innerText()).includes(number(n * 1500) + ' GPUs'))
    const colors = await canvas.evaluate((el) => {
      const frame = el.getContext('2d').getImageData(0, 0, el.width, el.height)
      return new Set(new Uint32Array(frame.data.buffer)).size
    })
    assert.ok(colors > 30, 'Mission control should show the orbital scene')
  }
  async function launch(n, animate = false) {
    assert.ok(await control('launch').isEnabled(), 'Expected flight ' + n + ' clearance')
    await act('launch')
    const skip = page.locator('[data-a="skip"]')
    if (touch) assert.equal(await skip.count(), 0, 'Reduced motion should bypass the launch animation')
    else if (animate) {
      await skip.waitFor()
      await page.clock.runFor(1800)
      await capture('takeoff')
      await page.clock.runFor(2400)
    } else await press(skip)
    await orbit(n)
    await capture('orbit-' + n)
  }
  async function waitForRocket(modules) {
    for (const remaining of [2, 1]) {
      assert.ok(await control('launch').isDisabled())
      assert.match(await control('launch').innerText(), new RegExp(remaining + ' mo'))
      await act('month')
      await page.clock.runFor(3200)
      if (await control('choice:1').isVisible()) {
        await act('choice:1')
        await close()
      }
      await open('launchpad')
      await orbit(modules)
    }
  }

  try {
    await page.clock.install({ time: new Date('2026-01-01T10:00:00Z') })
    await page.clock.pauseAt(new Date('2026-01-01T10:00:02Z'))
    await page.goto(url)
    await hud('speed:0')

    // Undo must reverse both the launch fee and the capacity milestone.
    await open('launchpad')
    await act('pad:0')
    const before = await stats()
    await tag()
    await orbit(0)
    await launch(1, true)
    await close()
    await capacity(2500)
    await hud('undo')
    assert.equal(await stats(), before)
    await open('launchpad')
    await orbit(0)
    await launch(1)
    await close()
    await reload()
    await open('launchpad')
    await orbit(1)
    await waitForRocket(1)

    // The opening county needs financing for the next flight on this seed.
    assert.ok(await control('launch').isDisabled())
    await act('finance')
    await act('borrow')
    await close()
    await open('launchpad')
    await launch(2)
    await close()
    await capacity(4000)

    await press(page.getByRole('button', { name: 'Game menu', exact: true }))
    await act('new')
    await act('start:3')
    await hud('speed:0')
    const original = await stats()
    await open('cemetery')
    await capture('cemetery')
    await act('pave:0')
    await tag()
    await control('onlot').waitFor()
    await close()
    await hud('undo')
    assert.equal(await stats(), original)
    await open('cemetery')
    await act('pave:0')
    await reload()
    await open('cemetery')
    const meter = () =>
      dialog
        .locator('.row')
        .filter({ hasText: /meter revenue/i })
        .locator('b')
        .innerText()
    assert.match(await meter(), /\$4,000/)
    await act('onlot')
    await act('build:wire')
    await capacity(2000)
    await open('cemetery')
    assert.match(await meter(), /\$0/)
    assert.equal(await control('onlot').count(), 0, 'No room to build on a full lot')
    await close()
    await reload()
    await capacity(2000)
    await open('cemetery')
    assert.match(await meter(), /\$0/)
    await close()

    await open('launchpad')
    await act('pad:0')
    await tag()
    for (let n = 1; n <= 3; n++) {
      if (n > 1) await waitForRocket(n - 1)
      await launch(n)
    }
    assert.equal(await control('launch').count(), 0)
    await close()
    await capacity(6500)
    await reload()
    await open('launchpad')
    await orbit(3)
    assert.equal(await control('launch').count(), 0)
    assert.deepEqual(errors, [])
    console.log(`PASS ${name} • construction, launch, undo, save, financing, cooldown and all three modules`)
  } catch (error) {
    await capture('failure').catch(() => {})
    console.error(
      name,
      errors,
      await page
        .locator('body')
        .ariaSnapshot()
        .catch(() => ''),
    )
    throw error
  } finally {
    await page.close()
  }
}

const browser = await chromium.launch({
  args: process.env.SMOKE_RESOLVE ? ['--host-resolver-rules=' + process.env.SMOKE_RESOLVE] : [],
})
try {
  const results = await Promise.allSettled([projects(browser, false), projects(browser, true)])
  for (const result of results) if (result.status === 'rejected') throw result.reason
} finally {
  await browser.close()
}
