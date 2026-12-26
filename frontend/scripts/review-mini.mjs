/* global document, MouseEvent, requestAnimationFrame */
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const base = process.env.MINI_ORIGIN ?? 'http://127.0.0.1:5181/'
const folder = 'mini-review.local'
await mkdir(folder, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const errors = []
async function visit(phone = false, study = '', direct = false) {
  const page = await browser.newPage(
    phone
      ? { viewport: { width: 412, height: 850 }, hasTouch: true, isMobile: true }
      : {
          viewport: study === 'plan' ? { width: 800, height: 1200 } : { width: 1200, height: 800 },
        },
  )
  page.on('pageerror', (err) => {
    errors.push(err.message)
    console.log(err.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.log(m.text().slice(0, 350))
    }
  })
  page.setDefaultTimeout(30000)
  const start = Date.now()
  await page.goto(
    base + '?sample=mini-modern&study=' + study + '&stats=1' + (direct ? '&visit=1' : ''),
  )
  if (!direct) await page.getByRole('button', { name: 'Enter gallery' }).click()
  const button = page.getByRole('button', { name: 'Start exploring' })
  try {
    await button.waitFor()
  } catch (e) {
    console.log(await page.locator('body').innerText())
    throw e
  }
  console.log('ready', study, Date.now() - start)
  if (phone) await button.tap()
  else await button.click()
  await page.locator('.gallery-crosshair').waitFor()
  console.log('controls', Date.now() - start)
  return page
}
async function capture(page, name) {
  const style = await page.addStyleTag({
    content:
      '.visit-hud,.visit-hint,.visit-controls-strip,.gallery-crosshair,.bench-action,.touch-actions,.touch-dpad{visibility:hidden!important}',
  })
  await page.waitForTimeout(650)
  await page.screenshot({ path: folder + '/' + name + '.png' })
  await style.evaluate((el) => el.remove())
}
const pose = (page) => page.locator('canvas').evaluate((c) => JSON.parse(c.dataset.pose))
const button = (page, name) => page.getByRole('button', { name })
async function turn(page, yaw, pitch = 0) {
  const p = await pose(page)
  await page.evaluate(
    ([x, y]) => document.dispatchEvent(new MouseEvent('mousemove', { movementX: x, movementY: y })),
    [Math.round((p.yaw - yaw) / 0.002), Math.round((p.pitch - pitch) / 0.002)],
  )
  await page.waitForFunction(
    (y) => Math.abs(JSON.parse(document.querySelector('canvas').dataset.pose).yaw - y) < 0.003,
    yaw,
    { timeout: 6000 },
  )
}
async function measure(page) {
  console.log(
    await page.locator('canvas').evaluate(async (c) => {
      const t = performance.now()
      let n = 0,
        calls = 0
      while (n < 30) {
        await new Promise((r) => requestAnimationFrame(r))
        n++
        calls += JSON.parse(c.dataset.pose).calls
      }
      return { fps: Math.round((n * 10000) / (performance.now() - t)) / 10, calls: calls / n }
    }),
  )
}
async function walk() {
  const page = await visit(false, '', true)
  const key = page.keyboard
  async function move(k, axis, sign, target) {
    await key.down(k)
    await page.waitForFunction(
      ([axis, sign, target]) =>
        JSON.parse(document.querySelector('canvas').dataset.pose)[axis] * sign >= target * sign,
      [axis, sign, target],
      { timeout: 8000 },
    )
    await key.up(k)
    await page.waitForTimeout(250)
    console.log(k, await pose(page))
  }
  const wait = async (s) => page.locator('[data-seat="' + s + '"]').waitFor({ timeout: 6000 })
  await measure(page)
  await key.press('f')
  await move('w', 'z', -1, 0.73)
  await wait('available')
  const start = await pose(page)
  assert.ok(start.z >= 0.58)
  // Turn away and press F in the same frame, while the old hint is visible.
  await page.evaluate(() => {
    document.dispatchEvent(new MouseEvent('mousemove', { movementX: 1571 }))
    globalThis.dispatchEvent(new globalThis.KeyboardEvent('keydown', { code: 'KeyF' }))
  })
  await page.waitForFunction(
    () => JSON.parse(document.querySelector('canvas').dataset.pose).status === 'standing',
    {},
    { timeout: 4000 },
  )
  await turn(page, 0)
  await wait('available')
  await key.press('f')
  await wait('sitting')
  await key.press('f')
  await key.press('p')
  await button(page, 'Resume visit').click()
  await wait('seated')
  await key.down('w')
  await page.waitForTimeout(650)
  await key.up('w')
  const sitting = await pose(page)
  assert.equal(sitting.y, 1.2)
  assert.equal(sitting.z, 0)
  console.log('seated', sitting)
  await key.press('e')
  await page.getByRole('heading', { name: 'Red Solstice' }).waitFor()
  await button(page, 'Close artwork information').click()
  await wait('seated')
  for (const degrees of [0, 90, 180, 270, 450, -450, 0]) {
    await turn(page, (degrees * Math.PI) / 180)
    if (degrees >= 0 && degrees < 360) await capture(page, 'Seat-' + degrees)
    assert.equal((await pose(page)).z, 0)
  }
  for (const [yaw, name] of [
    [1.598, 'Fields of Ochre'],
    [0.88, 'Blue Distance'],
    [-1.598, 'Breakwater'],
    [-0.88, 'Olive Valley'],
  ]) {
    await turn(page, yaw, 0.14)
    await key.press('e')
    await page.getByRole('heading', { name }).waitFor({ timeout: 5000 })
    await key.press('f')
    await button(page, 'Close artwork information').click()
    await wait('seated')
  }
  await turn(page, 0)
  await key.press('p')
  await button(page, 'Resume visit').click()
  await wait('seated')
  await key.press('f')
  await wait('available')
  assert.ok(Math.abs((await pose(page)).z - start.z) < 0.06)
  await move('d', 'x', 1, 1.65)
  await move('w', 'z', -1, -0.86)
  await move('a', 'x', -1, 0.47)
  await turn(page, Math.PI)
  await wait('available')
  await key.press('f')
  await wait('seated')
  await key.press('f')
  await wait('available')
  await key.press('f')
  await wait('sitting')
  await page.evaluate(() => globalThis.dispatchEvent(new globalThis.Event('blur')))
  await button(page, 'Exit to home').click()
  await button(page, 'Enter gallery').click()
  await button(page, 'Start exploring').click()
  await page.locator('.gallery-crosshair').waitFor()
  assert.ok((await pose(page)).z > 3.8)
  console.log('round trip ok', await pose(page))
  await page.close()
}
async function mobile() {
  const page = await visit(true)
  await measure(page)
  await page.screenshot({ path: folder + '/Mobile-Entry.png' })
  const session = await page.context().newCDPSession(page)
  const send = (type, x, y) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
    })
  const b = await button(page, 'Move forward').boundingBox()
  await send('touchStart', b.x + 10, b.y + 10)
  await page.locator('[data-seat="available"]').waitFor({ timeout: 8000 })
  await send('touchEnd')
  await button(page, 'Sit down').tap()
  await page.locator('[data-seat="seated"]').waitFor()
  await page.screenshot({ path: folder + '/Mobile.png' })
  await page.setViewportSize({ width: 850, height: 412 })
  await page.waitForTimeout(300)
  assert.equal((await pose(page)).status, 'seated')
  await page.setViewportSize({ width: 412, height: 850 })
  await button(page, 'Inspect artwork').tap()
  await page.getByRole('heading', { name: 'Red Solstice' }).waitFor()
  await button(page, 'Close artwork information').tap()
  await send('touchStart', 300, 420)
  await send('touchMove', 110, 420)
  await send('touchEnd')
  await page.waitForTimeout(650)
  console.log('mobile', await pose(page))
  assert.ok(Math.abs((await pose(page)).yaw) > 0.5)
  await button(page, 'Stand up').tap()
  await button(page, 'Move forward').waitFor()
  await button(page, 'Pause visit').tap()
  await button(page, 'Exit to home').tap()
  await page.goto(base)
  await page.getByText('24', { exact: true }).waitFor()
  await page.close()
}
try {
  console.log(browser.version())
  for (const [i, v] of ['entry', 'side', 'detail', 'low', 'plan', 'reverse'].entries()) {
    if (process.argv[2] && process.argv[2] !== v) continue
    const page = await visit(false, v)
    await capture(
      page,
      ['01-Entry', '02-Side', '03-Detail', '04-Ceiling-Floor', '05-Plan', '06-Reverse'][i],
    )
    await page.close()
  }
  if (!process.argv[2] || process.argv[2] === 'walk') await walk()
  if (!process.argv[2] || process.argv[2] === 'phone') await mobile()
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
