/* global document, window, innerWidth, DataTransfer, MutationObserver, DragEvent */
// Dedicated disposable lab only. No account data or credentials in logs or captures.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
const mode = process.argv[2]
const lab = process.env.STUDIO_LAB,
  out = join(process.env.STUDIO_ROOT, 'evidence')
assert(existsSync(join(lab, 'phase111.instance')))
assert(
  readFileSync(join(lab, 'phase111.instance')).equals(readFileSync(join(lab, 'instance'))),
  'Start the isolated fixture before running browser scenarios',
)
mkdirSync(out, { recursive: true })
const port = Number(process.env.STUDIO_PORT ?? 8198)
assert(Number.isInteger(port) && port > 0 && port <= 65535)
const base = 'http://127.0.0.1:' + port
const probeResponse = await fetch(base + '/lab-probe/', {
  redirect: 'error',
  signal: AbortSignal.timeout(5000),
})
const instance = readFileSync(join(lab, 'phase111.instance'), 'utf8').trim()
assert(
  instance && probeResponse.ok && (await probeResponse.text()).trim() === instance,
  'Wrong lab instance',
)
const api = base + '/api/v1/',
  studio = api + 'studio/'
const clock = (value = {}) => writeFileSync(join(lab, 'phase111.json'), JSON.stringify(value))
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const errors = []
async function page(mobile = false) {
  const p = await browser
    .newContext({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 960 },
      hasTouch: mobile,
      isMobile: mobile,
      reducedMotion: 'reduce',
    })
    .then((ctx) => ctx.newPage())
  p.setDefaultTimeout(18000)
  p.on('dialog', (d) => d.dismiss())
  p.on('pageerror', (e) => errors.push(e.name))
  await p.route('**/*', (r) =>
    new URL(r.request().url()).origin === base ? r.continue() : r.abort(),
  )
  return p
}
const btn = (p, name) => p.getByRole('button', { name, exact: true })
const field = (p, name) => p.getByLabel(name, { exact: true })
const state = async (p) => (await (await p.request.get(studio + 'state/')).json()).state
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const stamp = String(Date.now())
const mail = (key) => 'local' + key + stamp + '@example.org'
async function post(p, name, label, status = 200) {
  const req = p.waitForResponse(
    (r) => r.url() === studio + name + '/' && r.request().method() === 'POST',
  )
  if (typeof label === 'string') await btn(p, label).click()
  else await label()
  const res = await req
  if (status) assert.equal(res.status(), status, name + ' status ' + res.status())
  await wait(450)
  return res
}
async function rpc(p, action, body, status = 200) {
  const { csrf } = await (await p.request.get(studio + 'state/')).json()
  const res = await p.request.post(studio + action + '/', {
    headers: { 'X-CSRFToken': csrf },
    data: body,
  })
  assert.equal(res.status(), status, action + ' status ' + res.status())
  return res
}
async function manager() {
  const m = await page()
  await m.goto(base + '/dashboard/admin')
  await m.locator('.n-login a.n-primary').click()
  await m.locator('#id_username').fill('lab-manager')
  await m.locator('#id_password').fill(readFileSync(join(lab, 'manager.txt'), 'utf8').trim())
  await m.locator('input[type=submit]').click()
  await m.locator('.n-stats').first().waitFor()
  return m
}
async function login(p, email, expected = 200) {
  await p.goto(base + '/dashboard/artist')
  await field(p, 'نشانی ایمیل').fill(email)
  await post(p, 'issue', 'ارسال کد تأیید', expected)
  if (expected !== 200) return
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
}
async function artist(email, name) {
  const a = await page()
  await login(a, email)
  await post(a, 'verify', 'تأیید کد')
  await field(a, 'نام و نام خانوادگی').fill(name)
  await post(a, 'profile', 'ذخیره پروفایل')
  return a
}
async function offer(p, days = 14) {
  const el = p.locator('select[name=offer]')
  await el.locator('option:not(:disabled)').first().waitFor({ state: 'attached' })
  const val = (
    await el.locator('option:not(:disabled)').evaluateAll((opts) => opts.map((o) => o.value))
  ).find((v) => JSON.parse(v).days === days)
  assert.ok(val)
  await el.selectOption(val)
  const selected = JSON.parse(val)
  assert.equal(selected.price, days * 1000)
  assert.equal(selected.capacity, 5)
  assert.match(await el.locator('option:checked').innerText(), /تومان/)
  return selected
}
async function visibility(p, visible) {
  await p.evaluate((v) => {
    Object.defineProperty(document, 'hidden', { value: !v, configurable: true })
    Object.defineProperty(document, 'visibilityState', {
      value: v ? 'visible' : 'hidden',
      configurable: true,
    })
    document.dispatchEvent(new Event('visibilitychange'))
  }, visible)
}
async function shot(p, name) {
  await p.evaluate(() => document.fonts.ready)
  await wait(300)
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    'overflow ' + name,
  )
  await p.screenshot({
    path: join(out, name + '.png'),
    mask: [
      p.locator(
        'input[type=email],input[type=password],input[autocomplete=one-time-code],.n-profile,.n-toast,.n-login,table,.n-side footer',
      ),
      p.getByText(/@/).filter({ visible: true }),
    ],
  })
}
async function probe() {
  const p = await page()
  await p.goto(base + '/?exhibition=lab-a')
  await btn(p, 'Collection').click()
  await p.locator('.collection-card').first().waitFor()
  await visibility(p, false)
  clock({ visit: new Date(Date.now() + 16 * 86400000).toISOString() })
  const fresh = (await p.request.get(api + 'galleries/lab-a/snapshot/')).status()
  await visibility(p, true)
  await wait(1500)
  const exposed = await p.locator('.collection-card').count()
  console.log('expiry fresh status, visible cached cards', fresh, exposed)
  clock()
  const a = await artist(mail('recover'), 'آزمون بازیابی')
  await btn(a, 'درخواست اجاره').click()
  await a.locator('form select').first().selectOption('mini-luxury')
  await offer(a)
  await a.route(
    '**/studio/request/',
    async (r) => {
      assert.equal((await r.fetch()).status(), 200)
      await r.abort()
    },
    { times: 1 },
  )
  await btn(a, 'ثبت درخواست').click()
  await a.locator('.n-toast').filter({ hasText: 'ارتباط' }).waitFor()
  const retry = await post(a, 'request', 'ثبت درخواست', 0)
  const count = (await state(a)).requests.length
  console.log('lost artist response retry status, persisted count', retry.status(), count)
  const m = await manager()
  const g = (await state(m)).galleries.find((g) => g.slug === 'lab-a')
  await m.goto(base + '/dashboard/admin#edit/' + g.id)
  const title = field(m, 'عنوان')
  await title.fill('Unsaved Probe')
  await btn(m, 'داشبورد').click()
  await wait(450)
  if (!(await title.count())) {
    await m.goBack()
    await title.waitFor()
  }
  const kept = (await title.inputValue()) === 'Unsaved Probe'
  console.log('unsaved draft retained on cancelled navigation', kept)
  const before = await a.context().newPage()
  await before.goto(base + '/dashboard/artist')
  await before.locator('.n-stats').first().waitFor()
  await post(a, 'logout', 'خروج')
  await before.bringToFront()
  await wait(700)
  const stale = await before.locator('.n-stats').count()
  console.log('earlier session dashboard still present after logout', stale)
  if (mode !== 'before') {
    assert.deepEqual(
      [fresh, exposed, retry.status(), count, kept, stale],
      [404, 0, 200, 1, true, 0],
    )
  }
}
const iso = (t) => new Date(t).toISOString()
const day = 86400000
const doc = async (p, id) => (await p.request.get(studio + 'editor/' + id + '/')).json()
const gallery = async (p, id) => (await state(p)).galleries.find((g) => g.id === id)
const editUrl = (role, id, tab) => base + '/dashboard/' + role + '#edit/' + id + '/' + tab
async function focusCheck(p) {
  await p.keyboard.press('Tab')
  assert.ok(
    await p.evaluate(
      () =>
        document.activeElement !== document.body &&
        document.activeElement.getBoundingClientRect().width > 0,
    ),
  )
}
async function auth() {
  const p = await page(true)
  clock({ fail: true })
  await login(p, mail('failed'), 503)
  await p.getByText(/ارسال ایمیل در حال حاضر/).waitFor()
  clock()
  await login(p, mail('expired'))
  clock({ auth: iso(Date.now() + day) })
  await post(p, 'verify', 'تأیید کد', 400)
  await p.getByText(/کد معتبر نیست/).waitFor()
  clock()
  const a = await artist(mail('return'), 'بازگشت آزمایشی')
  const id = (await state(a)).me.id
  await post(a, 'logout', 'خروج')
  await wait(61000)
  await login(a, mail('return'))
  await post(a, 'verify', 'تأیید کد')
  assert.equal((await state(a)).me.id, id)
  await post(a, 'logout', 'خروج')
  clock()
  await login(a, mail('other'))
  await post(a, 'verify', 'تأیید کد')
  assert.notEqual((await state(a)).me.id, id)
  assert.equal(await a.getByText('بازگشت آزمایشی').count(), 0)
}
async function request(m, a, key) {
  const second = key === 'B',
    days = second ? 30 : 14
  let ref, chosen
  if (second) {
    const p = await page(true)
    await p.goto(base)
    await p.locator('[data-gallery="mini-luxury"] .rent-link').tap()
    chosen = await offer(p, days)
    await shot(p, 'offer')
    await p.locator('[name=name]').fill('آزمون ب')
    await p.locator('[name=contact]').fill(mail(key))
    await btn(p, 'ثبت درخواست').tap()
    ref = await p.locator('output').innerText()
    await p.close()
  } else {
    await btn(a, 'درخواست اجاره').click()
    await a.locator('form select').first().selectOption('mini-luxury')
    chosen = await offer(a)
    const plan = (await state(m)).plans.find((p) => p.id === chosen.id)
    await rpc(m, 'plan', { ...plan, active: false })
    try {
      await post(a, 'request', 'ثبت درخواست', 400)
      assert.equal((await state(a)).requests.length, 0)
      await a.locator('.n-toast').filter({ hasText: 'طرح' }).waitFor()
    } finally {
      await rpc(m, 'plan', plan)
    }
    await post(a, 'request', 'ثبت درخواست')
    ref = await a.locator('td bdi').first().innerText()
    assert.equal((await state(a)).requests.length, 1)
  }
  await m.goto(base + '/dashboard/admin#requests')
  await field(m, 'جست‌وجو').fill(ref)
  await btn(m, 'بررسی').click()
  const r = (await state(m)).requests.find((r) => r.reference === ref)
  assert.deepEqual(
    [r.plan, r.duration_days, r.artwork_count, r.price, r.status],
    [chosen.id, days, 5, days * 1000, 'pending'],
  )
  await m.getByText(/تومان/).first().waitFor()
  await post(m, 'review', 'تأیید درخواست')
  await btn(m, 'ساخت نمایشگاه اختصاصی').click()
  if (second) await m.locator('input[name=invite]').fill(mail(key))
  else await m.locator('input[name=confirmed]').check()
  await btn(m, 'ادامه').click()
  await btn(m, 'ادامه').click()
  await m.locator('input[name=title]').fill('Exhibit ' + key + ' ' + stamp.slice(-5))
  await btn(m, 'ادامه').click()
  const term = field(m, 'طرح اجاره')
  await term.waitFor()
  assert.equal(await term.locator('option').count(), 1)
  assert.equal(Number(await term.inputValue()), chosen.id)
  const start = new Date(Date.now() + (second ? day : -120000))
  await m
    .locator('input[type=datetime-local]')
    .fill(iso(+start - start.getTimezoneOffset() * 60000).slice(0, 16))
  await post(m, 'step', 'ادامه')
  await m.locator('select[name=mode]').selectOption('artist')
  const { id } = await (await post(m, 'show', 'ساخت پیش‌نویس و ورود به کارگاه')).json()
  const g = await gallery(m, id)
  assert.deepEqual([g.quote.price, g.quote.capacity, g.quote.days], [chosen.price, 5, days])
  console.log('wizard', key, id)
  return id
}
async function work(p, key, i) {
  const data = await p.evaluate(
    ([key, i]) => {
      const c = document.createElement('canvas')
      c.width = [720, 400, 560][i % 3]
      c.height = [400, 720, 560][i % 3]
      const ctx = c.getContext('2d')
      ctx.fillStyle = key === 'A' ? '#146095' : '#a32e2e'
      ctx.fillRect(0, 0, c.width, c.height)
      ctx.fillStyle = '#ffecbb'
      ctx.font = 'bold 110px sans-serif'
      ctx.fillText(key + '-' + i, 40, c.height / 2)
      return c.toDataURL('image/png').split(',')[1]
    },
    [key, i],
  )
  return {
    name: key + '-' + i + '.png',
    mimeType: 'image/png',
    buffer: Buffer.from(data, 'base64'),
  }
}
async function ready(p) {
  await p.locator('.n-tools [role=status]').waitFor({ state: 'hidden', timeout: 60000 })
}
async function save(p) {
  await post(p, 'save', 'ذخیره پیش‌نویس •')
  await ready(p)
}
async function art(p, key, id) {
  await p.goto(editUrl('artist', id, 'art'))
  const input = p.locator('.n-drop input')
  const bad = { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('bad') }
  await post(p, 'upload', () => input.setInputFiles(bad), 400)
  await p
    .getByText(/تصویر.*معتبر نیست/)
    .first()
    .waitFor()
  await ready(p)
  const files = await Promise.all([0, 1, 2, 3, 4].map((i) => work(p, key, i)))
  await input.setInputFiles(files)
  await p.locator('article .n-picture').nth(4).waitFor({ timeout: 65000 })
  await ready(p)
  assert(await input.isDisabled())
  await p.locator('.n-drop').evaluate((el) => {
    const dataTransfer = new DataTransfer()
    dataTransfer.items.add(new File(['x'], '6.png', { type: 'image/png' }))
    el.dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true }))
  })
  await p
    .getByText(/بیشتر از ظرفیت/)
    .first()
    .waitFor()
  const before = await doc(p, id)
  const replace = p.locator('article input[type=file]').first()
  await post(p, 'upload', () => replace.setInputFiles(bad), 400)
  await ready(p)
  assert.deepEqual((await doc(p, id)).doc.works, before.doc.works)
  await post(p, 'upload', async () => replace.setInputFiles(await work(p, key, 6)))
  await ready(p)
  assert.notEqual((await doc(p, id)).doc.works[0].asset, before.doc.works[0].asset)
  const slots = p.locator('article select')
  for (let i = 0; i < 5; i++) await slots.nth(i).selectOption({ index: i + 1 })
  const title = field(p, 'عنوان اثر').first()
  await title.fill(key + '-edited')
  await save(p)
  await slots.first().selectOption({ index: 0 })
  await save(p)
  assert.ok(!(await doc(p, id)).doc.works[0].slot)
  await slots.first().selectOption({ index: 1 })
  await save(p)
  const placed = await doc(p, id)
  assert.equal(new Set(placed.doc.works.map((w) => w.slot)).size, 5)
  await p.reload()
  await title.waitFor()
  assert.equal(await title.inputValue(), key + '-edited')
  assert.deepEqual((await doc(p, id)).doc.works, placed.doc.works)
  await shot(p, 'artist')
  await p.setViewportSize({ width: 390, height: 844 })
  await shot(p, 'artist-mobile')
  await p.setViewportSize({ width: 1440, height: 960 })
  const preview = await p.context().newPage()
  await preview.goto(base + '/?preview=' + id + '&visit=1')
  await btn(preview, 'Start exploring').click({ timeout: 60000 })
  await preview.locator('.gallery-crosshair').waitFor({ timeout: 60000 })
  await shot(preview, 'preview-' + key)
  await preview.close()
  await btn(p, 'بازبینی و انتشار').click()
  await post(p, 'submit', 'درخواست انتشار')
  console.log('submitted', key)
}
async function publication(m, p, key, id) {
  const url = editUrl('admin', id, 'review')
  await m.goto(url)
  if (key === 'A') {
    await field(m, 'توضیح برای هنرمند').fill('ویرایش عنوان اول')
    await post(m, 'changes', 'درخواست اصلاح')
    await p.reload()
    await p
      .getByText(/ویرایش عنوان اول/)
      .first()
      .waitFor()
    await field(p, 'عنوان اثر').first().fill('A-corrected')
    await save(p)
    await btn(p, 'بازبینی و انتشار').click()
    await post(p, 'submit', 'درخواست انتشار')
    await m.reload()
  }
  await post(m, 'approved', 'تأیید آثار')
  await ready(m)
  if (key === 'B') await post(m, 'schedule', 'تأیید و زمان‌بندی انتشار')
  else await post(m, 'publish', 'تأیید و انتشار')
  const g = await gallery(p, id)
  assert(g.listed)
  assert.equal(g.published, key === 'A')
  assert(g.starts && g.ends)
  await p.goto(base + '/dashboard/artist#shows')
  await p.getByText(g.title, { exact: true }).first().waitFor()
  const link = p.locator('a[href*="' + g.slug + '"]')
  if (key === 'A') await link.first().waitFor()
  else assert.equal(await link.count(), 0)
  assert.match(await p.locator('article.n-tile p').first().innerText(), /تا/)
  const r = (await state(p)).requests[0]
  assert.deepEqual(
    [r.show, r.price, r.artwork_count, r.duration_days],
    [id, key === 'A' ? 14000 : 30000, 5, key === 'A' ? 14 : 30],
  )
  console.log('published', key, g.slug)
  return g
}
const snapshot = (g) => api + 'galleries/' + g.slug + '/snapshot/'
const pairFile = join(process.env.STUDIO_ROOT, 'pair.json')
async function pair() {
  // Keep each customer in a distinct browser context.
  const m = await manager()
  m.removeAllListeners('dialog')
  m.on('dialog', (d) => d.accept())
  await focusCheck(m)
  await shot(m, 'admin')
  await m.setViewportSize({ width: 390, height: 844 })
  await shot(m, 'admin-mobile')
  await m.setViewportSize({ width: 1440, height: 960 })
  const list = [],
    people = []
  for (const key of ['A', 'B']) {
    let p = key === 'A' ? await artist(mail(key), 'آزمون الف') : null
    const id = await request(m, p, key)
    if (!p) {
      p = await artist(mail(key), 'آزمون ب')
      await post(p, 'claim', 'پذیرش دعوت')
    }
    people.push(p)
    await art(p, key, id)
    const g = await publication(m, p, key, id)
    list.push(g)
  }
  const [a, b] = list
  assert.notEqual(a.slug, b.slug)
  assert.equal(a.style, b.style)
  assert(Date.parse(a.ends) < Date.parse(b.ends))
  writeFileSync(
    pairFile,
    JSON.stringify(
      list.map(({ id, slug, title, starts, ends }) => ({ id, slug, title, starts, ends })),
    ),
  )
  for (const [i, g] of list.entries()) {
    const stranger = people[1 - i]
    const { doc: d, revision } = await doc(m, g.id)
    for (const path of [
      'editor/' + g.id,
      'preview/' + g.id,
      'image/' + g.id + '/' + d.works[0].asset,
    ]) {
      assert.equal((await stranger.request.get(studio + path + '/')).status(), 404)
    }
    await rpc(stranger, 'save', { gallery: g.id, revision, works: [] }, 403)
    assert.equal((await doc(m, g.id)).revision, revision)
  }
  const preview = await people[1].context().newPage()
  await preview.goto(base + '/?preview=' + b.id)
  await btn(preview, 'Collection').click()
  await preview.locator('.collection-card').first().waitFor()
  await post(people[1], 'logout', 'خروج')
  await btn(preview, 'Try again').waitFor()
  assert.equal(await preview.locator('.collection-card').count(), 0)
  const owner = (await state(people[0])).me.id
  await rpc(m, 'account', { id: owner, active: false })
  try {
    assert.equal((await people[0].request.get(studio + 'editor/' + a.id + '/')).status(), 404)
    assert.equal((await m.request.get(snapshot(a))).status(), 200)
  } finally {
    await rpc(m, 'account', { id: owner, active: true })
  }
}
async function timing() {
  const p = await page()
  await p.unrouteAll()
  await p.addInitScript(() => {
    window.firstSeen = {}
    new MutationObserver(() => {
      for (const selector of ['.home-header', '.show-card', '.gallery-crosshair']) {
        if (
          !window.firstSeen[selector] &&
          document.querySelector(selector)?.getBoundingClientRect().width
        )
          window.firstSeen[selector] = Math.round(performance.now())
      }
    }).observe(document, { childList: true, subtree: true })
  })
  for (const tag of ['cold', 'warm']) {
    const requests = []
    const watch = (req) => requests.push(req.url())
    p.on('request', watch)
    await p.goto(base)
    await p.locator('.home-header').first().waitFor()
    await p.locator('.show-card').first().waitFor()
    await p.locator('[data-gallery="main"]').getByText('۶ اتاق و ۲۴ اثر').waitFor()
    await focusCheck(p)
    await shot(p, 'home')
    p.off('request', watch)
    assert(!requests.some((u) => /GalleryCanvas-|three-core-|physics-engine-|engine-parts/.test(u)))
    const metrics = await p.evaluate(() => ({
      fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0].startTime),
      ...window.firstSeen,
      api: Math.round(
        performance.getEntriesByType('resource').find((e) => e.name.endsWith('/exhibitions/'))
          .responseEnd,
      ),
    }))
    const [origin, start] = await p.evaluate(() => [
      performance.timeOrigin,
      performance.timeOrigin + performance.now(),
    ])
    await p.locator('[data-gallery="main"] a').first().click()
    await btn(p, 'Start exploring').click({ timeout: 90000 })
    await p.locator('.gallery-crosshair').waitFor({ timeout: 60000 })
    await wait(400)
    const controls = await p.evaluate(
      () => performance.timeOrigin + window.firstSeen['.gallery-crosshair'],
    )
    assert(controls > start)
    console.log(
      tag,
      JSON.stringify({
        ...metrics,
        controls: Math.round(controls - origin),
        enterToControls: Math.round(controls - start),
      }),
    )
    await p.goto('about:blank')
  }
}
const direct = (g) => base + '/?exhibition=' + g.slug
const program = async (p) => (await p.request.get(api + 'exhibitions/')).json()
async function phase(p, g, when, status, img) {
  clock({ visit: iso(when) })
  const active = status === 'open'
  const directory = await program(p)
  const row = directory.current.find((c) => c.id === g.slug)
  const upcoming = directory.upcoming.find((c) => c.title === g.title)
  assert.equal(!!row, active)
  assert.equal(!!upcoming, status === 'future')
  if (upcoming) assert.deepEqual(Object.keys(upcoming).sort(), ['opens', 'title'])
  const url = snapshot(g)
  const res = await p.request.get(url)
  assert.equal(res.status(), active ? 200 : 404)
  const check = await p.request.get(url.replace('snapshot/', 'availability/'))
  assert.equal(check.status(), res.status())
  assert.match(check.headers()['cache-control'], /no-store/)
  if (active) {
    const data = await res.json()
    const key = g.title.includes(' A ') ? 'A' : 'B'
    assert.equal(data.artworks.length, 5)
    assert(data.artworks.every((w) => w.title.startsWith(key + '-')))
    assert.equal(data.gallery.title, g.title)
    assert.equal(row.count, 5)
    img = new URL(data.artworks[0].image_url, base).href
    assert.equal(new URL(img).origin, base)
  }
  assert(img)
  const file = await p.request.get(img)
  assert.equal(file.status(), res.status())
  await p.goto(direct(g))
  if (active) {
    await btn(p, 'Collection').click()
    const cards = p.locator('.collection-card')
    await cards.nth(4).waitFor()
    assert.equal(await cards.count(), 5)
    await cards.first().click()
    await p.getByRole('dialog').waitFor()
  } else {
    await btn(p, 'Try again').waitFor()
    assert.equal(await p.locator('.collection-card').count(), 0)
  }
  console.log(g.id, iso(when), status, res.status(), file.status())
  return img
}
async function visitor() {
  const [a, b] = JSON.parse(readFileSync(pairFile))
  const m = await manager(),
    v = await page(),
    home = await page(true)
  const start = Date.parse(b.starts),
    end = Date.parse(a.ends)
  clock({ visit: iso(start - 60000) })
  await home.goto(base)
  const future = home.locator('.future-card').filter({ hasText: b.title })
  await future.waitFor()
  assert.equal(await future.locator('a,img').count(), 0)
  await home.locator('.program-tabs button').last().tap()
  await future.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await shot(home, 'upcoming')
  await home.locator('.program-tabs button').first().tap()
  const imgA = await phase(v, a, Date.parse(a.starts), 'open')
  await shot(v, 'customer-A')
  const imgB = await phase(v, b, start, 'open')
  await shot(v, 'customer-B')
  await phase(v, b, start - 1, 'future', imgB)
  clock({ visit: iso(start) })
  await btn(v, 'Try again').click()
  await btn(v, 'Collection').waitFor()
  await visibility(home, false)
  await visibility(home, true)
  await home.locator('a.show-card').filter({ hasText: b.title }).waitFor()
  await v.goto(direct(a))
  await btn(v, 'Collection').waitFor()
  await v.goto(direct(b))
  await btn(v, 'Collection').waitFor()
  await v.reload()
  await btn(v, 'Collection').waitFor()
  assert(!(await v.locator('body').innerText()).includes(a.title.toUpperCase()))
  await v.goBack()
  await btn(v, 'Collection').waitFor()
  assert((await v.locator('body').innerText()).includes(a.title.toUpperCase()))
  await v.locator('.landing-links a').first().click()
  await v.waitForURL(base + '/')
  await v.goto(base + '/?exhibition=missing-show')
  await btn(v, 'Try again').waitFor()
  assert(!(await v.locator('body').innerText()).includes(a.title.toUpperCase()))
  await phase(v, a, start + 1000, 'open')
  const suspend = async (value) =>
    rpc(m, 'suspend', { value, gallery: a.id, revision: (await doc(m, a.id)).revision })
  await suspend(true)
  try {
    await visibility(v, false)
    await visibility(v, true)
    await btn(v, 'Try again').waitFor()
    await phase(v, a, start + 2000, 'closed', imgA)
    await phase(v, b, start + 2000, 'open')
  } finally {
    await suspend(false)
  }
  // Test the automatic deadline with no tab events.
  const other = await page()
  await phase(other, a, end - 6000, 'open')
  clock({ visit: iso(end - 1) })
  for (const url of [snapshot(a), imgA]) assert.equal((await v.request.get(url)).status(), 200)
  const renewed = (await state(m)).contracts.some(
    (c) => c.gallery === a.id && Date.parse(c.start) > end,
  )
  await phase(v, a, end, renewed ? 'future' : 'closed', imgA)
  await btn(other, 'Try again').waitFor()
  assert.equal(await other.getByRole('dialog').count(), 0)
  await phase(v, b, end, 'open', imgB)
  await visibility(home, false)
  await visibility(home, true)
  await home.locator('a.show-card').filter({ hasText: b.title }).waitFor()
  assert.equal(await home.locator('a.show-card').filter({ hasText: a.title }).count(), 0)
  await shot(other, 'expired')
  clock()
}
async function revoke() {
  const m = await manager()
  const a = await page()
  await login(a, 'lab-a@example.org')
  await post(a, 'verify', 'تأیید کد')
  const s = await state(a)
  const { id } = s.galleries.find((g) => g.slug === 'lab-a')
  const preview = await a.context().newPage()
  const active = await a.context().newPage()
  await active.clock.install()
  await active.goto(base + '/?preview=' + id)
  await btn(active, 'Collection').click()
  await active.locator('.collection-card').first().waitFor()
  await preview.goto(base + '/?preview=' + id)
  await btn(preview, 'Collection').click()
  const cards = preview.locator('.collection-card')
  await cards.first().waitFor()
  await visibility(preview, false)
  await rpc(m, 'account', { id: s.me.id, active: false })
  try {
    assert.equal((await preview.request.get(studio + 'preview/' + id + '/')).status(), 404)
    await visibility(preview, true)
    await wait(1500)
    console.log('Private cards after account suspension', await cards.count())
    assert.equal(await cards.count(), 0)
    await btn(preview, 'Try again').waitFor()
    await active.clock.fastForward(32000)
    await btn(active, 'Try again').waitFor()
    assert.equal(await active.locator('.collection-card').count(), 0)
  } finally {
    await rpc(m, 'account', { id: s.me.id, active: true })
  }
}
async function guard() {
  const m = await manager()
  const g = (await state(m)).galleries.find((g) => g.slug === 'lab-a')
  const v = await page()
  await v.clock.install()
  await v.goto(base)
  const card = v.locator('a.show-card[href*="lab-a"]')
  await card.waitFor()
  const suspend = async (value) =>
    rpc(m, 'suspend', { value, gallery: g.id, revision: (await doc(m, g.id)).revision })
  let stale
  await suspend(true)
  try {
    await v.clock.fastForward(32000)
    await wait(1800)
    assert.equal((await v.request.get(snapshot(g))).status(), 404)
    stale = await card.count()
    console.log('stale listed after 32s suspension', stale)
  } finally {
    await suspend(false)
  }
  const { id } = await (
    await rpc(m, 'create', {
      title: 'Owner marker',
      description: 'Private marker',
      style: 'custom',
    })
  ).json()
  const src = await doc(m, id)
  src.doc.rooms[0].title = 'Private room marker'
  await rpc(m, 'save', { gallery: id, revision: src.revision, ...src.doc })
  await m.goto(base + '/dashboard/admin#create/' + id)
  await m.reload()
  await m.getByText(/معماری و جایگاه‌ها/).waitFor()
  const title = await m.locator('[name=title]').inputValue()
  const description = await m.locator('textarea[name=description]').inputValue()
  const leaked = title.includes('Owner marker') || description.includes('Private marker')
  console.log('customer text defaults carried across copy', leaked)
  const { id: copy } = await (
    await rpc(m, 'create', { copy: id, title: 'Copy', style: 'custom', template: true })
  ).json()
  const roomCopied = (await doc(m, copy)).doc.rooms[0].title === 'Private room marker'
  console.log('private room name carried across copy', roomCopied)
  if (mode !== 'guardBefore') assert.deepEqual([stale, leaked, roomCopied], [0, false, false])
}
async function renew() {
  const [a, b] = JSON.parse(readFileSync(pairFile))
  const m = await manager(),
    v = await page()
  const get = async () => gallery(m, a.id)
  const action = async (name, data, status = 200) =>
    rpc(m, name, { gallery: a.id, revision: (await doc(m, a.id)).revision, ...data }, status)
  const g = await get()
  const plan = (await state(m)).plans.find((p) => p.id === g.plan)
  assert(plan && plan.days === 14)
  await rpc(m, 'plan', { ...plan, price: 16000 })
  try {
    const contracts = (await state(m)).contracts.filter((c) => c.gallery === g.id)
    assert.equal(contracts.find((c) => Date.parse(c.start) === Date.parse(g.starts)).price, 14000)
  } finally {
    await rpc(m, 'plan', plan)
  }
  const newTitle = a.title.endsWith(' Gallery') ? a.title.slice(0, -8) : a.title + ' Gallery'
  const before = await doc(m, a.id)
  await action('save', { ...before.doc, title: newTitle })
  await action('publish', {})
  assert.equal((await get()).slug, a.slug)
  a.title = newTitle
  writeFileSync(pairFile, JSON.stringify([a, b]))
  const end = Date.parse(a.ends)
  const terms = { plan: plan.id, price: 14000, days: 14, capacity: 5 }
  const img = await phase(v, a, end - 60000, 'open')
  await action('renew', { ...terms, start: iso(end - 1000) }, 400)
  const start = end + day
  const check = await state(m)
  const exists = check.contracts.find((c) => c.gallery === g.id && Date.parse(c.start) === start)
  if (!exists) await action('renew', { ...terms, start: iso(start) })
  assert.equal((await state(m)).contracts.filter((c) => c.gallery === a.id).length, 2)
  await phase(v, a, end, 'future', img)
  await phase(v, b, end, 'open')
  await phase(v, a, start - 1, 'future', img)
  clock({ visit: iso(start) })
  await btn(v, 'Try again').click()
  await btn(v, 'Collection').waitFor()
  await phase(v, a, start, 'open')
  await phase(v, a, start + 14 * day, 'closed', img)
  const finish = Date.parse(b.ends)
  const imgB = await phase(v, b, finish - 60000, 'open')
  await phase(v, b, finish, 'closed', imgB)
  console.log('renewal gap, overlap, immutable price, stable slug')
}
async function walk() {
  const v = await page()
  const at = async (text) => {
    await v.getByTestId('gallery-location').filter({ hasText: text }).waitFor({ timeout: 60000 })
    console.log('reached', text)
  }
  async function turn(oldKey, side, passage, room) {
    // Slide along the side wall to the opening, then walk straight.
    await v.keyboard.up(oldKey)
    await v.keyboard.down(side)
    await wait(3500)
    await v.keyboard.down(oldKey)
    await at(passage)
    await v.keyboard.up(oldKey)
    await at(room)
  }
  for (const upper of [true, false]) {
    await v.goto(base + '/?visit=1')
    await btn(v, 'Start exploring').click({ timeout: 60000 })
    await v.locator('.gallery-crosshair').waitFor({ timeout: 45000 })
    await at('Room 01')
    await v.keyboard.down('w')
    await at('Room 02')
    if (upper) {
      await at('Stairs 02 ↔ 03')
      await at('Room 03')
      await turn('w', 'a', 'Passage 03 ↔ 04', 'Room 04')
      await v.keyboard.up('a')
    } else {
      await turn('w', 'd', 'Stairs 02 ↔ 05', 'Room 05')
      await turn('d', 's', 'Passage 05 ↔ 06', 'Room 06')
      await v.keyboard.up('s')
    }
    await shot(v, upper ? 'upper' : 'lower')
  }
}
async function live() {
  const [a, b] = JSON.parse(readFileSync(pairFile))
  clock({ visit: iso(Date.parse(b.starts) + 60000) })
  const v = await page()
  for (const [key, g] of [
    ['A', a],
    ['B', b],
  ]) {
    await v.goto(direct(g) + '&visit=1')
    await btn(v, 'Start exploring').click({ timeout: 60000 })
    await v.locator('.gallery-crosshair').waitFor({ timeout: 45000 })
    await wait(1000)
    await shot(v, 'live-' + key)
    if (key === 'A') {
      // Simulate resuming a hidden 3D tab at the exact end of A.
      await visibility(v, false)
      clock({ visit: a.ends })
      await visibility(v, true)
      await btn(v, 'Try again').waitFor()
      assert.equal(await v.locator('canvas').count(), 0)
    }
  }
}
if (mode !== 'walk') clock()
try {
  const cases = {
    revoke,
    walk,
    renew,
    live,
    guardBefore: guard,
    guard,
    visitor,
    timing,
    pair,
    auth,
    before: probe,
    after: probe,
  }
  await cases[mode]()
  assert.deepEqual(errors, [])
  console.log('PASS', mode)
} catch (e) {
  console.error(
    'FAIL',
    mode,
    e.name,
    e.message.split('\n')[0].replace(/\S+@\S+/g, '[redacted]'),
    e.stack
      .split('\n')
      .filter((l) => l.trim().startsWith('at '))
      .slice(0, 3),
  )
  process.exitCode = 1
} finally {
  if (mode !== 'walk') clock()
  await browser.close()
}
