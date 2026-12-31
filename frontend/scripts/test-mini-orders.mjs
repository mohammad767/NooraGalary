import { doubleClickWork } from './double-click-work.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
const base = process.env.MINI_ORIGIN ?? 'http://127.0.0.1:8190/'
const folder = process.env.MINI_OUTPUT ?? 'mini-review.local/orders'
const phase = process.argv[2] ?? 'before'
await mkdir(folder, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.setDefaultTimeout(18000)
  for (const name of phase === 'active'
    ? ['C']
    : phase === 'expired'
      ? ['B']
      : ['A', 'B', 'demo']) {
    const url =
      base + (name === 'demo' ? '?sample=mini-luxury' : '?exhibition=lab-' + name.toLowerCase())
    const titles =
      name === 'demo'
        ? ['Red Solstice', 'Fields of Ochre', 'Blue Distance', 'Breakwater', 'Olive Valley']
        : Array.from({ length: name === 'B' ? 2 : 5 }, (_, i) => name + ' study ' + (i + 1))
    if (name === 'A' && phase !== 'before') titles[0] = 'A revised'
    await page.goto(url)
    await page.getByRole('button', { name: 'Browse collection' }).click()
    await page.locator('.collection-card').first().waitFor()
    assert.deepEqual(await page.locator('.collection-card__title').allTextContents(), titles)
    for (const img of await page.locator('.collection-card img').all()) {
      await img.scrollIntoViewIfNeeded()
      await img.evaluate((el) => el.decode())
    }
    assert.equal(await page.locator('.collection-card img').count(), titles.length)
    await page.screenshot({ path: folder + '/' + phase + name + '-2d.jpg', fullPage: true })
    await page.goto(url + '&visit=1')
    await page.getByRole('button', { name: 'Start exploring' }).click()
    await page.locator('.gallery-crosshair').waitFor()
    assert.ok(
      (await page.locator('.visit-hud').innerText()).includes('0 / ' + titles.length + ' viewed'),
    )
    await page.waitForTimeout(500)
    await page.screenshot({ path: folder + '/' + phase + name + '-3d.jpg' })
    await page.keyboard.down('w')
    await page.locator('[data-seat=available]').waitFor()
    await page.keyboard.up('w')
    await page.keyboard.press('f')
    await page.locator('[data-seat=seated]').waitFor()
    await doubleClickWork(page)
    await page.getByRole('heading', { name: titles[0] }).waitFor()
    console.log('PASS', phase, name, titles.length, titles[0])
  }
  for (const id of [
    '',
    'not-found',
    'noora-gallery',
    'lab-a&sample=mini-modern',
    'lab-a&exhibition=lab-b',
    'layout-mini-luxury-v1',
    ...(phase === 'expired' ? ['lab-c'] : []),
  ]) {
    await page.goto(base + '?exhibition=' + id + '&visit=1')
    await page.locator('.catalog-gate [role=alert]').waitFor()
    assert.equal(
      await page.locator('canvas,.collection-card,.landing__frame,.catalog-preview-choice').count(),
      0,
    )
  }
  assert.deepEqual(errors, [])
  console.log('PASS unavailable links')
} finally {
  await browser.close()
}
