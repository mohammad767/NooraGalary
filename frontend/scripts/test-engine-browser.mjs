// Integration test against the actual production build, in a disposable browser
// and localhost server (no user session, account, API or external traffic).
import { readHeaders, watchPolicy } from './report-headers.mjs'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const html = await readFile(resolve(dist, 'index.html'), 'utf8')
const workerName = html.match(/noora-engine-worker" content="\/(engine-worker-[a-f0-9]+\.js)"/)?.[1]
assert.ok(workerName)
const source = await readFile(resolve(dist, workerName), 'utf8')
const release = JSON.parse(source.match(/const release = (\{[^\n]+\})\s*$/m)?.[1] ?? 'null')
const directModules = new Set(release.assets.map(({ url }) => url))
const allParts = new Set(release.assets.flatMap(({ parts }) => parts.map(({ url }) => url)))
const physics = release.assets.find(({ label }) => label === 'physics-engine')
assert.ok(physics.parts.length > 10)

const broken = physics.parts[0].url
const corrupted = physics.parts[1].url
const unavailable = physics.parts[2].url
const blocked = physics.parts[5].url
const attempts = new Map()
const requests = []
const stalledEntry = release.startup.parts[0].url
const delayedEntry = { calls: 0 }
const sample = release.samples[0]
let sampleAttempts = 0
let releaseStyle
const styleGate = new Promise((resolve) => {
  releaseStyle = resolve
})
let bootedBeforeStyle = false
const lazyStyle = release.resources.find(
  (r) => r.url.startsWith('/assets/GallerySwitcher-') && r.url.endsWith('.css'),
)
assert.ok(lazyStyle)
let styleRequests = 0
let failPersistently = false
let denyAllPieces = false
let simulateMissingPieces = false
let injectTransientErrors = true
let directRequests = 0
let mirrorMode = false
let mirrorRequests = 0
let mirrorOrigin

const mime = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
}

