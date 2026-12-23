// The build plugin replaces only this marker with a versioned, public asset map.
const release = /* __NOORA_ENGINE_RELEASE__ */ null

export class MissingEnginePiece extends Error {
  constructor() {
    super('This engine fragment is no longer deployed')
    this.name = 'MissingEnginePiece'
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export async function sha256(bytes) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function validateResponse(response, expected) {
  if (!response?.ok) throw new Error('Asset HTTP response failed')
  const bytes = await response.arrayBuffer()
  if (bytes.byteLength !== expected.size || (await sha256(bytes)) !== expected.sha256) {
    throw new Error('Incomplete or corrupted asset')
  }
  return bytes
}

// Only successful, verified pieces are cached. A reload resumes with pieces
// obtained on earlier attempts, without downloading the complete engine again.
export async function getPiece(piece, options = {}) {
  const {
    cache,
    origin,
    fetcher = fetch,
    pause = sleep,
    attempts = 4,
    timeoutMs = 25000,
    onRetry = () => {},
  } = options
  const url = new URL(piece.url, origin).href
  try {
    const cached = await cache?.match(url)
    if (cached) {
      try {
        return await validateResponse(cached, piece)
      } catch {
        await cache.delete(url)
      }
    }
  } catch {
    // CacheStorage failures must not prevent a network recovery.
  }

  let failure
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const response = await fetcher(url, {
        signal: controller.signal,
        cache: attempt === 1 ? 'default' : 'reload',
        credentials: 'omit',
        redirect: 'error',
      })
      if (response.status === 404 || response.status === 410) throw new MissingEnginePiece()
      const bytes = await validateResponse(response, piece)
      if (cache) {
        try {
          await cache.put(url, new Response(bytes))
        } catch {
          // A full/private cache must not prevent a successful download.
        }
      }
      return bytes
    } catch (error) {
      if (error instanceof MissingEnginePiece) throw error
      failure = error
      if (attempt < attempts) {
        onRetry(attempt + 1, attempts)
        await pause(500 * 2 ** (attempt - 1))
      }
    } finally {
      clearTimeout(timeout)
    }
  }
  throw new Error('Engine piece download failed after retries', { cause: failure })
}

export async function assembleAsset(asset, loadPiece, onProgress = () => {}) {
  const result = new Uint8Array(asset.size)
  let offset = 0
  for (const piece of asset.parts) {
    const data = await loadPiece(piece)
    if (data.byteLength !== piece.size || offset + data.byteLength > result.byteLength) {
      throw new Error('Engine piece length mismatch')
    }
    result.set(new Uint8Array(data), offset)
    offset += data.byteLength
    onProgress(offset, asset.size)
  }
  if (offset !== asset.size || (await sha256(result)) !== asset.sha256) {
    throw new Error('Reassembled engine module failed integrity check')
  }
  return result
}

// Bound concurrency across *all* module downloads, not just each file,
// to avoid several long transfers fighting over the same weak connection.
export function createLimiter(maximum = 2) {
  let active = 0
  const queue = []
  return async function run(task) {
    if (active >= maximum) await new Promise((resolve) => queue.push(resolve))
    else active++
    try {
      return await task()
    } finally {
      // Transfer the occupied slot directly to the next waiter.
      const next = queue.shift()
      if (next) next()
      else active--
    }
  }
}

function installWorker(config) {
  const cacheName = `noora-engine-${config.version}`
  const origin = self.location.origin
  const assets = new Map(config.assets.map((asset) => [new URL(asset.url, origin).href, asset]))
  const limit = createLimiter(2)
  const pending = new Map()

  self.addEventListener('install', (event) => {
    event.waitUntil(self.skipWaiting())
  })
  self.addEventListener('activate', (event) => {
    // Don't delete another app's caches. Keep previously verified, hash-named
    // pieces across reloads within this release; remove only old Noora versions.
    event.waitUntil(
      Promise.all([
        self.clients.claim(),
        caches
          .keys()
          .then((names) =>
            Promise.all(
              names
                .filter((name) => name.startsWith('noora-engine-') && name !== cacheName)
                .map((name) => caches.delete(name)),
            ),
          )
          .catch(() => undefined),
      ]),
    )
  })

  async function notify(clientId, data) {
    try {
      if (clientId)
        (await self.clients.get(clientId))?.postMessage({ type: 'noora-engine', ...data })
    } catch {
      // The visitor may have closed the page.
    }
  }

  function moduleResponse(bytes) {
    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': 'text/javascript; charset=utf-8',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  }

  async function serve(asset, url, clientId) {
    let cache
    try {
      cache = await caches.open(cacheName)
    } catch {
      // CacheStorage can be denied or full; verified transfers still work.
    }
    try {
      const cached = await cache?.match(url)
      if (cached) {
        try {
          return moduleResponse(await validateResponse(cached, asset))
        } catch {
          await cache.delete(url)
        }
      }
    } catch {
      // CacheStorage may be disabled; assemble from the network.
    }

    // One assembly for multiple requests from the same document/parallel preloads.
    if (!pending.has(url)) {
      const download = assembleAsset(
        asset,
        (piece) =>
          limit(() =>
            getPiece(piece, {
              cache,
              origin,
              onRetry: (attempt, attempts) =>
                void notify(clientId, { file: asset.label, attempt, attempts }),
            }),
          ),
        (loaded, total) => void notify(clientId, { file: asset.label, loaded, total }),
      ).catch(async (error) => {
        // Old service workers may survive a deployment/rollback. When a
        // content-hashed fragment is missing, permit exactly one verified
        // direct-file fallback. Never retry a large file on ordinary outages.
        if (!(error instanceof MissingEnginePiece)) throw error
        const controller = new AbortController()
        const timeout = setTimeout(() => controller.abort(), 25000)
        try {
          const response = await fetch(url, {
            signal: controller.signal,
            cache: 'reload',
            credentials: 'omit',
            redirect: 'error',
          })
          return await validateResponse(response, asset)
        } finally {
          clearTimeout(timeout)
        }
      })
      pending.set(url, download)
      void download.finally(() => pending.delete(url)).catch(() => undefined)
    }

    const bytes = await pending.get(url)
    const response = moduleResponse(bytes)
    if (cache) {
      try {
        await cache.put(url, response.clone())
      } catch {
        // The assembled module is usable even when persistence fails.
      }
    }
    return response
  }

  self.addEventListener('fetch', (event) => {
    // Never intercept navigation, Django API/admin, images, other origins,
    // third-party URLs, or non-GET traffic. Only exact emitted module URLs.
    const asset = assets.get(event.request.url)
    if (event.request.method !== 'GET' || !asset) return
    event.respondWith(
      serve(asset, event.request.url, event.clientId).catch(async (error) => {
        await notify(event.clientId, { file: asset.label, failed: true })
        console.warn('Noora engine transfer failed', error)
        return new Response('3D download temporarily unavailable', {
          status: 503,
          headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain' },
        })
      }),
    )
  })
}

if (release && typeof self !== 'undefined' && 'skipWaiting' in self) installWorker(release)
