import { doubleClickWork } from './double-click-work.mjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const base = process.env.MINI_ORIGIN ?? 'http://127.0.0.1:5181/'
const folder = process.env.MINI_OUTPUT ?? 'mini-review.local/slots'
await mkdir(folder, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
try {
  for (const style of ['modern', 'luxury', 'industrial']) {
    let reference
    for (const scenario of ['original', 'substitute', 'removed']) {
      const page = await browser.newPage({
        viewport: { width: 1200, height: 800 },
        reducedMotion: 'reduce',
      })
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      // Exercise the real composer and scene with a different input, without a public override.
      if (scenario !== 'original')
        await page.route('**/src/mini/catalog.ts*', async (route) => {
          if (route.request().url().includes('fixture')) return route.continue()
          await route.fulfill({
            contentType: 'text/javascript',
            body: `
 import {composeMini,demoWorks,demoAssignments} from '/src/mini/catalog.ts?fixture'
 import {definition} from '/src/mini/definition.ts'
 export function miniCatalog(id){
 const copy=structuredClone(definition)
 copy.slots.reverse()
 const extra={...demoWorks[1],id:'alternative',title:'Alternate Work'}
 const bindings=demoAssignments.filter(a=>a.slotId!=='front-center').reverse()
 if('${scenario}'==='substitute')bindings.push({slotId:'front-center',artworkId:extra.id})
 return composeMini(copy,id,[...demoWorks,extra].reverse(),bindings)
 }`,
          })
        })
      await page.goto(base + '?sample=mini-' + style + '&study=side&visit=1')
      const start = async () => {
        await page.getByRole('button', { name: 'Start exploring' }).click()
        await page.locator('.gallery-crosshair').waitFor()
      }
      await start()
      await page.addStyleTag({
        content:
          '.visit-hud,.visit-hint,.visit-controls-strip,.gallery-crosshair,.bench-action{visibility:hidden!important}',
      })
      await page.waitForTimeout(700)
      // The far right sliver belongs to the adjoining front wall, whose work changes.
      // Include both complete side frames, labels, light pools and contact shadows.
      const image = await page.screenshot({ clip: { x: 0, y: 0, width: 1100, height: 700 } })
      await page
        .locator('canvas')
        .screenshot({ path: folder + '/' + style + '-' + scenario + '.png' })
      const digest = createHash('sha256').update(image).digest('hex')
      reference ??= digest
      assert.equal(digest, reference, 'Side view changed for ' + style + ' ' + scenario)
      await page.goto(base + '?sample=mini-' + style + '&visit=1&stats=1')
      await start()
      await page.keyboard.down('w')
      await page.locator('[data-seat=available]').waitFor()
      await page.keyboard.up('w')
      await page.keyboard.press('f')
      await page.locator('[data-seat=seated]').waitFor()
      await doubleClickWork(page)
      if (scenario === 'removed') {
        await page.waitForTimeout(800)
        assert.equal(await page.getByRole('dialog').count(), 0)
        assert.equal(await page.locator('[data-seat=seated]').count(), 1)
        assert.match(await page.locator('.visit-hud').innerText(), /0 \/ 4 viewed/)
      } else {
        await page
          .getByRole('heading', {
            name: scenario === 'original' ? 'Red Solstice' : 'Alternate Work',
          })
          .waitFor()
      }
      assert.deepEqual(errors, [])
      console.log('PASS', style, scenario, digest)
      await page.close()
    }
  }
} finally {
  await browser.close()
}
