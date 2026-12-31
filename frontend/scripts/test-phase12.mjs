/* global document, window, innerWidth, MutationObserver */
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.env.STUDIO_ROOT
const mode = process.argv[2]
const base = 'http://127.0.0.1:' + Number(process.env.STUDIO_PORT || 8212)
const shots = join(root, 'shots')
mkdirSync(shots, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const paths = []
const errors = []
async function open(width = 1440) {
  const small = width <= 768
  const context = await browser.newContext({
    viewport: { width, height: width === 1440 ? 960 : width === 768 ? 1024 : 844 },
    hasTouch: small,
    isMobile: small,
    reducedMotion: 'reduce',
  })
  const p = await context.newPage()
  p.setDefaultTimeout(18000)
  context.on('request', (req) => paths.push(new URL(req.url()).pathname))
  p.on('pageerror', (err) => errors.push(err.name))
  return p
}
async function shot(p, name, fullPage = false) {
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(300)
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    'overflow ' + name,
  )
  await p.screenshot({ path: join(shots, name + '.png'), fullPage })
}
const api = base + '/api/v1/exhibitions/'
function checkNetwork() {
  const forbidden = paths.filter((url) =>
    /GalleryCanvas-|three-core-|physics-engine-|engine-parts|engine-segment|\.wasm|\/assets\/(Modern|Luxury|Industrial|Fittings|InteriorRoom|Tracks|MiniRoom|galleryData|mockArtworks)-/.test(
      url,
    ),
  )
  assert.deepEqual(forbidden, [])
}
function recordNetwork(name, data) {
  const safe = JSON.stringify(data, null, 2).replace(
    /\/mini-art\/art-[a-f0-9]{32}\//g,
    '/mini-art/[sample]/',
  )
  writeFileSync(join(shots, name + '.json'), safe)
}
async function measure() {
  for (const width of [1440, 390]) {
    const p = await open(width)
    await p.addInitScript(() => {
      window.first = {}
      new MutationObserver(() => {
        for (const [key, selector] of Object.entries({
          useful: '.home-hero a[data-enter],.landing__actions button:not(:disabled)',
          list: 'a.show-card',
        })) {
          if (!window.first[key] && document.querySelector(selector)?.getBoundingClientRect().width)
            window.first[key] = Math.round(performance.now())
        }
      }).observe(document, { childList: true, subtree: true })
    })
    for (const tag of ['cold', 'warm']) {
      const log = process.env.P12_SERVER_LOG
      const length = () => (log ? readFileSync(log).length : 0)
      const offset = length()
      paths.length = 0
      await p.goto(base + '/')
      await p.locator('a.show-card').first().waitFor()
      await p.waitForFunction(() => window.first.useful > 0)
      await p.waitForLoadState('networkidle')
      await p.waitForTimeout(500)
      const metrics = await p.evaluate(() => ({
        ...window.first,
        fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0),
      }))
      const bytes = log
        ? readFileSync(log)
            .subarray(offset)
            .toString()
            .split('\n')
            .reduce(
              (n, line) => n + Number(line.match(/"GET .* HTTP[^"]+" 200 (\d+)/)?.[1] || 0),
              0,
            )
        : null
      console.log(width, tag, JSON.stringify({ ...metrics, bytes, requests: paths.length }))
      checkNetwork()
      recordNetwork(mode + '-' + width + '-' + tag, { metrics, bytes, paths })
      if (tag === 'cold') await shot(p, mode + '-' + width)
      await p.goto('about:blank')
    }
    await p.context().close()
  }
}

async function artistLogin() {
  for (const width of [390, 1280]) {
    const p = await open(width)
    let requests = 0
    // Exercise both steps of the local sign-in form without delivering any mail.
    await p.route('**/api/v1/studio/issue/', async (route) => {
      requests++
      await route.fulfill({ json: {} })
    })
    await p.goto(base + '/dashboard/artist')
    const email = p.locator('.n-login input[type=email]')
    await email.waitFor()
    const mailbox = p.locator('a[href*="lab-mail"]')
    assert.equal(await mailbox.count(), 0)
    await email.fill('artist@example.org')
    await p.locator('.n-login form .n-primary').click()
    await p.locator('input[autocomplete=one-time-code]').waitFor()
    assert.equal(requests, 1)
    assert.equal(await mailbox.count(), 0)
    await p.getByRole('button', { name: 'ویرایش ایمیل' }).click()
    assert(await email.isEditable())
    assert.equal(await mailbox.count(), 0)
    await p.context().close()
    console.log('PASS artist email, code and edit without lab mailbox', width)
  }
}

