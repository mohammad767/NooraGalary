import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Plugin } from 'vite'

const PIECE_BYTES = 96 * 1024
const mirrorBase = process.env.VITE_GALLERY_ENGINE_MIRROR_BASE_URL?.replace(/\/$/, '')
const sha256 = (data: Uint8Array) => createHash('sha256').update(data).digest('hex')

/** Losslessly segment final emitted 3D modules, without patching vendor code or
 * changing JavaScript module URLs. The service worker reassembles the same bytes. */
export function resilientEngine(): Plugin {
  if (mirrorBase) {
    const url = new URL(mirrorBase)
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
      throw new Error('Engine mirror must be a public HTTPS base URL')
  }
  const workerTemplate = readFileSync(new URL('./engine-worker.mjs', import.meta.url), 'utf8')
  return {
    name: 'noora-resilient-engine',
    apply: 'build',
    // Read files from the completed output, NOT generateBundle's intermediate
    // code: Vite can still rewrite its module-preload placeholders afterwards.
    writeBundle: {
      order: 'post',
      handler(output, bundle) {
        const directory = resolve(output.dir ?? 'dist')
        const modules = Object.values(bundle).filter(
          (entry) =>
            entry.type === 'chunk' &&
            (entry.isEntry || /^(GalleryCanvas|three-core|physics-engine)$/.test(entry.name)),
        )
        const assets = []
        let startup
        const emitted = new Set<string>()
        mkdirSync(join(directory, 'assets'), { recursive: true })
        for (const module of modules) {
          if (module.type !== 'chunk') continue
          const bytes = readFileSync(join(directory, module.fileName))
          const pieceBytes = PIECE_BYTES
          const prefix = module.isEntry ? 'startup' : 'engine'
          const parts = []
          for (let offset = 0; offset < bytes.length; offset += pieceBytes) {
            const piece = bytes.subarray(offset, offset + pieceBytes)
            const hash = sha256(piece)
            // .js lets the CDN compress fragments like ordinary scripts; they
            // are fetched as opaque bytes, never imported or executed separately.
            const fileName = `assets/${prefix}-segment-${hash.slice(0, 24)}.js`
            if (!emitted.has(fileName)) {
              writeFileSync(join(directory, fileName), piece)
              emitted.add(fileName)
            }
            parts.push({
              url: `/${fileName}`,
              size: piece.length,
              sha256: hash,
              ...(mirrorBase && !module.isEntry
                ? { mirror: `${mirrorBase}/${fileName.split('/').pop()}` }
                : {}),
            })
          }
          const asset = {
            url: `/${module.fileName}`,
            label: module.name,
            size: bytes.length,
            sha256: sha256(bytes),
            parts,
          }
          if (module.isEntry) startup = asset
          else assets.push(asset)
        }
        if (!startup) this.error('Missing gallery entry module')
        if (assets.length < 3) this.error('Expected three separately built 3D modules')
        // Recover failed dynamic imports and their styles without ever matching
        // arbitrary user URLs. Use bytes from disk after Vite's final rewrites.
        const resources = Object.values(bundle)
          .filter(
            (entry) =>
              !modules.includes(entry) && /^assets\/[\w.-]+\.(js|css|woff2)$/.test(entry.fileName),
          )
          .map(({ fileName }) => {
            const bytes = readFileSync(join(directory, fileName))
            return { url: '/' + fileName, size: bytes.length, sha256: sha256(bytes) }
          })
        // These large local sample WebPs are already compressed. Keep the
        // originals for non-worker browsers. Never include uploaded artwork.
        const samples = Object.values(bundle)
          .filter((entry) =>
            /^assets\/(amber|mist|olive|solstice|tide)-[\w-]+\.webp$/.test(entry.fileName),
          )
          .map(({ fileName }) => {
            const bytes = readFileSync(join(directory, fileName))
            const parts = []
            const size = 48 * 1024
            for (let offset = 0; offset < bytes.length; offset += size) {
              const part = bytes.subarray(offset, offset + size)
              const hash = sha256(part)
              const name = 'assets/sample-part-' + hash.slice(0, 24) + '.webp'
              writeFileSync(join(directory, name), part)
              parts.push({ url: '/' + name, size: part.length, sha256: hash })
            }
            return { url: '/' + fileName, size: bytes.length, sha256: sha256(bytes), parts }
          })
        const manifest = { assets, startup, resources, samples }
        const version = sha256(Buffer.from(JSON.stringify(manifest) + workerTemplate)).slice(0, 16)
        const config = JSON.stringify({ version, ...manifest })
        const marker = '/* __NOORA_ENGINE_RELEASE__ */ null'
        if (!workerTemplate.includes(marker)) this.error('Missing engine worker release marker')
        const source = workerTemplate.replace(marker, config).replace(/^export /gm, '')
        const workerFile = `engine-worker-${version}.js`
        writeFileSync(join(directory, workerFile), source)
        const htmlPath = join(directory, 'index.html')
        const original = readFileSync(htmlPath, 'utf8')
        // Keep the preload scanner from starting the large entry before the
        // verified downloader controls this tab. Leave development HTML alone.
        const html = original.replace(
          /<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/g,
          (tag, src) => (src === startup.url ? `<meta name="noora-entry" content="${src}">` : tag),
        )
        if (html === original) this.error('Cannot defer gallery entry')
        if (!html.includes('</head>')) this.error('Cannot insert engine worker metadata')
        // Start fetching styles immediately, but let registration run before
        // a stalled stylesheet can block the inline bootstrap. The regular
        // stylesheet link also works with scripting disabled.
        const styles: string[] = []
        const parallel = html.replace(/<link rel="stylesheet"[^>]*>/g, (tag) => {
          styles.push(tag)
          return tag.replace('rel="stylesheet"', 'rel="preload" as="style"')
        })
        if (!styles.length || !parallel.includes('</body>')) this.error('Missing gallery styles')
        writeFileSync(
          htmlPath,
          parallel
            .replace('</body>', styles.join('\n') + '\n  </body>')
            .replace(
              '</head>',
              `  <meta name="noora-engine-worker" content="/${workerFile}">\n  </head>`,
            ),
        )
      },
    },
  }
}
