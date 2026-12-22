// Run node scripts/dispatch.mjs [URL]. Set SMOKE_SCREENSHOTS to save the key screens.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { chromium } from 'playwright'

const url = process.argv[2] || 'http://localhost:5328'
const images = process.env.SMOKE_SCREENSHOTS
// Center of an empty two-by-two site at (26, 25), several poles from a live feeder.
const devices = [
  { name: 'desktop', width: 1440, height: 900, touch: false, site: { x: 760, y: 602 } },
  { name: 'phone', width: 390, height: 844, touch: true, site: { x: 220, y: 517 } },
]

async function dispatch(browser, { name, width, height, touch, site }) {
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
    deviceScaleFactor: touch ? 2 : 1,
  })
  page.setDefaultTimeout(4500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  const press = (target, options) => (touch ? target.tap(options) : target.click(options))
  const game = page.locator('#game')
  const dialog = page.getByRole('dialog')
  const control = (key, root = game) => root.locator(`[data-a="${key}"]`)
  const hud = (key) => press(control(key))
  const act = (key) => press(control(key, dialog))
  const close = () => press(dialog.getByRole('button', { name: 'Close', exact: true }))
  const plot = () => press(page.locator('#map'), { position: site })
  const cash = () => control('finance', page.locator('header')).innerText()
  const capacity = async (value) => assert.match(await control('capacity').innerText(), value)
  const date = async (value) => assert.match(await page.locator('#date').innerText(), value)
  const phone = control('phone')

  async function capture(label) {
    if (!images) return
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: join(images, name + '-dispatch-' + label + '.png') })
  }
  async function proposeHall() {
    await hud('tool:hall')
    await plot()
    const quote = control('build:wire', dialog)
    await quote.waitFor()
    return quote.innerText()
  }
  async function ledger() {
    await hud('news')
    const value = async (label) => dialog.locator('.row').filter({ hasText: label }).locator('b').innerText()
    assert.equal(await value(/rush jobs delivered/i), '1')
    assert.equal(await value(/failed rush jobs/i), '0')
    assert.match(await value(/double jobs/i), /1\s*\/\s*3/)
    await close()
  }

  try {
    // Only the browser clock is simulated. All changes go through the public controls.
    await page.clock.install({ time: new Date('2026-01-01T10:00:00Z') })
    await page.clock.pauseAt(new Date('2026-01-01T10:00:02Z'))
    await page.goto(url)
    await hud('speed:0')
    const openingCash = await cash()
    await capacity(/1,000/)
    const quote = await proposeHall()
    await capture('route')
    await act('build:wire')
    await capacity(/2,000/)
    await plot()
    assert.match(await dialog.innerText(), /\bConnected.*Level 1/i)
    assert.equal(await control('connect', dialog).count(), 0)
    await close()
    await hud('undo')
    await capacity(/1,000/)
    assert.equal(await cash(), openingCash)
    // An identical connection quote confirms undo removed the poles with the building.
    assert.equal(await proposeHall(), quote)
    await close()
    await press(control('tool:select', game.locator('.tools')))

    // Reserve 250 GPUs in the lab. Only overdrive can cover double the opening job.
    await press(control('research', game.locator('nav')))
    await act('study:0')
    await close()
    await hud('speed:3')
    await page.clock.runFor(950)
    assert.equal(await phone.count(), 0)
    await page.clock.runFor(250)
    await hud('speed:0')
    await date(/^Jan 1[2-4],/)
    await hud('phone')
    await control('take:single', dialog).waitFor()
    const terms = await control('take:double', dialog).innerText()
    assert.match(terms, /250 short/i)
    const promised = terms.match(/\$[\d,]+/)?.[0]
    assert.ok(promised, 'Double job needs a stated payout')
    await capture('offer')
    await act('take:double')
    await capture('short')
    assert.match(await dialog.innerText(), /750\s*\/\s*1,000/)
    await act('drive')
    assert.match(await dialog.innerText(), /1,000\s*\/\s*1,000/)
    await capture('ready')
    await act('month')
    await page.clock.runFor(3500)
    await date(/^Feb 1,/)
    await capacity(/1,000/)
    await hud('phone')
    assert.match(await dialog.innerText(), /1\s*\/\s*3/)
    assert.ok((await dialog.innerText()).includes(promised), 'Receipt must match the accepted payout')
    await capture('receipt')
    await act('hang')
    assert.equal(await phone.count(), 0)
    await ledger()

    // The following offer should expire without a payment, penalty or second stamp.
    await hud('speed:3')
    await page.clock.runFor(1400)
    await hud('phone')
    await control('take:double', dialog).waitFor()
    await close()
    await page.clock.runFor(3000)
    // An unanswered call slows time. The player can still override the clock.
    assert.equal(await phone.count(), 1)
    await hud('speed:3')
    await page.clock.runFor(2250)
    await hud('speed:0')
    await date(/^Mar /)
    assert.equal(await phone.count(), 0)
    await ledger()

    // Reconnect an existing site, then fit a power-saving kit at level three.
    await proposeHall()
    await act('build:alone')
    await capacity(/1,000/)
    await plot()
    await act('connect')
    await capacity(/2,000/)
    for (let level = 1; level < 3; level++) {
      await plot()
      await act('upgrade')
    }
    await plot()
    await act('kit:efficient')
    await plot()
    await dialog
      .getByText(/Installed/i)
      .first()
      .waitFor()
    assert.equal(await control('kit:efficient', dialog).count(), 0)
    await capture('kit')
    await close()
    assert.deepEqual(errors, [])
    console.log(`PASS ${name} • automatic wiring, undo, rush, overdrive, receipt, expiry, retrofit`)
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
  for (const device of devices) await dispatch(browser, device)
} finally {
  await browser.close()
}
