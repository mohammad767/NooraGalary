/* global document */
// Original landscape studies. Generate once, using Chromium's WebP encoder.
import { chromium } from 'playwright'
import { writeFile, mkdir } from 'node:fs/promises'
const folder = new URL('../src/mini/paintings/', import.meta.url)
await mkdir(folder, { recursive: true })
const browser = await chromium.launch(
  process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
)
try {
  const page = await browser.newPage()
  for (const [i, name] of ['solstice', 'amber', 'mist', 'tide', 'olive'].entries()) {
    const encoded = await page.evaluate((i) => {
      const w = i ? 1080 : 1600,
        h = i ? 720 : 800,
        c = document.createElement('canvas')
      c.width = w
      c.height = h
      const ctx = c.getContext('2d')
      let seed = 493 + i * 139
      const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
      const table = Float32Array.from({ length: 65536 }, () => rand() - 0.5)
      const noise = (x, y) => {
        const u = Math.floor(x),
          v = Math.floor(y) * 256,
          a = x - u,
          b = y - Math.floor(y),
          p = (u + v) & 65535
        return (
          (table[p] * (1 - a) + table[(p + 1) & 65535] * a) * (1 - b) +
          (table[(p + 256) & 65535] * (1 - a) + table[(p + 257) & 65535] * a) * b
        )
      }
      const schemes = [
        ['e7cfac', 'ffeed1', 'c3b39f', '998f83', '44454a', 'b09179', 'b04928', '802d1a'],
        ['edd2ac', 'fff2d6', 'd4b48a', 'b98951', '8c5023', 'efd09b', 'c98128', '87421b'],
        ['d0d5da', 'f4ece2', 'a8b6c4', '879fb5', '69869f', '476684', '2d4d69', '132e45'],
        ['8babc8', 'f9ede0', '708da7', '3b5f80', '162f4b', '447997', '153a57', '102640'],
        ['dad5b8', 'fcf3dc', 'b7b398', '989e75', '70835a', 'a49e65', '485736', '273922'],
      ][i].map((s) => s.match(/../g).map((v) => parseInt(v, 16)))
      const layers = [
        [
          [0.58, 0.53, 0.56, 0.4, 0.52],
          [0.68, 0.54, 0.63, 0.53, 0.48],
          [0.83, 0.72, 0.57, 0.45, 0.52],
          [0.78, 0.76, 0.82, 0.72, 0.68],
          [0.74, 0.79, 0.9, 0.81, 0.74],
          [0.85, 0.89, 1.05, 1, 1],
        ],
        [
          [0.47, 0.5, 0.42, 0.49, 0.39],
          [0.62, 0.52, 0.57, 0.6, 0.51],
          [0.44, 0.55, 0.72, 0.84, 0.9],
          [0.76, 0.81, 0.69, 0.66, 0.59],
          [0.98, 0.83, 0.8, 0.71, 0.67],
          [1.05, 1, 0.91, 0.85, 0.82],
        ],
        [
          [0.27, 0.39, 0.33, 0.41, 0.42],
          [0.53, 0.45, 0.52, 0.49, 0.4],
          [0.44, 0.54, 0.59, 0.65, 0.6],
          [0.76, 0.71, 0.65, 0.55, 0.53],
          [0.85, 0.74, 0.72, 0.77, 0.71],
          [0.8, 0.89, 0.87, 0.82, 0.79],
        ],
        [
          [0.39, 0.42, 0.36, 0.33, 0.26],
          [0.55, 0.47, 0.44, 0.49, 0.32],
          [0.56, 0.54, 0.51, 0.42, 0.36],
          [0.57, 0.57, 0.57, 0.57, 0.57],
          [0.67, 0.67, 0.67, 0.67, 0.67],
          [0.76, 0.82, 0.9, 0.94, 0.98],
        ],
        [
          [0.45, 0.52, 0.46, 0.39, 0.35],
          [0.6, 0.57, 0.62, 0.48, 0.41],
          [0.56, 0.72, 0.63, 0.57, 0.48],
          [0.8, 0.7, 0.76, 0.66, 0.55],
          [0.9, 0.78, 0.7, 0.64, 0.53],
          [0.76, 0.88, 0.86, 0.75, 0.66],
        ],
      ][i]
      const img = ctx.createImageData(w, h)
      for (let x = 0; x < w; x++) {
        const X = x / w,
          k = Math.floor(X * 4),
          a = X * 4 - k
        const edges = layers.map(
          (l, j) =>
            l[k] * (1 - a) +
            l[k + 1] * a +
            (i === 3 && j >= 3
              ? 0
              : noise(X * 14, j * 7) * 0.055 +
                noise(X * 53, j * 7) * 0.026 +
                noise(X * 191, j * 7) * 0.011),
        )
        for (let y = 0; y < h; y++) {
          const Y = y / h,
            grain = noise(x / 4, y / 4),
            stain = noise(x / 62, y / 49),
            brush = noise(x / 37, y / 3)
          const level = Y + grain * 0.009 + brush * 0.013 + stain * 0.017
          let tone = schemes[0],
            value = Y * 39
          for (let j = 0; j < 6; j++)
            if (level > edges[j]) {
              tone = schemes[j + 2]
              value = (Y - edges[j]) * 54 - 8
            }
          if (!i && Math.hypot((X - 0.716) * 2, Y - 0.253) < 0.182 + grain * 0.005) {
            tone = [179, 63, 26]
            value = 0
          }
          if (i === 3 && Y > 0.57) {
            const surf = noise(x / 71, y / 6) * 0.06 + noise(x / 14, y / 2) * 0.036 + grain * 0.022
            if (Math.abs(Y - 0.63 - X * 0.19 + surf) < 0.024 || surf > 0.037) {
              tone = [219, 225, 222]
              value = surf * 700 - 45
            } else value += surf * 1150
          }
          value +=
            stain * 30 +
            noise(x / 139, y / 138) * 33 +
            noise(x / 13, y / 11) * 25 +
            grain * 35 +
            brush * (Y > 0.5 ? 32 : 10) +
            (rand() - 0.5) * 38 +
            Math.sin(x * 2.7) * 5
          const p = (y * w + x) * 4
          for (let j = 0; j < 3; j++) img.data[p + j] = tone[j] + value
          img.data[p + 3] = 255
        }
      }
      ctx.putImageData(img, 0, 0)
      return c.toDataURL('image/webp', 0.84).split(',')[1]
    }, i)
    await writeFile(new URL(name + '.webp', folder), Buffer.from(encoded, 'base64'))
  }
} finally {
  await browser.close()
}
