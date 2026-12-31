/* global document, innerWidth */
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
const root = process.env.STUDIO_ROOT
const base = 'http://127.0.0.1:' + (process.env.STUDIO_PORT || 8192)
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const errors = []
async function page(options = {}) {
  const p = await (
    await browser.newContext({ viewport: { width: 1536, height: 1024 }, ...options })
  ).newPage()
  p.setDefaultTimeout(10000)
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  p.on('response', (r) => {
    if (r.status() >= 400) console.error('HTTP', r.status(), r.url().split('?')[0])
  })
  p.on('dialog', (d) => d.accept())
  return p
}
const btn = (p, name) => p.getByRole('button', { name, exact: true })
const field = (p, name) => p.getByLabel(name, { exact: true })
async function picture(p, name) {
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(450)
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
    'overflow ' + name,
  )
  await p.screenshot({ path: join(root, name + '.png') })
}
async function manager() {
  const p = await page()
  const requests = []
  p.on('request', (r) => requests.push(r.url()))
  await p.goto(base + '/dashboard/admin')
  await p.locator('.n-login a.n-primary').click()
  await p.locator('#id_username').fill('lab-manager')
  await p
    .locator('#id_password')
    .fill(
      readFileSync(join(process.env.STUDIO_LAB || join(root, 'lab'), 'manager.txt'), 'utf8').trim(),
    )
  await p.locator('input[type=submit]').click()
  await p.locator('.n-stats').first().waitFor()
  assert(
    !requests.some((r) => /GalleryCanvas-|three-core-|physics-engine-|\/engine-parts\//.test(r)),
  )
  return p
}
const mode = process.argv[2]
try {
  if (mode === 'dash') {
    const p = await manager()
    await picture(p, 'admin')
    await p.setViewportSize({ width: 390, height: 844 })
    await picture(p, 'admin-mobile')
    await btn(p, 'فهرست').click()
    await btn(p, 'حالت روشن یا تاریک').click()
    await btn(p, 'داشبورد').click()
    await picture(p, 'dark')
    await p.setViewportSize({ width: 820, height: 1060 })
    await picture(p, 'admin-tablet')
    const local = base.replace('127.0.0.1', 'localhost')
    const a = await p.context().newPage()
    await a.goto(local + '/dashboard/artist')
    await field(a, 'نشانی ایمیل').fill('lab-a@example.org')
    await post(a, 'issue', 'ارسال کد تأیید')
    const mail = await p.context().newPage()
    await mail.goto(local + '/lab-mail/')
    const content = await mail.locator('article p').first().innerText()
    await field(a, 'کد تأیید').fill(content.match(/\d{6}/)[0])
    await post(a, 'verify', 'تأیید کد')
    await a.locator('.n-stats').first().waitFor()
    await picture(a, 'artist-lab')
    await p.reload()
    await p.getByRole('heading', { name: 'داشبورد مدیریت' }).waitFor()
    await btn(a, 'خروج').click()
    await a.locator('.n-login').waitFor()
  }
  const files = readdirSync('public/assets/artworks')
    .filter((f) => /\.(jpg|webp|png)$/i.test(f))
    .slice(0, 12)
    .map((f) => join('public/assets/artworks', f))
  const stamp = String(Date.now())
  let slug = 'atelier-' + stamp
  async function generated(m, id) {
    const { state } = await (await m.request.get(base + '/api/v1/studio/state/')).json()
    const value = state.galleries.find((g) => g.id === id).slug
    assert.match(value, /^(show|gallery)-[a-f0-9]{32}$/)
    return value
  }
  async function post(p, name, label) {
    const pending = p.waitForResponse(
      (r) => r.request().method() === 'POST' && r.url().endsWith('/studio/' + name + '/'),
    )
    await btn(p, label).click()
    const res = await pending
    if (!res.ok()) throw Error(name + ' ' + (await res.text()))
    await p.waitForTimeout(500)
    return res.json()
  }
  async function signin(email, options = {}) {
    const p = await page(options)
    await p.goto(base + '/dashboard/artist')
    await field(p, 'نشانی ایمیل').fill(email)
    await post(p, 'issue', 'ارسال کد تأیید')
    const inbox = await p.context().newPage()
    await inbox.goto(base + '/lab-mail/')
    const msg = await inbox
      .locator('article')
      .filter({ hasText: email })
      .first()
      .locator('p')
      .innerText()
    await inbox.close()
    await field(p, 'کد تأیید').fill(msg.match(/\d{6}/)[0])
    await post(p, 'verify', 'تأیید کد')
    return p
  }
  async function enter(p, name) {
    await btn(p, 'Start exploring').click({ timeout: 45000 })
    await p.locator('.gallery-crosshair').waitFor({ timeout: 25000 })
    await p.waitForTimeout(1200)
    await picture(p, name)
  }
  async function upload(p, n) {
    const input = p.locator('.n-drop input')
    await input.setInputFiles(files.slice(0, n))
    await p
      .locator('.n-picture')
      .nth(n - 1)
      .waitFor({ timeout: 65000 })
    await p.locator('.n-tools [role=status]').waitFor({ state: 'hidden' })
  }
  async function preview(p, name) {
    const wait = p.waitForEvent('popup')
    await p.locator('.n-tools a').first().click()
    const pop = await wait
    await enter(pop, name)
    await pop.close()
  }
  async function rentalWizard(slug, style, days = 30) {
    const email = 'study' + slug + '@example.org'
    const a = await signin(email)
    await field(a, 'نام و نام خانوادگی').fill('نگار آزمون ' + stamp.slice(-4))
    await field(a, 'نام هنری').fill('نقش')
    await post(a, 'profile', 'ذخیره پروفایل')
    await btn(a, 'درخواست اجاره').click()
    if (style) await a.locator('form select').first().selectOption(style)
    assert.equal(await a.locator('[name=artwork_count],[name=duration_days]').count(), 0)
    const offer = a.locator('select[name=offer]')
    await offer.locator('option:not([disabled])').first().waitFor({ state: 'attached' })
    const options = await offer
      .locator('option:not([disabled])')
      .evaluateAll((nodes) => nodes.map((n) => n.value))
    const value = options.find((v) => JSON.parse(v).days === days)
    assert.ok(value)
    await offer.selectOption(value)
    await post(a, 'request', 'ثبت درخواست')
    await a.locator('.n-table').waitFor()
    const ref = await a.locator('td bdi').first().innerText()
    const m = await manager()
    await btn(m, 'درخواست‌های اجاره').click()
    await field(m, 'جست‌وجو').fill(ref)
    await btn(m, 'بررسی').click()
    await post(m, 'review', 'تأیید درخواست')
    await btn(m, 'ساخت نمایشگاه اختصاصی').click()
    await m.locator('input[name=confirmed]').check()
    await btn(m, 'ادامه').click()
    await btn(m, 'ادامه').click()
    await m.locator('input[name=title]').fill('آفتاب آذر')
    assert.equal(await m.locator('input[name=slug]').count(), 0)
    await btn(m, 'ادامه').click()
    await m.locator('form section:not([hidden]) .n-stack').waitFor()
    return { a, m }
  }
  if (mode === 'schedule') {
    const { m, a } = await rentalWizard(slug, 'mini-modern')
    const future = new Date(Date.now() + 86400000)
    await m
      .locator('input[type=datetime-local]')
      .fill(
        new Date(future.getTime() - future.getTimezoneOffset() * 60000).toISOString().slice(0, 16),
      )
    await post(m, 'step', 'ادامه')
    const { id } = await post(m, 'show', 'ساخت پیش‌نویس و ورود به کارگاه')
    slug = await generated(m, id)
    await a.reload()
    await btn(a, 'گالری‌های من').click()
    await btn(a, 'مدیریت آثار').click()
    await upload(a, 1)
    await a.locator('article select').first().selectOption({ index: 1 })
    await post(a, 'save', 'ذخیره پیش‌نویس •')
    await btn(a, 'بازبینی و انتشار').click()
    await post(a, 'submit', 'درخواست انتشار')
    await m.reload()
    await btn(m, 'بازبینی و انتشار').click()
    await post(m, 'schedule', 'تأیید و زمان‌بندی انتشار')
    const visitor = await page()
    assert.equal(
      (await visitor.request.get(base + '/api/v1/galleries/' + slug + '/snapshot/')).status(),
      404,
    )
    await visitor.goto(base)
    const futureCard = visitor.locator('.future-card').first()
    await futureCard.waitFor()
    assert.equal(await futureCard.locator('a,img').count(), 0)
    await visitor.locator('.program-tabs button').last().click()
    assert.equal(await visitor.locator('a.show-card').count(), 0)
    await visitor.locator('#exhibitions').evaluate((el) => el.scrollIntoView())
    await picture(visitor, 'upcoming')
  }
  if (mode === 'directory') {
    const v = await page()
    const requested = []
    v.on('request', (req) => requested.push(req.url()))
    const response = v.waitForResponse((r) => r.url().endsWith('/api/v1/exhibitions/'))
    await v.goto(base)
    const { current } = await (await response).json()
    await v.locator('a.show-card').first().waitFor()
    assert.equal(
      await v.locator('a.show-card').count(),
      current.filter((row) => row.id !== 'noora-gallery').length,
    )
    await picture(v, 'homepage')
    await v.locator('.home-header nav a').first().click()
    await picture(v, 'program')
    await v.locator('footer a[href="/?collection=1"]').click()
    const groups = v.locator('.selection-group')
    await groups.first().waitFor()
    const selected = current.filter((x) => x.count)
    assert.equal(await groups.count(), selected.length)
    for (const [i, row] of selected.entries()) {
      const imgs = await groups
        .nth(i)
        .locator('img')
        .evaluateAll((nodes) => nodes.map((el) => el.src))
      assert.equal(new Set(imgs).size, Math.min(row.count, 3))
    }
    await picture(v, 'selection')
    await v.locator('.collection-card').first().click()
    await v.getByRole('dialog').waitFor()
    await v.keyboard.press('Escape')
    await v.locator('.collection select').selectOption('noora-gallery')
    assert.equal(await v.locator('.collection-card').count(), 3)
    const refresh = v.waitForResponse((r) => r.url().endsWith('/api/v1/exhibitions/'))
    await v.locator('.shuffle-works').click()
    assert((await refresh).ok())
    await v.setViewportSize({ width: 375, height: 812 })
    await picture(v, 'selection-mobile')
    await btn(v, 'Home').click()
    await v.locator('.show-card').first().waitFor()
    await picture(v, 'home-mobile')
    assert(
      !requested.some((u) => /GalleryCanvas-|three-core-|physics-engine-|\/engine-parts\//.test(u)),
    )
    await v.locator('.artist-entry').click()
    await v.locator('.n-login').waitFor()
    assert.equal(new URL(v.url()).pathname, '/dashboard/artist')
  }
  if (mode === 'plans') {
    for (const [style, duration] of [
      ['mini-modern', 30],
      ['mini-luxury', 30],
      ['mini-industrial', 30],
    ]) {
      const { m } = await rentalWizard(slug + '-' + style + '-' + duration, style, duration)
      await m.reload()
      const choice = field(m, 'طرح اجاره')

      await choice.waitFor()
      assert.equal(await choice.locator('option').count(), 1)
      assert.match(await choice.locator('option').innerText(), /۳۰ روز · تا ۵ اثر/)
      await post(m, 'step', 'ادامه')
      await m.reload()
      await post(m, 'show', 'ساخت پیش‌نویس و ورود به کارگاه')
      console.log('PASS contract step', style, duration)
    }
  }
  if (mode === 'rental') {
    const { a, m } = await rentalWizard(slug)
    await picture(m, 'wizard')
    await btn(m, 'ادامه').click()
    await btn(m, 'ساخت پیش‌نویس و ورود به کارگاه').waitFor()
    await m.reload()
    const { id } = await post(m, 'show', 'ساخت پیش‌نویس و ورود به کارگاه')
    slug = await generated(m, id)
    console.log('draft', id, slug)
    await btn(m, 'مدیریت').click()
    const terms = m.locator('select[name=plan]')
    await terms.waitFor()
    assert.equal(await terms.locator('option').count(), 1)
    const start = await m.locator('input[name=start]').inputValue()
    assert.ok(Math.abs(Date.parse(start) - Date.now()) < 5 * 60 * 1000)
    await a.reload()
    await btn(a, 'گالری‌های من').click()
    await btn(a, 'مدیریت آثار').click()
    await upload(a, 5)
    assert.equal(await a.getByText(/قاب خودکار/).count(), 5)
    const selects = a.locator('article select')
    for (let i = 0; i < 5; i++) await selects.nth(i).selectOption({ index: i + 1 })
    await post(a, 'save', 'ذخیره پیش‌نویس •')
    await btn(a, 'دیوارها').click()
    await a.locator('.n-box select').nth(1).selectOption('left')
    await a.locator('.n-strip button').first().dragTo(a.locator('.n-wall button').first())
    await post(a, 'save', 'ذخیره پیش‌نویس •')
    await picture(a, 'wall')
    await preview(a, 'private')
    await btn(a, 'بازبینی و انتشار').click()
    await post(a, 'submit', 'درخواست انتشار')
    await m.reload()
    await btn(m, 'بازبینی و انتشار').click()
    await picture(m, 'review')
    await post(m, 'publish', 'تأیید و انتشار')
    const v = await page()
    await v.goto(base + '/?exhibition=' + slug + '&visit=1')
    await enter(v, 'public')
    await v.keyboard.press('p')
    await btn(v, 'Exit to home').click()
    await v.waitForURL(base + '/')
    await v.locator('#galleries').waitFor()
    await v.locator('a.show-card').first().waitFor()
    const url = base + '/api/v1/galleries/' + slug + '/snapshot/'
    const before = await (await v.request.get(url)).json()
    assert.equal(before.artworks.length, 5)
    await a.reload()
    await a.locator('article input:not([type])').first().fill('عنوان خصوصی')
    await post(a, 'save', 'ذخیره پیش‌نویس •')
    const after = await (await v.request.get(url)).json()
    assert.deepEqual(before, after)
    await btn(a, 'داشبورد').click()
    await picture(a, 'artist')
    const b = await signin('second' + stamp + '@example.org', {
      isMobile: true,
      hasTouch: true,
      viewport: { width: 393, height: 854 },
    })
    await field(b, 'نام و نام خانوادگی').fill('هنرمند دوم')
    await post(b, 'profile', 'ذخیره پروفایل')
    await picture(b, 'second-touch')
    for (const who of [b, v]) {
      for (const path of ['editor', 'preview'])
        assert.equal(
          (await who.request.get(base + '/api/v1/studio/' + path + '/' + id + '/')).status(),
          404,
        )
    }
    console.log('PASS isolated draft and private preview')
  }
  if (mode === 'custom') {
    const m = await manager()
    await btn(m, 'ساخت گالری').click()
    await m.locator('input[name=title]').fill('سه تالار')
    assert.equal(await m.locator('input[name=slug]').count(), 0)
    const { id } = await post(m, 'create', 'ساخت پیش‌نویس')
    slug = await generated(m, id)
    await btn(m, 'نقشه و اتاق‌ها').click()
    await btn(m, 'افزودن چهار جایگاه').click()
    await btn(m, 'تکثیر اتاق').click()
    await btn(m, 'تکثیر اتاق').click()
    await post(m, 'save', 'ذخیره پیش‌نویس •')
    await picture(m, 'floor')
    await btn(m, 'آثار').click()
    await upload(m, 12)
    for (let i = 0; i < 12; i++)
      await m
        .locator('article select')
        .nth(i)
        .selectOption({ index: ((i * 5) % 12) + 1 })
    await post(m, 'save', 'ذخیره پیش‌نویس •')
    await preview(m, 'custom-preview')
    await btn(m, 'بازبینی و انتشار').click()
    await post(m, 'publish', 'تأیید و انتشار')
    const p = await page()
    const url = base + '/api/v1/galleries/' + slug + '/snapshot/'
    const data = await (await p.request.get(url)).json()
    assert.equal(data.rooms.length, 3)
    assert.equal(data.passages.length, 2)
    assert.equal(data.artworks.length, 12)
    await p.goto(base + '/?exhibition=' + slug + '&visit=1')
    await enter(p, 'custom-visit')
    await p.keyboard.down('w')
    for (const n of [2, 3]) {
      await p
        .locator('.visit-hud')
        .filter({ hasText: new RegExp('تالار ' + n.toLocaleString('fa-IR')) })
        .waitFor({ timeout: 45000 })
      console.log('reached', n)
    }
    await p.keyboard.up('w')
    await picture(p, 'third')
    await btn(m, 'آثار').click()
    await m.locator('article select').first().selectOption({ index: 0 })
    await post(m, 'save', 'ذخیره پیش‌نویس •')
    await btn(m, 'بازبینی و انتشار').click()
    await post(m, 'publish', 'تأیید و انتشار')
    const next = await (await p.request.get(url)).json()
    assert.equal(next.artworks.length, 11)
    assert.deepEqual(
      next.artworks,
      data.artworks.filter((w) => w.placement.slot_id !== data.artworks[0].placement.slot_id),
    )
  }
  if (mode === 'touch') {
    const a = await signin('lab-a@example.org', {
      isMobile: true,
      hasTouch: true,
      viewport: { width: 393, height: 854 },
    })
    await btn(a, 'مدیریت آثار').first().tap()
    await a.locator('article').first().waitFor()
    const image = a.locator('article img').first()
    const src = await image.getAttribute('src')
    await a.route('**/studio/upload/', (r) => r.abort('internetdisconnected'), { times: 1 })
    await a.locator('article input[type=file]').first().setInputFiles(files[1])
    await a.locator('.n-error').waitFor()
    await a.reload()
    await a.locator('article').first().waitFor()
    assert.equal(await image.getAttribute('src'), src)
    await btn(a, 'دیوارها').tap()
    await a.locator('.n-strip button').nth(1).tap()
    await a.locator('.n-wall button').first().tap()
    await post(a, 'save', 'ذخیره پیش‌نویس •')
    await picture(a, 'touch-wall')
    assert.notEqual(await a.locator('.n-wall img').getAttribute('src'), src)
    await btn(a, 'فهرست').tap()
    await btn(a, 'خروج').tap()
    await a.locator('.n-login').waitFor()
  }
  assert.deepEqual(errors, [])
  console.log('PASS', mode)
} finally {
  await browser.close()
}