async function targets() {
  for (const width of [320, 390, 1280]) {
    const p = await open(width)
    async function measureTargets(name, selector) {
      await p.evaluate(() => document.fonts.ready)
      const heights = await p
        .locator(selector)
        .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().height))
      const scrollWidth = await p.evaluate(() => document.documentElement.scrollWidth)
      console.log(width, name, 'page', scrollWidth, 'heights', heights.join(','))
      assert(scrollWidth <= width)
      assert(heights.length >= 5)
      if (width <= 700) assert(heights.every((height) => height >= 44))
      return heights
    }
    await p.goto(base + '/')
    const show = p.locator('a.show-card').first()
    await show.waitFor()
    await measureTargets('home', '.home-header a, .program-tabs button')
    const path = new URL(await show.getAttribute('href'), base)
    assert(path.searchParams.has('exhibition'))
    path.searchParams.delete('visit')
    await p.goto(path.href)
    await p.locator('.landing__collection > .text-link').waitFor()
    const measured = await measureTargets(
      'exhibition',
      '.landing .site-nav nav button, .landing-links .gallery-index, .landing__collection > .text-link',
    )
    assert.equal(measured.length, 5)
    if (width === 1280) assert.deepEqual(measured.map(Math.round), [33, 33, 44, 44, 33])
    checkNetwork()
    await p.context().close()
  }
}