const headers = readHeaders(dist)
const server = createServer(async (req, res) => {
  for (const [name, value] of Object.entries(headers)) res.setHeader(name, value)
  const path = new URL(req.url, 'http://localhost').pathname
  requests.push(path)
  if (path === sample.parts[0].url && ++sampleAttempts === 1) {
    res.writeHead(503)
    return res.end()
  }
  if (path === '/' + workerName && !bootedBeforeStyle) {
    bootedBeforeStyle = true
    releaseStyle()
  }
  if (path.startsWith('/assets/index-') && path.endsWith('.css') && !bootedBeforeStyle) {
    await styleGate
  }
  if (simulateMissingPieces && path === stalledEntry) {
    res.writeHead(503)
    return res.end()
  }
  if (path === stalledEntry && ++delayedEntry.calls === 1) {
    // A socket that accepts the request and never sends the body.
    const timer = setTimeout(() => res.destroy(), 20000)
    res.once('close', () => clearTimeout(timer))
    return
  }
  if (path === lazyStyle.url && ++styleRequests === 1) {
    res.writeHead(503)
    return res.end()
  }
  if (path === '/api/v1/test' || path === '/admin/test') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    return res.end('{"original":true}')
  }
  if (directModules.has(path)) {
    directRequests++
    if (!simulateMissingPieces) {
      res.writeHead(503)
      return res.end('Direct module download intentionally unavailable')
    }
  }
  const normalized = resolve(dist, '.' + (path === '/' ? '/index.html' : path))
  if (!normalized.startsWith(dist.endsWith(sep) ? dist : dist + sep)) {
    res.writeHead(403)
    return res.end()
  }
  try {
    let bytes = await readFile(normalized)
    if (mirrorMode && path === '/' + workerName) {
      // Only the test server supplies a second localhost origin; production
      // requires a public HTTPS mirror and uses the same downloader functions.
      const mirrored = structuredClone(release)
      for (const asset of mirrored.assets)
        for (const part of asset.parts) part.mirror = mirrorOrigin + part.url
      bytes = Buffer.from(
        source.replace(/^const release = [^\n]+$/m, 'const release = ' + JSON.stringify(mirrored)),
      )
    }
    if (allParts.has(path)) {
      const count = (attempts.get(path) ?? 0) + 1
      attempts.set(path, count)
      if (simulateMissingPieces) {
        res.writeHead(404)
        return res.end('Injected previous-release fragment missing')
      }
      if (denyAllPieces || ((failPersistently || mirrorMode) && path === blocked)) {
        res.writeHead(503)
        return res.end('Injected persistent interruption')
      }
      if (injectTransientErrors && count === 1 && path === broken) {
        res.writeHead(200, {
          'Content-Type': 'application/javascript',
          'Content-Length': bytes.length,
          Connection: 'close',
        })
        res.write(bytes.subarray(0, Math.floor(bytes.length / 3)))
        return setTimeout(() => res.destroy(), 15)
      }
      if (injectTransientErrors && count === 1 && path === corrupted) {
        bytes = Buffer.from(bytes)
        bytes[0] ^= 0xff
      }
      if (injectTransientErrors && count === 1 && path === unavailable) {
        res.writeHead(503)
        return res.end('Injected one-off 503')
      }
    }
    res.writeHead(200, {
      'Content-Type': mime[extname(normalized)] ?? 'application/octet-stream',
      'Content-Length': bytes.length,
      // Force the repeat test to demonstrate CacheStorage, not HTTP-cache reuse.
      'Cache-Control': 'no-store',
    })
    res.end(bytes)
  } catch {
    res.writeHead(404)
    res.end()
  }
})

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const origin = 'http://127.0.0.1:' + server.address().port
const mirrorServer = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  if (!allParts.has(path)) {
    res.writeHead(404)
    return res.end()
  }
  mirrorRequests++
  const bytes = await readFile(resolve(dist, '.' + path))
  res.writeHead(200, {
    'Access-Control-Allow-Origin': origin,
    'Content-Type': 'application/javascript',
    'Content-Length': bytes.length,
  })
  res.end(bytes)
})
await new Promise((resolve) => mirrorServer.listen(0, '127.0.0.1', resolve))
mirrorOrigin = 'http://127.0.0.1:' + mirrorServer.address().port
let browser
try {
  browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--disable-dev-shm-usage',
      '--no-sandbox',
    ],
  })
  const context = await browser.newContext({
    serviceWorkers: 'allow',
    viewport: { width: 1280, height: 900 },
  })
  const page = await context.newPage()
  const checkDesktop = await watchPolicy(page)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  async function enter(target) {
    await target.locator('.home-hero a[data-enter]').click({ timeout: 30000 })
  }
  async function ready(target) {
    await target.getByRole('button', { name: 'Start exploring' }).waitFor({ timeout: 90000 })
    assert.equal(await target.locator('canvas').count(), 1)
    const webgl = await target.locator('canvas').evaluate((canvas) => {
      const gl = canvas.getContext('webgl2')
      return Boolean(gl && !gl.isContextLost() && canvas.width && canvas.height)
    })
    assert.equal(webgl, true, 'Actual 3D scene must have a live WebGL2 context')
  }

  await page.goto(origin, { timeout: 15000 })
  assert.ok(bootedBeforeStyle, 'Bootstrap must start without waiting for CSS')
  assert.equal(attempts.size, 0, 'Landing must not fetch any engine pieces')
  await page.locator('.startup-shell a[href="/dashboard/artist"]').waitFor({ timeout: 2500 })
  await page.locator('.home-hero a[data-enter]').first().waitFor({ timeout: 15000 })
  assert.equal(delayedEntry.calls, 2)
  console.log('PASS: navigation before JS and prompt recovery of a stalled entry piece')
  assert.equal(
    await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL),
    origin + '/' + workerName,
  )
  assert.ok(!requests.includes(release.startup.url), 'Cold start must avoid the large entry')
  assert.equal(sampleAttempts, 0)
  const width = await page.evaluate(async (url) => {
    const image = new globalThis.Image()
    image.src = url
    await image.decode()
    return image.naturalWidth
  }, sample.url)
  assert.ok(width > 0 && sampleAttempts === 2 && !requests.includes(sample.url))
  console.log('PASS: sample painting decoded after a broken fragment without a full transfer')
  await enter(page)
  await ready(page)
  assert.ok(styleRequests >= 2, 'Interrupted lazy stylesheet must recover')
  for (const path of [broken, corrupted, unavailable])
    assert.ok(attempts.get(path) >= 2, 'Transient failure was not retried: ' + path)
  assert.equal(directRequests, 0, 'Every engine module must be served by its verified pieces')
  assert.equal(errors.length, 0, errors.join('\n'))
  console.log(
    'PASS: incomplete TCP response, corrupt same-length response and HTTP 503 recovered; real WebGL2 scene ready',
  )
  // Keyboard activation prevents a synthetic pointer recenter from rotating
  // the headless camera as the real Pointer Lock is obtained.
  await page.getByRole('button', { name: 'Start exploring' }).focus()
  await page.keyboard.press('Enter')
  await page.getByTestId('gallery-location').waitFor({ timeout: 10000 })
  assert.equal(
    await page
      .locator('canvas')
      .evaluate((canvas) => canvas.ownerDocument.pointerLockElement?.tagName),
    'CANVAS',
  )
  assert.equal(await page.getByRole('button', { name: 'Move forward' }).count(), 0)
  await page.keyboard.down('w')
  await page
    .getByTestId('gallery-location')
    .filter({ hasText: /Room 02/ })
    .waitFor({ timeout: 30000 })
  await page.keyboard.up('w')
  await page.keyboard.press('p')
  await page.getByRole('heading', { name: 'Visit paused.' }).waitFor({ timeout: 10000 })
  console.log(
    'PASS: desktop pointer lock, WASD room transition, keyboard pause and HUD; no touch layer',
  )

  const before = [...attempts.values()].reduce((sum, n) => sum + n, 0)
  denyAllPieces = true
  await page.reload() // explicit visit URL repeats the same visit
  await ready(page)
  assert.equal(
    [...attempts.values()].reduce((sum, n) => sum + n, 0),
    before,
  )
  assert.equal(directRequests, 0)
  console.log(
    'PASS: refresh/return opens actual 3D from verified persistent cache without requesting pieces',
  )

  for (const path of ['/api/v1/test', '/admin/test']) {
    const data = await page.evaluate(async (url) => (await fetch(url)).json(), path)
    assert.deepEqual(data, { original: true })
    assert.ok(requests.includes(path))
  }
  console.log('PASS: API and admin requests are not intercepted')

  await checkDesktop?.()
  await context.close()
  const second = await browser.newContext({ serviceWorkers: 'allow' })
  const page2 = await second.newPage()
  const checkPage2 = await watchPolicy(page2)
  denyAllPieces = false
  injectTransientErrors = false
  failPersistently = true
  attempts.clear()
  await page2.goto(origin)
  // Seed the cache as the previous production release did. The new worker
  // must preserve/migrate this verified, unchanged Rapier piece.
  const seeded = physics.parts[0].url
  await page2.evaluate(async (path) => {
    const response = await fetch(path)
    const cache = await globalThis.caches.open('noora-engine-previous-release')
    await cache.put(path, response)
  }, seeded)
  attempts.clear()
  await enter(page2)
  await page2.getByRole('button', { name: 'Continue download' }).waitFor({ timeout: 90000 })
  assert.ok(attempts.get(blocked) >= 4, 'Retry budget must be exhausted before the error')
  assert.equal(
    attempts.get(seeded),
    undefined,
    'Previous release cached piece must not be downloaded',
  )
  const goodPiece = physics.parts[1].url
  const goodCount = attempts.get(goodPiece)
  assert.equal(goodCount, 1)
  const beforeProgress = Number(
    await page2
      .getByRole('progressbar', { name: 'Engine download progress' })
      .getAttribute('value'),
  )
  assert.ok(beforeProgress > 0 && beforeProgress < 100)
  const navigationCount = await page2.evaluate(() => performance.timeOrigin)
  failPersistently = false
  await page2.getByRole('button', { name: 'Continue download' }).click()
  await ready(page2)
  assert.equal(await page2.evaluate(() => performance.timeOrigin), navigationCount)
  assert.equal(attempts.get(goodPiece), goodCount)
  assert.equal(attempts.get(seeded), undefined)
  assert.equal(directRequests, 0)
  console.log(
    'PASS: persistent interruption pauses, previous-version pieces migrate, continue resumes in the SAME document',
  )
  await checkPage2?.()
  await second.close()

  simulateMissingPieces = true
  const third = await browser.newContext({ serviceWorkers: 'allow' })
  const page3 = await third.newPage()
  const checkPage3 = await watchPolicy(page3)
  await page3.goto(origin)
  await enter(page3)
  await ready(page3)
  assert.equal(directRequests, release.assets.length)
  assert.ok(
    requests.includes(release.startup.url),
    'An unavailable entry piece must recover via the verified original',
  )
  console.log(
    'PASS: stale worker with missing release fragments recovers via verified original files',
  )
  await checkPage3?.()
  await third.close()

  simulateMissingPieces = false
  mirrorMode = true
  attempts.clear()
  directRequests = 0
  const fourth = await browser.newContext({ serviceWorkers: 'allow' })
  const page4 = await fourth.newPage()
  const checkPage4 = await watchPolicy(page4)
  await page4.goto(origin)
  await enter(page4)
  await ready(page4)
  assert.equal(attempts.get(blocked), 1)
  assert.ok(mirrorRequests >= 1)
  assert.equal(directRequests, 0)
  console.log(
    'PASS: permanently unavailable piece on origin recovered via independent cross-origin verified mirror',
  )
  await checkPage4?.()
  await fourth.close()

  // Real touch input against the same production WebGL build. Neither keyboard
  // events nor programmatic camera changes are used for the mobile visit.
  mirrorMode = false
  const mobile = await browser.newContext({
    serviceWorkers: 'allow',
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    hasTouch: true,
    isMobile: true,
  })
  const phone = await mobile.newPage()
  const checkTouch = await watchPolicy(phone)
  const mobileErrors = []
  phone.on('pageerror', (error) => mobileErrors.push(error.message))
  const cdp = await mobile.newCDPSession(phone)
  const touch = (type, points) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points })
  const frame = () =>
    phone.evaluate(() => new Promise((resolve) => globalThis.requestAnimationFrame(resolve)))
  const drag = async (x, y, dx, dy) => {
    await touch('touchStart', [{ x, y, id: 1 }])
    await frame()
    for (let step = 1; step <= 8; step++) {
      await touch('touchMove', [{ x: x + (dx * step) / 8, y: y + (dy * step) / 8, id: 1 }])
      // Let the renderer process the gesture at human speed. CDP can otherwise
      // coalesce events across touchStart/touchEnd on a slower CI worker.
      await frame()
    }
    await touch('touchEnd', [])
    await frame()
    await frame()
  }
  await phone.goto(origin)
  await enter(phone)
  await ready(phone)
  await phone.getByRole('button', { name: 'Start exploring' }).tap()
  const movement = phone.getByRole('button', { name: 'Move forward' })
  await movement.waitFor({ timeout: 10000 })
  // Some phone browsers open a native context/selection menu on a held button.
  // Verify that the virtual controls suppress cancelable menus and drag, while
  // the real touch hold later in this test still drives movement.
  const suppressesNative = (locator) =>
    locator.evaluate((element) => ({
      contextMenu: !element.dispatchEvent(
        new globalThis.MouseEvent('contextmenu', { bubbles: true, cancelable: true }),
      ),
      drag: !element.dispatchEvent(
        new globalThis.DragEvent('dragstart', { bubbles: true, cancelable: true }),
      ),
      selection: globalThis.getComputedStyle(element).userSelect,
    }))
  for (const element of [
    movement,
    phone.getByTestId('touch-look'),
    phone.getByRole('button', { name: 'Inspect artwork' }),
  ]) {
    assert.deepEqual(await suppressesNative(element), {
      contextMenu: true,
      drag: true,
      selection: 'none',
    })
  }
  assert.equal(
    await phone
      .locator('canvas')
      .evaluate((canvas) => canvas.ownerDocument.pointerLockElement?.tagName ?? null),
    null,
  )
  assert.match(await phone.getByTestId('gallery-location').innerText(), /Room 01/)
  // Turn toward Wheat Field with Cypresses, including the vertical look angle.
  await drag(45, 425, 236, -21)
  // The starting artwork is right at the six-metre interaction boundary.
  // Walk nearer using the real touch control so the assertion isn't testing a
  // fragile ray/surface intersection at the distance limit.
  const near = await movement.boundingBox()
  assert.ok(near)
  await touch('touchStart', [{ x: near.x + near.width / 2, y: near.y + near.height / 2, id: 2 }])
  await phone.waitForTimeout(700)
  await touch('touchEnd', [])
  await frame()
  await frame()
  await phone.getByRole('button', { name: 'Inspect artwork' }).tap()
  await phone
    .getByRole('heading', { name: 'Wheat Field with Cypresses' })
    .waitFor({ timeout: 10000 })
  const sourceLink = phone.getByRole('link', { name: 'View source' })
  assert.equal(
    await sourceLink.evaluate((element) =>
      element.dispatchEvent(
        new globalThis.MouseEvent('contextmenu', { bubbles: true, cancelable: true }),
      ),
    ),
    true,
    'Ordinary artwork links keep normal context menus',
  )
  await phone.getByRole('button', { name: 'Close artwork information' }).tap()
  await movement.waitFor({ timeout: 10000 })
  // Start a new visit at its approved spawn for the independent walking/stairs
  // assertion, rather than relying on the previous gesture's final position.
  await phone.getByRole('button', { name: 'Pause visit' }).tap()
  await phone.getByRole('button', { name: 'Exit to home' }).tap()
  await enter(phone)
  await ready(phone)
  await phone.getByRole('button', { name: 'Start exploring' }).tap()
  await movement.waitFor({ timeout: 10000 })
  const forward = await movement.boundingBox()
  assert.ok(forward)
  await touch('touchStart', [
    { x: forward.x + forward.width / 2, y: forward.y + forward.height / 2, id: 2 },
  ])
  assert.equal(
    (await suppressesNative(movement)).contextMenu,
    true,
    'Holding the D-pad must not open a native menu',
  )
  await phone
    .getByTestId('gallery-location')
    .filter({ hasText: /Room 02/ })
    .waitFor({ timeout: 30000 })
  await touch('touchEnd', [])
  await phone.getByRole('button', { name: 'Pause visit' }).tap()
  await phone.getByRole('heading', { name: 'Visit paused.' }).waitFor({ timeout: 10000 })
  assert.equal(await movement.count(), 0)
  await phone.getByRole('button', { name: 'Resume visit' }).tap()
  await movement.waitFor({ timeout: 10000 })
  assert.match(await phone.getByTestId('gallery-location').innerText(), /Room 02/)
  // Continue over the stairs using the original Rapier character controller.
  const nextForward = await movement.boundingBox()
  assert.ok(nextForward)
  await touch('touchStart', [
    { x: nextForward.x + nextForward.width / 2, y: nextForward.y + nextForward.height / 2, id: 3 },
  ])
  await phone
    .getByTestId('gallery-location')
    .filter({ hasText: /Room 03/ })
    .waitFor({ timeout: 45000 })
  await touch('touchCancel', [])
  assert.equal(
    await phone
      .locator('canvas')
      .evaluate((canvas) => canvas.ownerDocument.pointerLockElement?.tagName ?? null),
    null,
  )
  assert.equal(mobileErrors.length, 0, mobileErrors.join('\n'))
  console.log(
    'PASS: emulated mobile WebGL touch drag, artwork inspect/resume, held movement through room and stairs, pause/resume without Pointer Lock',
  )
  await checkTouch?.()
  await mobile.close()
} finally {
  await browser?.close()
  await new Promise((resolve) => server.close(resolve))
  await new Promise((resolve) => mirrorServer.close(resolve))
}
