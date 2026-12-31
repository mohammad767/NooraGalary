/* global document, MouseEvent, window */
// Real production build. No study parameters, pose hooks or debug overlay.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
const base = process.env.MINI_ORIGIN ?? 'http://127.0.0.1:8190/'
const folder = process.env.MINI_OUTPUT ?? 'mini-review.local/controls'
await mkdir(folder, { recursive: true })
const order = process.argv.includes('--order')
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
try {
  for (const touch of order ? [false] : [false, true]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 412, height: 850 } : { width: 1200, height: 800 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: 'reduce',
    })
    page.setDefaultTimeout(16000)
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    const session = await page.context().newCDPSession(page)
    const send = (type, x, y) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
      })
    const button = (name) => page.getByRole('button', { name })
    const click = (el) => (touch ? el.tap() : el.click())
    const press = (name) => click(button(name))
    const seat = (s) => page.locator('[data-seat="' + s + '"]').waitFor()
    const pause = () => (touch ? press('Pause visit') : page.keyboard.press('p'))
    async function turn(dx, dy) {
      if (touch) {
        const x = dx > 0 ? 52 : 352
        await send('touchStart', x, 395)
        await send('touchMove', x + dx, 395 + dy)
        await send('touchEnd')
      } else
        await page.evaluate(
          ([movementX, movementY]) =>
            document.dispatchEvent(new MouseEvent('mousemove', { movementX, movementY })),
          [dx, dy],
        )
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve(true))),
          ),
      )
    }
    for (const id of order
      ? ['lab-c']
      : ['main', 'mini-modern', 'mini-industrial', 'mini-luxury']) {
      console.log('Test', touch ? 'touch' : 'desktop', id)
      const url =
        base +
        (order
          ? '?exhibition=lab-c&visit=1'
          : id === 'main'
            ? '?visit=1'
            : '?sample=' + id + '&visit=1')
      if (!order) {
        await page.goto(base)
        const card = page.locator('[data-gallery="' + id + '"]')
        await click(card.locator('a').first())
        await page.waitForURL(url)
        await button('Start exploring').waitFor()
        await page.reload()
      } else await page.goto(url)
      await press('Start exploring')
      await page.locator('.gallery-crosshair').waitFor()
      const hud = page.locator('.visit-hud')
      if (!touch) {
        assert.match(await page.locator('.visit-hint').innerText(), /Double-click/)
        assert.equal(await page.locator('kbd').filter({ hasText: /^E$/ }).count(), 0)
      }
      assert.ok((await hud.innerText()).includes('0 / ' + (id === 'main' ? 24 : 5) + ' viewed'))
      assert.equal(await page.locator('canvas[data-pose]').count(), 0)
      if (id === 'main') {
        // The touch target is intentionally to the right of the crosshair.
        await turn(touch ? 198 : 709, touch ? -16 : -48)
        if (!touch) {
          await page.keyboard.press('e')
          await page.waitForTimeout(500)
          assert.equal(await page.locator('.artwork-panel').count(), 0)
          await page.locator('.gallery-crosshair').waitFor()
        }
        await page.screenshot({ path: folder + '/main-' + touch + '.png' })
        for (let i = 0; i < 2; i++) {
          if (touch) await page.touchscreen.tap(335, 425)
          else {
            await page.mouse.down()
            await page.mouse.up()
          }
        }
        await page.getByRole('heading', { name: 'Wheat Field with Cypresses' }).waitFor()
        await press('Close artwork information')
        await page.locator('.gallery-crosshair').waitFor()
        assert.match(await hud.innerText(), /1 \/ 24 viewed/)
      } else {
        if (touch) {
          const b = await button('Move forward').boundingBox()
          await send('touchStart', b.x + b.width / 2, b.y + b.height / 2)
        } else await page.keyboard.down('w')
        await seat('available')
        if (touch) await send('touchEnd')
        else await page.keyboard.up('w')
        if (touch) await press('Sit down')
        else await page.keyboard.press('f')
        await seat('seated')
        let x = 0,
          y = 0
        const step = touch ? 0.006 : 0.002
        for (const [angle, index] of [
          [0, 1],
          [0.88, 5],
          [1.598, 4],
          [Math.PI, 0],
          [Math.PI * 2 - 1.598, 2],
          [Math.PI * 2 - 0.88, 3],
          [Math.PI * 2, 1],
        ]) {
          const target = Math.round(angle / step),
            pitch = Math.round(-0.14 / step)
          await turn(target - x, pitch - y)
          x = target
          y = pitch
          if (!index) continue
          const title = order
            ? 'C study ' + index
            : ['Red Solstice', 'Fields of Ochre', 'Blue Distance', 'Breakwater', 'Olive Valley'][
                index - 1
              ]
          // With pointer lock a mouse move to screen centre would rotate the camera.
          const inspect = async () => {
            if (touch) return page.touchscreen.tap(206, 425)
            await page.mouse.down()
            await page.mouse.up()
          }
          if (index === 1 && angle === 0) {
            await inspect()
            await page.waitForTimeout(500)
            assert.equal(await page.locator('.artwork-panel').count(), 0)
          }
          if (index === 4 && !touch) {
            await page.keyboard.press('e')
            await page.waitForTimeout(500)
            assert.equal(await page.locator('.artwork-panel').count(), 0)
            await page.locator('.gallery-crosshair').waitFor()
          }
          if (index === 4 && touch) await press('Inspect artwork')
          else {
            await inspect()
            await inspect()
          }
          await page
            .getByRole('heading', { name: title })
            .waitFor({ timeout: 9000 })
            .catch(async (e) => {
              await page.screenshot({ path: folder + '/inspect-fail.png' })
              console.log(await page.locator('body').innerText())
              throw e
            })
          if (index === 1 && angle === 0) {
            await press('نمایش تمام‌صفحه')
            const zoom = page.locator('.art-zoom')
            await zoom.locator('img').evaluate((img) => img.decode())
            assert.equal(await page.locator('.artwork-panel__content').count(), 0)
            if (touch) {
              const pinch = (type, delta) =>
                session.send('Input.dispatchTouchEvent', {
                  type,
                  touchPoints: [
                    { x: 206 - delta, y: 425, id: 1 },
                    { x: 206 + delta, y: 425, id: 2 },
                  ],
                })
              await pinch('touchStart', 40)
              await pinch('touchMove', 110)
              await send('touchEnd')
            } else {
              await page.mouse.move(600, 400)
              await page.mouse.wheel(0, -510)
            }
            await page.waitForFunction(
              () => Number(document.querySelector('.art-zoom').dataset.zoom) > 1.5,
            )
            const transform = () => zoom.locator('img').evaluate((img) => img.style.transform)
            const before = await transform()
            if (touch) {
              await send('touchStart', 206, 425)
              await send('touchMove', 151, 351)
              await send('touchEnd')
            } else {
              await page.mouse.down()
              await page.mouse.move(540, 320)
              await page.mouse.up()
            }
            await page.waitForTimeout(180)
            assert.notEqual(await transform(), before)
            await page.screenshot({ path: folder + '/' + id + '-' + touch + '-zoom.png' })
            await press('اندازهٔ اولیه')
            assert.equal(await zoom.getAttribute('data-zoom'), '1')
            await press('بزرگ‌نمایی')
            assert.equal(await zoom.getAttribute('data-zoom'), '1.5')
            if (touch) await press('بازگشت به مشخصات اثر')
            else await page.keyboard.press('Escape')
          }
          await press('Close artwork information')
          await page.locator('.gallery-crosshair').waitFor()
          if (!touch) await page.waitForFunction(() => !!document.pointerLockElement)
          await seat('seated')
          console.log('viewed', title)
        }
        if (touch) await press('Stand up')
        else await page.keyboard.press('f')
        await seat('available')
        assert.ok((await hud.innerText()).includes('5 / 5 viewed'))
      }
      await pause()
      await press('Resume visit')
      await page.locator('.gallery-crosshair').waitFor()
      await pause()
      await button('Resume visit').waitFor()
      if (!order) {
        await click(page.getByRole('link', { name: 'انتخاب گالری و درخواست اجاره' }))
        await page.waitForURL(base + '#galleries')
        await page.locator('#galleries').waitFor()
        assert.equal(await page.locator('canvas').count(), 0)
        await page.goBack()
        await page.waitForURL(url)
        await button('Start exploring').waitFor()
        await press('Start exploring')
        await page.locator('.gallery-crosshair').waitFor()
        assert.match(await hud.innerText(), /0 \/ (24|5) viewed/)
      }
      if (!order) await pause()
      await press('Exit to home')
      await page.waitForURL(base)
      await page.locator('#galleries').waitFor()
      assert.equal(await page.locator('#galleries article').count(), 4)
      console.log('PASS', id)
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}
