/* global document, MouseEvent, requestAnimationFrame */
import { doubleClickWork } from './double-click-work.mjs'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const base = process.env.MINI_ORIGIN ?? 'http://127.0.0.1:5181/'
const sample = process.env.MINI_SAMPLE ?? 'mini-modern'
const mode = process.argv[2]
assert.match(sample, /^mini-(modern|luxury|industrial)$/)
const folder = process.env.MINI_OUTPUT ?? 'mini-review.local/' + sample
const style = sample.slice(5)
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
    base + '?sample=' + sample + '&study=' + study + '&stats=1' + (direct ? '&visit=1' : ''),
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
  page.entry = Date.now() - start
  console.log('controls', page.entry)
  const loaded = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .map((e) => e.name)
      .filter((n) => /\/mini\/(Modern|Industrial|Luxury)\.tsx/.test(n)),
  )
  assert.deepEqual(
    loaded.map((n) => new URL(n).pathname.toLowerCase()),
    ['/src/mini/' + style + '.tsx'],
  )
  await page.waitForFunction(() => !!document.querySelector('canvas')?.dataset.pose)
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
  await doubleClickWork(page)
  await page.getByRole('heading', { name: 'Red Solstice' }).waitFor()
  await button(page, 'Close artwork information').click()
  await wait('seated')
  for (const degrees of [0, 90, 180, 270, 450, -450, 0]) {
    await turn(page, (degrees * Math.PI) / 180)
    if (degrees >= 0 && degrees < 360) await capture(page, 'Seat-' + degrees)
    const q = await pose(page)
    assert.deepEqual([q.x, q.y, q.z], [sitting.x, 1.2, 0])
    console.log('mouse', degrees, q.x, q.y, q.z, q.yaw)
  }
  for (const [yaw, name] of [
    [1.598, 'Fields of Ochre'],
    [0.88, 'Blue Distance'],
    [-1.598, 'Breakwater'],
    [-0.88, 'Olive Valley'],
  ]) {
    await turn(page, yaw, 0.14)
    await doubleClickWork(page)
    await page.getByRole('heading', { name }).waitFor({ timeout: 5000 })
    await key.press('f')
    assert.equal((await pose(page)).status, 'seated', name)
    await button(page, 'Close artwork information').click()
    await page.locator('.gallery-crosshair').waitFor({ timeout: 6000 })
    await wait('seated')
    console.log('double-click inspected', name)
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
  const rear = await pose(page)
  assert.deepEqual([rear.y, rear.z], [1.2, 0])
  await key.press('f')
  await wait('available')
  // Return around the other end, completing the circuit.
  await turn(page, 0)
  await move('a', 'x', -1, -1.65)
  await move('s', 'z', 1, 0.82)
  await move('d', 'x', 1, -0.47)
  await wait('available')
  await key.press('f')
  await wait('sitting')
  await page.evaluate(() => globalThis.dispatchEvent(new globalThis.Event('blur')))
  await button(page, 'Exit to home').click()
  await button(page, 'Enter gallery').click()
  await button(page, 'Start exploring').click()
  await page.locator('.gallery-crosshair').waitFor()
  assert.ok((await pose(page)).z > 3.8)
  assert.equal((await pose(page)).status, 'standing')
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
  const tap = async (name) => button(page, name).tap()
  const wait = async (s) => page.locator('[data-seat="' + s + '"]').waitFor({ timeout: 8000 })
  async function move(direction, axis, sign, target) {
    const b = await button(page, 'Move ' + direction).boundingBox()
    assert.ok(b)
    await send('touchStart', b.x + b.width / 2, b.y + b.height / 2)
    await page.waitForFunction(
      ([axis, sign, target]) =>
        JSON.parse(document.querySelector('canvas').dataset.pose)[axis] * sign >= target * sign,
      [axis, sign, target],
      { timeout: 8000 },
    )
    await send('touchEnd')
    await page.waitForTimeout(300)
    console.log(direction, await pose(page))
  }
  const eye = async () => {
    const p = await pose(page)
    assert.deepEqual([p.x, p.y, p.z, p.status], [seatX, 1.2, 0, 'seated'])
    console.log('touch', p.x, p.y, p.z, p.yaw)
  }
  async function dragTo(yaw, check = true) {
    for (let tries = 0; tries < 16; tries++) {
      const start = await pose(page)
      const dx = Math.round(Math.max(-300, Math.min(300, (start.yaw - yaw) / 0.006)))
      if (Math.abs(dx) < 9) return
      const x = dx > 0 ? 52 : 352
      await send('touchStart', x, 395)
      await send('touchMove', x + dx, 395)
      await send('touchEnd')
      await page.waitForFunction(
        (y) => Math.abs(JSON.parse(document.querySelector('canvas').dataset.pose).yaw - y) > 0.025,
        start.yaw,
        { timeout: 3000 },
      )
      if (check) await eye()
    }
    assert.fail('drag did not reach requested heading')
  }
  await move('forward', 'z', -1, 0.93)
  await wait('available')
  const start = await pose(page)
  await tap('Sit down')
  await wait('seated')
  const seatX = (await pose(page)).x
  assert.ok(Math.abs(seatX - start.x * 0.55) < 0.01)
  await eye()
  await page.screenshot({ path: folder + '/Mobile-Seated.png' })
  await page.setViewportSize({ width: 850, height: 412 })
  await page.waitForTimeout(450)
  await eye()
  await page.screenshot({ path: folder + '/Landscape.png' })
  await page.setViewportSize({ width: 412, height: 850 })
  await page.waitForTimeout(450)
  await eye()
  for (const target of [Math.PI * 2.5, -Math.PI * 2.5, 0]) {
    await dragTo(target)
    assert.ok(Math.abs((await pose(page)).yaw - target) < 0.06)
  }
  for (const [yaw, name] of [
    [0, 'Red Solstice'],
    [1.598, 'Fields of Ochre'],
    [0.88, 'Blue Distance'],
    [-1.598, 'Breakwater'],
    [-0.88, 'Olive Valley'],
  ]) {
    await dragTo(yaw)
    await tap('Inspect artwork')
    await page.getByRole('heading', { name }).waitFor({ timeout: 5000 })
    await tap('Close artwork information')
    await wait('seated')
    await eye()
    console.log('inspected', name)
  }
  await dragTo(0)
  await tap('Pause visit')
  await tap('Resume visit')
  await wait('seated')
  await eye()
  await tap('Stand up')
  await wait('available')
  assert.ok(Math.abs((await pose(page)).z - start.z) < 0.06)
  await move('right', 'x', 1, 1.58)
  await move('forward', 'z', -1, -0.82)
  await move('left', 'x', -1, 0.45)
  await dragTo(Math.PI, false)
  await wait('available')
  const rear = await pose(page)
  await tap('Sit down')
  await wait('seated')
  const reverse = await pose(page)
  assert.deepEqual([reverse.y, reverse.z], [1.2, 0])
  await tap('Stand up')
  await wait('available')
  assert.ok(Math.abs((await pose(page)).z - rear.z) < 0.06)
  await tap('Pause visit')
  await tap('Exit to home')
  await tap('Enter gallery')
  await tap('Start exploring')
  await page.locator('.gallery-crosshair').waitFor()
  const back = await pose(page)
  assert.ok(back.z > 3.8 && back.status === 'standing' && Math.abs(back.yaw) < 0.01)
  await tap('Pause visit')
  await tap('Exit to home')
  for (const suffix of ['?sample=invalid&visit=1', '']) {
    await page.goto(base + suffix)
    await page.getByText('24', { exact: true }).waitFor()
    await page.getByText('06', { exact: true }).waitFor()
    assert.equal(await page.locator('canvas').count(), 0)
  }
  await page.close()
}
try {
  console.log(browser.version())
  if (mode === 'perf') {
    const results = []
    for (const phone of [false, true]) {
      for (let i = 0; i < 4; i++) {
        const page = await visit(phone, '', true)
        const entry = page.entry
        await page.waitForTimeout(3300)
        const stats = await page.locator('canvas').evaluate(async (c) => {
          const info = c.getContext('webgl2'),
            ext = info.getExtension('WEBGL_debug_renderer_info')
          const gpu = ext ? info.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown'
          const dpr = () => c.width / c.clientWidth
          const initialDpr = dpr()
          let calls = 0
          const start = performance.now()
          for (let n = 0; n < 60; n++) {
            await new Promise((r) => requestAnimationFrame(r))
            calls += JSON.parse(c.dataset.pose).calls
          }
          const ms = (performance.now() - start) / 60
          return {
            ms,
            fps: 1000 / ms,
            calls: calls / 60,
            initialDpr,
            dpr: dpr(),
            gpu,
            bytes: performance
              .getEntriesByType('resource')
              .filter((r) => r.name.includes('/src/mini/'))
              .reduce((n, r) => n + r.encodedBodySize, 0),
          }
        })
        console.log({ i, phone, entry, ...stats })
        if (i === 1)
          await page.screenshot({
            path: folder + '/Live-' + (phone ? 'touch' : 'desktop') + '.png',
          })
        await page.close()
        if (i) results.push({ i, phone, entry, ...stats })
        await (
          await import('node:fs/promises')
        ).writeFile(
          folder + '/perf.json',
          JSON.stringify({ browser: browser.version(), results }, null, 2),
        )
      }
    }
    assert.deepEqual(errors, [])
  }
  if (mode === 'fov') {
    for (const fov of [74, 70, 65, 60]) {
      await mkdir(folder + '/' + fov, { recursive: true })
      const p = await visit(false, 'entry&fov=' + fov, true)
      await capture(p, fov + '/01-Entry')
      await p.close()
    }
  }
  for (const [i, v] of ['entry', 'side', 'detail', 'low', 'plan', 'reverse'].entries()) {
    if (mode && mode !== 'views' && mode !== v) continue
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
