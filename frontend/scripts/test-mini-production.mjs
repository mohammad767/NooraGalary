// Run against the default (mock) production build on loopback.
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { preview } from 'vite'
import { chromium } from 'playwright'
const directory = new URL('../dist/assets/', import.meta.url)
const files = await readdir(directory, { recursive: true })
for (const file of files) {
  assert.doesNotMatch(
    file,
    /solstice|amber-|mist-|tide-|olive-|mini-modern|mini-luxury|mini-industrial/i,
  )
  if (!/\.(js|css)$/.test(file)) continue
  const code = await readFile(new URL(file, directory), 'utf8')
  assert.doesNotMatch(
    code,
    /mini-(modern|luxury|industrial|floor|wall)|gallery-switcher|Switch gallery|bench-action|Red Solstice|Sit down|Noora Studies|data-pose|\.movingAllowed/,
    file,
  )
}
function chunk(prefix) {
  const entry = files.find((file) => file.startsWith(prefix) && file.endsWith('.js'))
  assert.ok(entry)
  return '/assets/' + entry
}
const server = await preview({
  configFile: false,
  preview: { host: '127.0.0.1', port: 0, open: false },
})
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  const errors = []
  const page = await browser.newPage()
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const base = 'http://127.0.0.1:' + server.httpServer.address().port + '/'
  for (const id of ['', 'direct', 'invalid', 'mini-modern', 'mini-luxury', 'mini-industrial']) {
    const query =
      id === 'direct' ? '?visit=1' : id ? '?sample=' + id + '&visit=1&study=plan&stats=1' : ''
    await page.goto(base + query)
    const facts = page.locator('.landing__facts strong')
    await page.getByText('24', { exact: true }).waitFor()
    assert.deepEqual((await facts.allTextContents()).slice(0, 2), ['06', '24'])
    const counts = await page.evaluate(
      async ([rooms, works]) => {
        const { gallery } = await import(rooms)
        const { mockArtworks } = await import(works)
        return [gallery.rooms.length, gallery.passages.length, mockArtworks.length]
      },
      [chunk('galleryData-'), chunk('mockArtworks-')],
    )
    assert.deepEqual(counts, [6, 5, 24])
    assert.equal(await page.locator('canvas,.gallery-switcher').count(), 0)
    await page.getByRole('button', { name: 'Enter gallery' }).click()
    await page.getByRole('button', { name: 'Start exploring' }).click()
    await page.locator('.gallery-crosshair').waitFor()
    assert.match(await page.getByTestId('gallery-location').innerText(), /Room 01/)
    assert.equal(await page.locator('canvas[data-pose],.bench-action').count(), 0)
    console.log('Production', id || 'default', '6 rooms, 5 passages, 24 works, Room 01')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
