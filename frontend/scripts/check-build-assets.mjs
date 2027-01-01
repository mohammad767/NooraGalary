import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const directory = new URL('../dist/assets/', import.meta.url)
const files = readdirSync(directory).filter((file) => file.endsWith('.js'))
const budgets = [
  ['index-', 150_000],
  ['GalleryCanvas-', 120_000],
  ['three-core-', 300_000],
  ['physics-engine-', 950_000],
]

for (const [prefix, limit] of budgets) {
  const matches = files.filter((file) => file.startsWith(prefix))
  assert.equal(matches.length, 1, `Expected one ${prefix} chunk`)
  const size = gzipSync(readFileSync(new URL(matches[0], directory)), { level: 9 }).length
  assert.ok(size <= limit, `${matches[0]} gzip size ${size} exceeds ${limit} bytes`)
  console.log(`${matches[0]}: ${size} bytes gzip (budget ${limit})`)
}

const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8')
for (const prefix of ['GalleryCanvas-', 'three-core-', 'physics-engine-']) {
  assert.ok(!html.includes(prefix), `${prefix} must remain lazy`)
}

// Validate all emitted bytes against the exact final Rollup/Rolldown modules,
// not just the intermediate transform. This catches any bundler hook mismatch.
const workerName = html.match(/noora-engine-worker" content="\/(engine-worker-[a-f0-9]+\.js)"/)?.[1]
assert.ok(workerName, 'Engine worker must be discoverable without loading it on the landing page')
const worker = readFileSync(new URL('../dist/' + workerName, import.meta.url), 'utf8')
const release = JSON.parse(worker.match(/const release = (\{[^\n]+\})\s*$/m)?.[1] ?? 'null')
assert.ok(release?.assets?.length >= 3, 'Expected versioned engine manifest')
const { createHash } = await import('node:crypto')
const digest = (data) => createHash('sha256').update(data).digest('hex')
let partCount = 0
assert.ok(html.includes(release.startup.url))
assert.ok(release.startup.parts.length <= 5, 'Initial script must fit in five pieces')
assert.ok(html.includes('rel="preload" as="style"'))
assert.ok(html.indexOf('rel="stylesheet"') > html.indexOf('</script>'))
assert.ok(release.resources.length > 0)
assert.equal(release.samples.length, 5)
for (const sample of release.samples) {
  const bytes = Buffer.concat(
    sample.parts.map((part) => {
      assert.ok(part.size <= 48 * 1024)
      const data = readFileSync(new URL('../dist' + part.url, import.meta.url))
      assert.equal(digest(data), part.sha256)
      return data
    }),
  )
  assert.equal(digest(bytes), sample.sha256)
  assert.deepEqual(bytes, readFileSync(new URL('../dist' + sample.url, import.meta.url)))
}
for (const resource of release.resources) {
  assert.match(resource.url, /^\/assets\/[\w.-]+\.(js|css|woff2)$/)
  const data = readFileSync(new URL('../dist' + resource.url, import.meta.url))
  assert.equal(data.length, resource.size)
  assert.equal(digest(data), resource.sha256)
}
for (const asset of [...release.assets, release.startup]) {
  const parts = asset.parts.map((part) => {
    const data = readFileSync(new URL('../dist' + part.url, import.meta.url))
    assert.ok(data.length <= 96 * 1024, 'Network piece is too large')
    if (asset === release.startup) {
      assert.equal(part.mirror, undefined)
    }
    assert.equal(data.length, part.size)
    assert.equal(digest(data), part.sha256)
    partCount++
    return data
  })
  const assembled = Buffer.concat(parts)
  const original = readFileSync(new URL('../dist' + asset.url, import.meta.url))
  assert.equal(assembled.length, asset.size)
  assert.equal(digest(assembled), asset.sha256)
  assert.deepEqual(assembled, original)
}
console.log(
  `${release.assets.length + 1} exact modules reconstructed from ${partCount} verified pieces`,
)
