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