async function layouts() {
  for (const width of [1440, 768, 390, 360]) {
    const p = await open(width)
    paths.length = 0
    const res = p.waitForResponse(api)
    await p.goto(base + '/')
    const data = await (await res).json()
    const current = data.current.filter((s) => s.id !== 'noora-gallery')
    const hero = p.locator('.home-hero')
    await hero.locator('[data-enter]').waitFor()
    const title = current[0].preview.gallery.title
    assert.equal(await hero.locator('h1').innerText(), title)
    assert.equal(await p.locator('a.show-card').count(), current.length)
    assert.equal(await p.locator('.future-card').count(), data.upcoming.length)
    assert.equal(
      await p
        .locator('.future-card :is(a,img), a[href*="admin"],[data-gallery=main] .rent-link')
        .count(),
      0,
    )
    const tabs = p.locator('.program-tabs button')
    assert.deepEqual(
      await tabs.locator('span').allTextContents(),
      [current.length + data.upcoming.length, current.length, data.upcoming.length].map((n) =>
        n.toLocaleString('fa-IR'),
      ),
    )
    assert.equal(await p.locator('[data-gallery]').count(), 4)
    assert((await p.locator('#program-title').boundingBox()).y < p.viewportSize().height)
    assert.equal(
      await p
        .locator('.home-hero time')
        .innerText()
        .then((s) => /تهران/.test(s)),
      true,
    )
    await shot(p, 'view-' + width)
    for (const el of await p.locator('a.show-card, [data-gallery]').all()) {
      await el.scrollIntoViewIfNeeded()
      await el.locator('img').first().waitFor()
      await el
        .locator('img')
        .first()
        .evaluate((i) => i.decode())
    }
    await p.evaluate(() => window.scrollTo(0, 0))
    await shot(p, 'full-' + width, true)
    assert(!paths.some((path) => path.includes('/snapshot/')))
    if (width === 1440) {
      await p.keyboard.press('Tab')
      assert(await p.locator('a:focus-visible').count())
      await tabs.last().focus()
      await p.keyboard.press('Enter')
    } else {
      await tabs.last().tap()
    }
    assert.equal(await p.locator('a.show-card').count(), 0)
    await tabs.nth(1).click()
    assert.equal(await p.locator('.future-card').count(), 0)
    await p.locator('a[href="#exhibitions"]').click()
    const y = await p.evaluate(() => window.scrollY)
    const link = p.locator('.card-collection').first()
    await link.click()
    await p.locator('.collection-card').first().waitFor()
    assert.equal(await p.locator('.collection-card').count(), current[0].count)
    await p.locator('.collection-card').first().click()
    await p.getByRole('dialog').waitFor()
    await p.keyboard.press('Escape')
    await p.getByRole('button', { name: 'Home', exact: true }).click()
    await p.locator('a.show-card').first().waitFor()
    await p.waitForTimeout(300)
    assert.equal(await tabs.nth(1).getAttribute('aria-pressed'), 'true')
    const y2 = await p.evaluate(() => window.scrollY)
    assert(Math.abs(y - y2) < 150, 'position ' + y + ' -> ' + y2)
    await p.reload()
    await p.locator('a.show-card').first().waitFor()
    assert.equal(await tabs.nth(1).getAttribute('aria-pressed'), 'true')
    await hero.locator('a').last().click()
    await p.locator('.collection-card').first().waitFor()
    await p.goBack()
    await p.locator('a.show-card').first().waitFor()
    assert.equal(await tabs.nth(1).getAttribute('aria-pressed'), 'true')
    checkNetwork()
    console.log('PASS width', width, '2D, details, filter, refresh, back, scroll', y, y2)
    if (width === 390) {
      for (const id of ['mini-modern', 'mini-industrial', 'mini-luxury']) {
        await p.locator('[data-gallery="' + id + '"] .rent-link').tap()
        await p.waitForURL(base + '/?rent=' + id)
        const plan = p.locator('[name=offer] option:not(:disabled)').first()
        await plan.waitFor({ state: 'attached' })
        assert.equal(JSON.parse(await plan.getAttribute('value')).style, id)
        assert.equal(await p.locator('[name=style]').inputValue(), id)
        await p.goBack()
        await p.locator('a.show-card').first().waitFor()
      }
      await p.locator('.artist-entry').tap()
      await p.locator('.n-login').waitFor()
      assert.equal(new URL(p.url()).pathname, '/dashboard/artist')
      checkNetwork()
      console.log('PASS three styles + artist')
    }
    recordNetwork('network-' + width, paths)
    await p.context().close()
  }
}
async function states() {
  const p = await open(390)
  const data = await (await p.request.get(api)).json()
  let program = { ...data, current: [], upcoming: [] }
  let release
  const hold = new Promise((r) => {
    release = r
  })
  let slow = false
  await p.route(api, async (r) => {
    if (slow) await hold
    return program ? r.fulfill({ json: program }) : r.fulfill({ status: 503, body: 'offline' })
  })
  const load = () => p.goto(base + '/')
  const sample = p.locator('.home-hero a[href="/?visit=1"]')
  const future = p.locator('.future-card')
  await load()
  await sample.waitFor()
  await p.getByText('هنوز نمایشگاهی منتشر نشده است.').waitFor()
  await shot(p, 'empty')
  program.upcoming = data.upcoming
  paths.length = 0
  await load()
  await future.first().waitFor()
  await sample.waitFor()
  assert.equal(await future.locator('img,a').count(), 0)
  assert(!paths.some((path) => /mini-art|snapshot|availability/.test(path)))
  await shot(p, 'future')
  program = null
  slow = true
  await load()
  await p.locator('.program [role=status]').waitFor()
  assert.equal(await sample.count(), 0)
  await p.locator('a[href="#galleries"]').first().tap()
  await p.locator('[data-gallery=mini-modern] .rent-link').waitFor()
  await shot(p, 'slow')
  slow = false
  release()
  await p.locator('.program [role=alert]').waitFor()
  await p.evaluate(() => window.scrollTo(0, 0))
  await shot(p, 'error')
  assert.equal(await sample.count(), 0)
  assert.equal(await p.locator('.rent-link').count(), 3)
  program = data
  await p.getByText('تلاش دوباره').tap()
  const active = p.locator('a.show-card')
  await active.first().waitFor()
  const first = await p.locator('h1').innerText()
  await p.context().setOffline(true)
  await p.getByText(/اتصال اینترنت قطع است/).waitFor()
  program = { ...data, current: [...data.current].reverse() }
  await p.context().setOffline(false)
  await active.first().waitFor()
  assert.equal(await p.locator('h1').innerText(), first)
  program = { ...data, current: [data.current.find((r) => r.id !== 'noora-gallery')], upcoming: [] }
  await p.route('**/mini-art/**', (route) => route.abort())
  await load()
  await active.first().waitFor()
  assert.equal(await active.count(), 1)
  await p.locator('.hero-image .arch').waitFor()
  await shot(p, 'broken')
  program.current[0].preview.gallery.title = 'عنوان طولانی نمایشگاه ' + 'Art'.repeat(23)
  program.upcoming = Array.from({ length: 36 }, (_, i) => ({
    ...data.upcoming[0],
    title: 'نام نمایشگاه '.repeat(5) + i,
  }))
  await load()
  await future.nth(35).waitFor()
  await shot(p, 'many')
  assert.equal(await active.count(), 1)
  checkNetwork()
  console.log(
    'PASS empty, only future, slow, error, retry, offline/reconnect, retained feature, broken, many, long title',
  )
}
async function visit() {
  const p = await open()
  await p.goto(base + '/')
  await p.locator('.program-tabs button').nth(1).click()
  const card = p.locator('a.show-card').first()
  await card.scrollIntoViewIfNeeded()
  const y = await p.evaluate(() => window.scrollY)
  const href = await card.getAttribute('href')
  checkNetwork()
  await card.click()
  await p.waitForURL(base + href)
  await p.getByRole('button', { name: 'Start exploring' }).click({ timeout: 90000 })
  await p.locator('.gallery-crosshair').waitFor()
  await p.keyboard.press('p')
  await p.getByRole('button', { name: 'Exit to home' }).click()
  await p.waitForURL(base + '/')
  await card.waitFor()
  await p.waitForTimeout(300)
  assert.equal(await p.locator('.program-tabs button').nth(1).getAttribute('aria-pressed'), 'true')
  const after = await p.evaluate(() => window.scrollY)
  assert(Math.abs(after - y) < 150, 'scroll ' + y + ' -> ' + after)
  console.log('PASS commercial 3D, pause, home', y, after)
}

try {
  if (['before', 'after'].includes(mode)) await measure()
  else if (mode === 'artist-login') await artistLogin()
  else if (mode === 'targets') await targets()
  else if (mode === 'layouts') await layouts()
  else if (mode === 'states') await states()
  else if (mode === 'visit') await visit()
  else throw Error('Unknown case')
  assert.deepEqual(errors, [])
  console.log('PASS', mode)
} finally {
  await browser.close()
}
