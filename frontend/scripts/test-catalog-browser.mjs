// Exercise production API mode against a disposable simulated cold backend.
import { readHeaders, watchPolicy } from './report-headers.mjs'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const fixture = await readFile(
  new URL('../../docs/api/gallery-snapshot.example.json', import.meta.url),
)
const endpoint = '/api/v1/galleries/noora-gallery/snapshot/'
let requests = 0
let unpublished = false
let sleeping = false
let blockEntry = false
let startupParts = 0
const mime = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
}
const headers = readHeaders(dist)
const server = createServer(async (req, res) => {
  for (const [name, value] of Object.entries(headers)) res.setHeader(name, value)
  const path = new URL(req.url, 'http://localhost').pathname
  if (blockEntry && path.startsWith('/assets/index-') && path.endsWith('.js')) {
    res.writeHead(503)
    return res.end()
  }
  if (path.startsWith('/assets/startup-segment-')) startupParts++
  if (path === '/api/v1/exhibitions/') {
    const preview = JSON.parse(fixture.toString())
    const count = preview.artworks.length
    preview.artworks = preview.artworks.slice(0, 3)
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    return res.end(
      JSON.stringify({
        current: [{ id: preview.gallery.id, count, closes: null, preview }],
        upcoming: [],
        now: new Date().toISOString(),
      }),
    )
  }
  if (path === endpoint) {
    requests++
    if (sleeping) {
      res.writeHead(503)
      return res.end('Sleeping service')
    }
    if (unpublished) {
      res.writeHead(404)
      return res.end('Not published')
    }
    if (requests <= 2) {
      res.writeHead(requests === 1 ? 502 : 503)
      return res.end('Sleeping service')
    }
    res.writeHead(200, { 'Content-Type': 'application/json' })
    return res.end(fixture)
  }
  const normalized = resolve(
    dist,
    '.' +
      (path === '/' ? '/index.html' : path.replace(/^\/media\/artworks\//, '/assets/artworks/')),
  )
  if (!normalized.startsWith(dist.endsWith(sep) ? dist : dist + sep)) {
    res.writeHead(403)
    return res.end()
  }
  try {
    const bytes = await readFile(normalized)
    res.writeHead(200, {
      'Content-Type': mime[extname(normalized)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    })
    res.end(bytes)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
let browser
try {
  browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
    ],
  })
  const shell = await browser.newPage({ serviceWorkers: 'block' })
  await shell.route('**/*.js', (route) => route.abort())
  await shell.goto('http://127.0.0.1:' + server.address().port)
  await shell.getByText('ارتباط قطع شد.', { exact: false }).waitFor({ timeout: 15000 })
  assert.equal(
    await shell.getByRole('link', { name: 'بارگذاری دوباره' }).getAttribute('href'),
    './',
  )
  await shell.close()
  const direct = await browser.newPage({ serviceWorkers: 'block' })
  sleeping = true
  await direct.goto('http://127.0.0.1:' + server.address().port + '/?collection=1')
  await direct.getByRole('button', { name: 'Explore the sample exhibition now' }).waitFor()
  await direct.close()
  assert.equal(startupParts, 0)
  blockEntry = true
  sleeping = true
  const recovery = await browser.newPage()
  const checkRecovery = await watchPolicy(recovery)
  await recovery.goto('http://127.0.0.1:' + server.address().port + '/?collection=1', {
    waitUntil: 'commit',
  })
  await recovery
    .getByRole('button', { name: 'Explore the sample exhibition now' })
    .waitFor({ timeout: 20000 })
  assert.ok(startupParts > 0)
  await checkRecovery?.()
  await recovery.close()
  blockEntry = false
  sleeping = false
  requests = 0
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('http://127.0.0.1:' + server.address().port + '/?collection=1')
  const timeOrigin = await page.evaluate(() => performance.timeOrigin)
  await page.getByText('Connecting to the gallery server.', { exact: false }).waitFor()
  await page.getByText('3 works', { exact: true }).waitFor()
  assert.equal(requests, 3)
  assert.equal(await page.evaluate(() => performance.timeOrigin), timeOrigin)
  unpublished = true
  await page.reload()
  await page.getByRole('heading', { name: 'Gallery unavailable.' }).waitFor()
  assert.equal(
    await page.getByRole('button', { name: 'Explore the sample exhibition now' }).count(),
    0,
    'Unpublished live gallery must not suggest sample mode on the error page',
  )
  const before = requests
  await page.waitForTimeout(1200)
  assert.equal(requests, before, 'Permanent 404 must not be automatically retried')
  unpublished = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.getByText('3 works', { exact: true }).waitFor()
  sleeping = true
  await page.reload()
  const previewButton = page.getByRole('button', { name: 'Explore the sample exhibition now' })
  await previewButton.click()
  await page.getByText('Sample exhibition · not live gallery content', { exact: true }).waitFor()
  await page.getByText('24 works', { exact: true }).waitFor()
  const firstImage = page.locator('.collection-card img').first()
  await firstImage.waitFor()
  assert.match(await firstImage.getAttribute('src'), /^\/assets\/artworks\//)
  const beforePreview = requests
  await page.waitForTimeout(1200)
  assert.equal(requests, beforePreview, 'A selected preview must stop obsolete live retries')
  // The actual 3D visit also works while the live backend remains unavailable.
  await page.getByRole('button', { name: 'Enter gallery' }).click()
  await page.getByRole('button', { name: 'Start exploring' }).waitFor({ timeout: 90000 })
  assert.equal(await page.locator('canvas').count(), 1)
  assert.equal(
    await page.locator('canvas').evaluate((canvas) => {
      const gl = canvas.getContext('webgl2')
      return Boolean(gl && !gl.isContextLost() && canvas.width && canvas.height)
    }),
    true,
  )
  await page.getByRole('button', { name: 'Browse collection' }).click()
  await page.getByText('Sample exhibition · not live gallery content', { exact: true }).waitFor()
  sleeping = false
  await page.getByRole('button', { name: 'Return to live gallery' }).click()
  await page.getByText('3 works', { exact: true }).waitFor()
  assert.equal(await page.getByText('Sample exhibition · not live gallery content').count(), 0)
  assert.equal(errors.length, 0, errors.join('\n'))
  console.log(
    'PASS: cold backend recovery without reload; 404 remains actionable; manual retry and explicitly labeled preview work',
  )
} finally {
  await browser?.close()
  server.close()
}
