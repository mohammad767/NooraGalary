/* global document, MouseEvent */
// Reuse a single tab, returning home from a reduced-motion seated visit each time.
import { doubleClickWork } from './double-click-work.mjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({
  viewport: { width: 1200, height: 800 },
  reducedMotion: 'reduce',
})
const base = process.env.MINI_ORIGIN ?? 'http://127.0.0.1:5181/'
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (e) => {
  if (e.type() === 'error') errors.push(e.text())
})
const button = (name) => page.getByRole('button', { name })
try {
  for (const style of ['modern', 'luxury', 'industrial', 'modern', '']) {
    const url = style ? base + '?sample=mini-' + style + '&stats=1&visit=1' : base
    await page.goto(url)
    if (!style) await page.locator('[data-gallery=main] a').first().click()
    await button('Start exploring').click()
    await page.locator('.gallery-crosshair').waitFor()
    const loaded = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .map((e) => new URL(e.name).pathname)
        .filter((n) => /\/mini\/(Modern|Industrial|Luxury)\.tsx|\/paintings\/.*\.webp/i.test(n)),
    )
    const styles = loaded.filter((n) => n.endsWith('.tsx'))
    assert.deepEqual(
      styles.map((n) => n.toLowerCase()),
      style ? ['/src/mini/' + style + '.tsx'] : [],
    )
    const images = [...new Set(loaded.filter((n) => n.endsWith('.webp')))]
    assert.equal(images.length, style ? 5 : 0)
    if (style) {
      const canvas = page.locator('canvas')
      const pose = () => canvas.evaluate((c) => JSON.parse(c.dataset.pose))
      assert.equal((await pose()).status, 'standing')
      await page.keyboard.down('w')
      await page.locator('[data-seat=available]').waitFor()
      await page.keyboard.up('w')
      await page.keyboard.press('f')
      await page.locator('[data-seat=seated]').waitFor()
      assert.equal((await pose()).y, 1.2)
      await page.evaluate(() => {
        document.dispatchEvent(new MouseEvent('mousemove', { movementX: -799, movementY: -70 }))
      })
      await doubleClickWork(page)
      await page.getByRole('heading', { name: 'Fields of Ochre' }).waitFor({ timeout: 5000 })
      await button('Close artwork information').click()
      await page.locator('[data-seat=seated]').waitFor()
    } else {
      assert.match(await page.getByTestId('gallery-location').innerText(), /Room 01/)
      assert.equal(await page.locator('.bench-action').count(), 0)
    }
    const context = await page.locator('canvas').evaluateHandle((c) => c.getContext('webgl2'))
    assert.equal(await context.evaluate((gl) => gl.isContextLost()), false)
    await page.keyboard.press('p')
    // A Home navigation destroys the JS handle. Check disposal in the same document first.
    await button('Browse collection').click()
    await page.locator('canvas').waitFor({ state: 'detached' })
    await page.waitForFunction((gl) => gl.isContextLost(), context, { timeout: 5000 })
    await context.dispose()
    await page.getByRole('button', { name: 'Home', exact: true }).click()
    await page.locator('#galleries').waitFor()
    assert.equal(await page.locator('canvas').count(), 0)
    console.log(
      'PASS',
      style || 'original',
      styles,
      images.length,
      'textures, WebGL released on exit',
    )
  }
  // Follow the actual menu, starting on an invalid sample and switching in one tab.
  for (const touch of [false, true]) {
    const tab = await browser.newPage({
      viewport: touch ? { width: 360, height: 740 } : { width: 1200, height: 800 },
      hasTouch: touch,
      isMobile: touch,
    })
    tab.on('pageerror', (error) => errors.push(error.message))
    tab.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    const menu = tab.getByRole('navigation', { name: 'Switch gallery' })
    const activate = (item) => (touch ? item.tap() : item.click())
    const press = (name) => activate(tab.getByRole('button', { name }))
    await tab.goto(base + '?sample=unknown&visit=1')
    await tab.getByRole('button', { name: 'Enter gallery' }).waitFor()
    assert.equal(await menu.locator('[aria-current]').innerText(), 'Main Gallery')
    for (const name of ['Mini Modern', 'Mini Luxury', 'Mini Industrial', 'Main Gallery']) {
      assert.equal(await menu.getByRole('link').count(), 3)
      const link = menu.getByRole('link', { name, exact: true })
      const expected =
        name === 'Main Gallery'
          ? '?visit=1'
          : '?sample=' + name.toLowerCase().replace(' ', '-') + '&visit=1'
      assert.equal(await link.getAttribute('href'), expected)
      await activate(link)
      await tab.waitForURL(new URL(expected, base).href)
      await press('Start exploring')
      await tab.locator('.gallery-crosshair').waitFor()
      const label = await tab.getByTestId('gallery-location').innerText()
      assert.ok(label.includes(name === 'Main Gallery' ? 'Room 01' : name), label)
      assert.equal(await tab.locator('.bench-action').count(), 0)
      if (touch) await press('Pause visit')
      else await tab.keyboard.press('p')
      await tab.getByRole('button', { name: 'Resume visit' }).waitFor()
      assert.equal(await menu.locator('[aria-current]').innerText(), name)
      assert.ok(await menu.evaluate((n) => n.scrollWidth <= n.clientWidth))
      console.log('PASS menu', touch ? 'touch' : 'mouse', label)
    }
    await tab.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
