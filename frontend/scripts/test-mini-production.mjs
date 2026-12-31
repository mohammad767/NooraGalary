// Run against the default (mock) production build on loopback.
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { preview } from 'vite'
import { chromium } from 'playwright'
const directory = new URL('../dist/assets/', import.meta.url)
const files = await readdir(directory, { recursive: true })
for (const file of files) {
  if (!/\.(js|css)$/.test(file)) continue
  const code = await readFile(new URL(file, directory), 'utf8')
  assert.doesNotMatch(code, /data-pose/, file)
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
    const mini = id.startsWith('mini-')
    const menu = page.getByRole('navigation', { name: 'Switch gallery' })
    if (!id) {
      await page.locator('[data-gallery=main]').getByText('۶ اتاق و ۲۴ اثر').waitFor()
      assert.equal(await page.locator('canvas').count(), 0)
      await page.locator('[data-gallery=main] a').first().click()
    }
    await menu.waitFor()
    const title = mini ? 'Mini ' + id[5].toUpperCase() + id.slice(6) : 'Main Gallery'
    assert.equal(await menu.locator('[aria-current]').innerText(), title)
    assert.equal(await menu.getByRole('link').count(), 3)
    if (id === 'invalid') {
      const facts = page.locator('.landing__facts strong')
      await page.getByText('24', { exact: true }).waitFor()
      assert.deepEqual((await facts.allTextContents()).slice(0, 2), ['06', '24'])
      assert.equal(await page.locator('canvas').count(), 0)
      await page.getByRole('button', { name: 'Enter gallery' }).click()
    }
    const counts = await page.evaluate(
      async ([rooms, works]) => {
        const { gallery } = await import(rooms)
        const { mockArtworks } = await import(works)
        return [gallery.rooms.length, gallery.passages.length, mockArtworks.length]
      },
      [chunk('galleryData-'), chunk('mockArtworks-')],
    )
    assert.deepEqual(counts, [6, 5, 24])
    await page.getByRole('button', { name: 'Start exploring' }).click()
    await page.locator('.gallery-crosshair').waitFor()
    const label = await page.getByTestId('gallery-location').innerText()
    assert.ok(label.includes(mini ? title : 'Room 01'), label)
    assert.equal(await page.locator('canvas[data-pose],.bench-action').count(), 0)
    if (mini) {
      await page.keyboard.down('w')
      await page.locator('[data-seat="available"]').waitFor()
      await page.keyboard.up('w')
      await page.keyboard.press('f')
      await page.locator('[data-seat="seated"]').waitFor()
      await page.keyboard.press('f')
      await page.locator('[data-seat="available"]').waitFor()
    }
    console.log('Production', id || 'default', label)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
