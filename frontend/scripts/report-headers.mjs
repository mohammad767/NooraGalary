/* global document */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

// Strictly check this project's simple, quoted Render header rows. No YAML dependency.
const root = process.env.NOORA_HEADER_ROOT
export function readHeaders(dist) {
  if (!root) return {}
  const blueprint = readFileSync(join(root, 'render.yaml'), 'utf8').replaceAll('\r', '')
  const site = blueprint.split('name: noora-gallery-web\n')[1]
  assert(site)
  const rows = [...site.matchAll(/^ +- path: \/\*\n +name: ([\w-]+)\n +value: "([^"\n]+)"$/gm)]
  const headers = Object.fromEntries(rows.map(([, name, value]) => [name, value]))
  assert.equal(headers['X-Content-Type-Options'], 'nosniff')
  assert.equal(headers['X-Frame-Options'], 'DENY')
  assert.equal(headers['Referrer-Policy'], 'strict-origin-when-cross-origin')
  assert.match(headers['Permissions-Policy'], /camera=\(\)/)
  assert.doesNotMatch(headers['Permissions-Policy'], /pointer-lock/)
  assert.doesNotMatch(site, /name: Content-Security-Policy\s*$/im)
  const policy = headers['Content-Security-Policy-Report-Only']
  assert.match(policy, /worker-src 'self'/)
  assert.match(policy, /frame-ancestors 'none'/)
  assert.doesNotMatch(policy, /'unsafe-inline'|'unsafe-eval'/)
  assert.match(policy, /'wasm-unsafe-eval'/)
  for (const key of ['VITE_GALLERY_API_BASE_URL', 'VITE_GALLERY_ENGINE_MIRROR_BASE_URL']) {
    const origin = new URL(
      site
        .split('key: ' + key + '\n')[1]
        .trim()
        .split('\n')[0]
        .slice(7),
    ).origin
    assert(policy.split('connect-src ')[1].split(';')[0].split(' ').includes(origin))
  }
  const html = readFileSync(join(dist, 'index.html'), 'utf8').replaceAll('\r\n', '\n')
  assert.doesNotMatch(html, /\sstyle="/)
  const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  assert.equal(blocks.length, 1)
  const hash = createHash('sha256').update(blocks[0][1]).digest('base64')
  for (const content of [
    policy,
    readFileSync(join(root, 'backend/config/frontend_headers.py'), 'utf8'),
    readFileSync(join(root, 'deploy/Caddyfile'), 'utf8'),
  ]) {
    assert(content.includes("'sha256-" + hash + "'"), 'Startup hash mismatch: ' + hash)
  }
  console.log('PASS Render headers and production startup hash')
  return headers
}

export async function watchPolicy(page) {
  if (!root) return
  const violations = []
  await page.exposeFunction('nooraViolation', (directive) => violations.push(directive))
  await page.addInitScript(() =>
    document.addEventListener('securitypolicyviolation', (event) => {
      globalThis.nooraViolation(event.effectiveDirective + ' ' + event.blockedURI)
    }),
  )
  return async () => {
    await page.waitForTimeout(150)
    assert.deepEqual(violations, [])
    console.log('PASS report-only browser check')
  }
}
