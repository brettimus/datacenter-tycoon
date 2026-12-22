// Run node scripts/smoke.mjs [URL]. Set SMOKE_SCREENSHOTS to an output directory for PNGs.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { chromium } from 'playwright'

const url = process.argv[2] || 'http://localhost:5328'
const images = process.env.SMOKE_SCREENSHOTS

// These are the screen coordinates of the white cross on the opening two-tile plot.
// Always target its center so a one-tile error in the isometric hit test fails here.
const devices = [
  { name: 'desktop', width: 1440, height: 900, touch: false, cross: { x: 568, y: 378 } },
  { name: 'phone', width: 390, height: 844, touch: true, cross: { x: 100, y: 377 } },
]

async function play(browser, { name, width, height, touch, cross }) {
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: touch ? 'reduce' : 'no-preference',
  })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })

  const dialog = page.getByRole('dialog')
  const button = (name) => page.getByRole('button', { name, exact: true })
  const press = (target, options) => (touch ? target.tap(options) : target.click(options))
  const click = (name) => press(button(name))
  const action = (id) => press(dialog.locator(`[data-a="${id}"]`))
  const plot = () => press(page.getByLabel('Isometric county map'), { position: cross })
  const visible = (locator) => locator.waitFor({ state: 'visible' })
  const checkHud = async (gpus, cash) => {
    await visible(button('GPUs online ' + gpus))
    await visible(button('Cash $' + cash))
  }
  async function capture(label) {
    await page.clock.runFor(64)
    if (images) {
      await page.evaluate(() => document.fonts.ready)
      // Let the real compositor present the last frame of the simulated clock.
      await page.waitForTimeout(70)
      await page.screenshot({ path: join(images, name + '-' + label + '.png') })
    }
  }

  try {
    // Freeze the wall clock before loading. Run the game's actual animation frames
    // for the quarterly events. No editing the save or calling simulation functions.
    await page.clock.install({ time: new Date('2026-01-01T10:00:00Z') })
    await page.clock.pauseAt(new Date('2026-01-01T10:00:02Z'))
    await page.goto(url)
    await page.evaluate(() => window.dispatchEvent(new Event('resize')))
    const firstFrame = await page.locator('#map').evaluate((canvas) => {
      const ctx = canvas.getContext('2d')
      return new Set(new Uint32Array(ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer)).size
    })
    assert.ok(firstFrame > 100, 'The map should be visible before the clock runs')
    await click('Pause')
    await checkHud('1,000', '480,000')
    await capture('opening')
    await click('Game menu')
    await action('night')
    await action('audio')
    await action('music')
    await action('resume')
    await capture('night')
    await click('Game menu')
    await action('night')
    await action('audio')
    await action('music')
    await action('awards')
    await visible(dialog.getByText('Blue ribbons'))
    await click('Close')

    if (touch) await click('Data hall')
    else {
      await press(page.locator('[data-a="mission"]'))
      await action('suggest')
    }
    await visible(page.getByRole('button', { name: 'Data hall', pressed: true }))
    await capture('build')
    await plot()
    await checkHud('2,000', '380,000')
    await press(page.locator('[data-a="undo"]'))
    await checkHud('1,000', '480,000')
    await click('Data hall')
    await plot()
    await checkHud('2,000', '380,000')
    await visible(button('Power 13 / 20 MW'))

    await click('Contracts')
    await capture('offers')
    await action('sign:0')
    await visible(dialog.getByRole('heading', { name: 'Under contract' }))
    await visible(dialog.getByText('500 / 2,000', { exact: true }))
    await click('Close')
    await checkHud('2,000', '395,000')
    await click('Game menu')
    await action('save')

    await plot()
    await visible(dialog.getByText('Plot 21, 23'))
    await visible(dialog.getByRole('heading', { name: /Connected.*Level 1/ }))
    await action('upgrade')
    await plot()
    await visible(dialog.getByRole('heading', { name: /Connected.*Level 2/ }))
    await action('remove')
    await checkHud('1,000', '403,750')

    if (!touch) {
      // Drag three poles out from the live feeder. Remove the middle pole, then repair it.
      await click('Power line')
      await page.mouse.move(952, 410)
      await page.mouse.down()
      await page.mouse.move(1080, 474, { steps: 6 })
      await page.mouse.up()
      await click('Select')
      await checkHud('1,000', '397,750')
      await page.mouse.click(1016, 442)
      await visible(dialog.getByText('Plot 26, 21'))
      await action('remove')
      await page.mouse.click(1080, 474)
      await visible(dialog.getByRole('heading', { name: /Disconnected/ }))
      await click('Close')
      await click('Power line')
      await page.mouse.click(1016, 442)
      await click('Select')
      await page.mouse.click(1080, 474)
      await visible(dialog.getByRole('heading', { name: /Connected/ }))
      await click('Close')
    }

    await click('Game menu')
    await action('new')
    await action('start:1')
    await checkHud('1,000', '365,000')
    await capture('dry')
    await click('Game menu')
    await action('new')
    await action('start:2')
    await checkHud('1,000', '515,000')
    await capture('iron')
    await click('Game menu')
    await action('new')
    await action('start:3')
    await checkHud('1,000', '10,000,000')
    await click('Game menu')
    await action('load')
    await checkHud('2,000', '395,000')
    await page.reload()
    await click('Pause')
    await checkHud('2,000', '395,000')
    await click('Contracts')
    await visible(dialog.getByRole('heading', { name: 'Under contract' }))
    await click('Close')

    await click('Finances')
    await action('borrow')
    await action('repay')
    assert.ok(await dialog.locator('[data-a="repay"]').isDisabled())
    await click('Close')
    await checkHud('2,000', '395,000')
    await click('Politics')
    await action('enact:0')
    assert.ok(await dialog.locator('[data-a="enact:0"]').isDisabled())
    await click('Close')
    await checkHud('2,000', '310,000')
    await press(page.locator('header [data-a="grid"]'))
    await visible(dialog.getByText('36 MW', { exact: true }).first())
    await action('power')
    await capture('grid')
    await click('Show plots')
    await click('Normal view')
    await click('Research')
    await action('study:0')
    await visible(dialog.getByText('In progress'))
    await click('Close')
    await checkHud('2,000', '272,000')

    // Opt into uninterrupted fast-forward to test a whole year. The
    // dispatch test covers automatic slowing when answering calls.
    await click('Game menu')
    await action('slowcalls')
    await action('resume')
    await press(page.locator('[data-a="speed:3"]'))
    for (const [month, title] of [
      ['Apr 1, 1998', 'The Junction Ledger'],
      ['Jul 1, 1998', 'Business desk'],
      ['Oct 1, 1998', 'From Washington'],
      ['Jan 1, 1999', null],
    ]) {
      // A client can default between elections. Read the invoice before proceeding.
      for (let quarterMonth = 0; quarterMonth < 3; quarterMonth++) {
        await page.clock.runFor(3060)
        if (await dialog.getByRole('heading', { name: 'Unpaid invoices' }).isVisible())
          await click('Continue')
      }
      await visible(dialog)
      if (title) await visible(dialog.getByRole('heading', { name: title }))
      assert.equal(await page.locator('#date').textContent(), month)
      if (month === 'Apr 1, 1998') {
        if (!touch) await page.keyboard.press('Escape')
        await capture('hearing')
      }
      await action('choice:1')
      await visible(dialog.getByRole('heading', { name: 'County bulletin' }))
      await click('Continue')
    }
    await click('Pause')
    await press(page.locator('[data-a="news"]'))
    await visible(dialog.getByText(/county vote/i).first())
    await capture('ledger')
    await click('Close')
    await click('Research')
    await visible(dialog.getByText('✓ In service').first())
    await click('Close')
    assert.deepEqual(errors, [])
    console.log(
      `PASS ${name} ${width}×${height} • construction, contracts, saves, banking, politics and annual vote`,
    )
  } catch (error) {
    if (images) await page.screenshot({ path: join(images, name + '-failure.png') }).catch(() => {})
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
  for (const device of devices) await play(browser, device)
} finally {
  await browser.close()
}
