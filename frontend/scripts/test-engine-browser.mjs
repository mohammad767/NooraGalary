// Integration test against the actual production build, in a disposable browser
// and localhost server (no user session, account, API or external traffic).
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
let failPersistently = false
let denyAllPieces = false
let simulateMissingPieces = false
let injectTransientErrors = true
let directRequests = 0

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

const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  requests.push(path)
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
    if (allParts.has(path)) {
      const count = (attempts.get(path) ?? 0) + 1
      attempts.set(path, count)
      if (simulateMissingPieces) {
        res.writeHead(404)
        return res.end('Injected previous-release fragment missing')
      }
      if (denyAllPieces || (failPersistently && path === blocked)) {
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
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  async function enter(target) {
    await target.getByRole('button', { name: 'Enter gallery' }).click({ timeout: 30000 })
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

  await page.goto(origin)
  assert.equal(attempts.size, 0, 'Landing must not fetch any engine pieces')
  assert.equal(await page.evaluate(() => navigator.serviceWorker.controller), null)
  await enter(page)
  await ready(page)
  for (const path of [broken, corrupted, unavailable])
    assert.ok(attempts.get(path) >= 2, 'Transient failure was not retried: ' + path)
  assert.equal(directRequests, 0, 'Every engine module must be served by its verified pieces')
  assert.equal(errors.length, 0, errors.join('\n'))
  console.log(
    'PASS: incomplete TCP response, corrupt same-length response and HTTP 503 recovered; real WebGL2 scene ready',
  )
  await page.getByRole('button', { name: 'Start exploring' }).click()
  await page.getByTestId('gallery-location').waitFor({ timeout: 10000 })
  assert.equal(
    await page
      .locator('canvas')
      .evaluate((canvas) => canvas.ownerDocument.pointerLockElement?.tagName),
    'CANVAS',
  )
  await page.keyboard.press('p')
  await page.getByRole('heading', { name: 'Visit paused.' }).waitFor({ timeout: 10000 })
  console.log('PASS: initialized 3D visit supports pointer lock, keyboard pause and HUD')

  const before = [...attempts.values()].reduce((sum, n) => sum + n, 0)
  denyAllPieces = true
  await page.reload()
  await enter(page)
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

  await context.close()
  const second = await browser.newContext({ serviceWorkers: 'allow' })
  const page2 = await second.newPage()
  denyAllPieces = false
  injectTransientErrors = false
  failPersistently = true
  attempts.clear()
  await page2.goto(origin)
  await enter(page2)
  await page2.getByRole('button', { name: 'Reload page' }).waitFor({ timeout: 90000 })
  assert.ok(attempts.get(blocked) >= 4, 'Retry budget must be exhausted before the error')
  const goodCount = attempts.get(physics.parts[0].url)
  assert.equal(goodCount, 1)
  failPersistently = false
  await page2.reload()
  await enter(page2)
  await ready(page2)
  assert.equal(attempts.get(physics.parts[0].url), goodCount)
  assert.equal(directRequests, 0)
  console.log(
    'PASS: permanent interruption gives actionable error; refresh resumes from saved pieces and recovers',
  )
  await second.close()

  simulateMissingPieces = true
  const third = await browser.newContext({ serviceWorkers: 'allow' })
  const page3 = await third.newPage()
  await page3.goto(origin)
  await enter(page3)
  await ready(page3)
  assert.equal(directRequests, release.assets.length)
  console.log(
    'PASS: stale worker with missing release fragments recovers via verified original files',
  )
  await third.close()
} finally {
  await browser?.close()
  await new Promise((resolve) => server.close(resolve))
}
