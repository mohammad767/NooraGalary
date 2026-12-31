/* global document, innerWidth */
// Local lab only. Does not read credentials from the project or use a hosted origin.
import { chromium } from 'playwright'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const base = 'http://127.0.0.1:' + Number(process.env.MINI_PORT || 8190) + '/'
const root = process.env.NOORA_LAB_ROOT
const folder = process.env.MINI_OUTPUT ?? 'mini-review.local/request'
await mkdir(folder, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
try {
  const page = await browser.newPage({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  })
  page.setDefaultTimeout(9000)
  const engine = []
  page.context().on('request', (req) => {
    if (/engine-segment|GalleryCanvas-|physics-engine|three-core|\.wasm/.test(req.url()))
      engine.push(req.url())
  })
  await page.goto(base)
  const cards = page.locator('#galleries article')
  await page.getByText('۶ اتاق و ۲۴ اثر', { exact: true }).first().waitFor()
  assert.equal(await cards.count(), 4)
  assert.equal(await cards.locator('.rent-link').count(), 3)
  for (const card of await cards.all()) {
    await card.scrollIntoViewIfNeeded()
    await card.locator('img').evaluate((el) => el.decode())
    assert.ok(await card.locator('a').first().getAttribute('href'))
  }
  await page.locator('[data-gallery="main"] a').first().focus()
  await page.locator('[data-gallery="main"] a').first().hover()
  await page.locator('[data-gallery="mini-luxury"] .rent-link').tap()
  const field = (name) => page.locator('[name="' + name + '"]')
  const submit = page.getByRole('button', { name: 'ثبت درخواست' })
  await submit.tap()
  await page.getByRole('alert').waitFor()
  assert.equal(await field('style').inputValue(), 'mini-luxury')
  await field('style').selectOption('mini-industrial')
  await field('style').selectOption('mini-luxury')
  await field('name').fill('هنرمند آزمایشی')
  await field('contact').fill('bad')
  await submit.tap()
  await page.getByText(/ایمیل معتبر/).waitFor()
  await field('contact').fill('lab-C@example.org')
  assert.equal((await field('artwork_count').count()) + (await field('duration_days').count()), 0)
  await field('offer').locator('option:not([disabled])').first().waitFor({ state: 'attached' })
  await field('offer').selectOption({ index: 1 })
  const chosen = await field('offer').inputValue()
  assert.equal(JSON.parse(chosen).style, 'mini-luxury')
  await field('notes').fill('پنج اثر آزمایشی')
  await page.screenshot({ path: folder + '/form.png', fullPage: true })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  const url = base + 'api/v1/rental-requests/'
  const tokens = []
  let reference
  await page.route(url, async (route) => {
    tokens.push(route.request().postDataJSON().submission)
    if (tokens.length === 1) return route.abort()
    if (tokens.length === 2) return route.fulfill({ status: 503, body: 'unavailable' })
    const result = await route.fetch()
    assert.equal(result.status(), tokens.length === 3 ? 201 : 200)
    const data = await result.json()
    assert.deepEqual(Object.keys(data), ['reference'])
    if (tokens.length === 3) {
      reference = data.reference
      return route.abort()
    }
    assert.equal(data.reference, reference)
    await route.fulfill({ response: result })
  })
  for (let i = 0; i < 3; i++) {
    await submit.tap()
    await page.getByText(/تأیید نشد/).waitFor()
    await submit.waitFor()
    assert.equal(await field('offer').inputValue(), chosen)
    assert.equal(await field('contact').inputValue(), 'lab-C@example.org')
    assert.equal(await field('notes').inputValue(), 'پنج اثر آزمایشی')
  }
  await submit.press('Enter')
  await page.getByText('درخواست شما ثبت شد').waitFor()
  assert.equal(await page.locator('output').innerText(), reference)
  assert.equal(tokens.length, 4)
  assert.equal(new Set(tokens).size, 1)
  assert.deepEqual(engine, [])
  assert.ok(!page.url().includes('@'))
  await writeFile(join(root, 'reference.txt'), reference)
  console.log('PASS form, offline, 503, lost response, retry, no 3D')
  const admin = await browser.newPage()
  admin.setDefaultTimeout(9000)
  const protectedPage = 'admin/gallery/rentalrequest/'
  assert.equal((await admin.goto(base + protectedPage)).status(), 404)
  await admin.goto(base + 'admin/login/?next=/' + protectedPage)
  await admin.locator('#id_username').fill('lab-manager')
  await admin
    .locator('#id_password')
    .fill((await readFile(join(root, 'manager.txt'), 'utf8')).trim())
  await admin.locator('input[type=submit]').click()
  const link = admin.getByRole('link', { name: reference })
  await link.click()
  assert.ok((await admin.locator('body').innerText()).includes('lab-C@example.org'))
  await admin.locator('#id_status').selectOption('approved')
  await admin.locator('input[name="_save"]').click()
  await admin.getByText('Approved', { exact: true }).first().waitFor()
  console.log('PASS staff review')
} finally {
  await browser.close()
}
