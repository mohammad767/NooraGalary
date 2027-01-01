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
    timeoutMs,
    onRetry = () => {},
    preferMirror = false,
    onSourceSuccess = () => {},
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
  const sources = [url, ...(piece.mirror ? [piece.mirror] : [])]
  if (preferMirror && piece.mirror) sources.reverse()
  // Supabase can return 400 for a missing mirror object. Don't spend a
  // second retry on a source that doesn't have this release's fragment.
  let next = 0
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const controller = new AbortController()
    // Recover quickly from a stalled connection, but let a truly slow link
    // finish on the later attempts. The deadline covers the body as well.
    const deadline = timeoutMs ?? [3500, 6500, 12000][attempt - 1] ?? 25000
    const timeout = setTimeout(() => controller.abort(), deadline)
    try {
      const source = sources[next]
      const response = await fetcher(source, {
        signal: controller.signal,
        cache: attempt === 1 ? 'default' : 'reload',
        credentials: 'omit',
        redirect: 'error',
      })
      if (
        response.status === 404 ||
        response.status === 410 ||
        (source !== url && response.status === 400)
      ) {
        sources.splice(next, 1)
        if (!sources.length) throw new MissingEnginePiece()
        throw new Error('Engine piece not found on this origin')
      }
      const bytes = await validateResponse(response, piece)
      if (cache) {
        try {
          await cache.put(url, new Response(bytes))
        } catch {
          // A full/private cache must not prevent a successful download.
        }
      }
      onSourceSuccess(source !== url, attempt)
      return bytes
    } catch (error) {
      if (error instanceof MissingEnginePiece) throw error
      failure = error
      if (attempt < attempts) {
        next = (next + 1) % sources.length
        onRetry(attempt + 1, attempts, sources[next] !== url)
        await pause(200 * 2 ** (attempt - 1))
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
  // Keep the entry separate from 3D preparation and its progress counters.
  const startupURL = new URL(config.startup.url, origin).href
  const limit = createLimiter(5)
  const resources = new Map(config.resources.map((file) => [new URL(file.url, origin).href, file]))
  const samples = new Map(config.samples.map((file) => [new URL(file.url, origin).href, file]))
  const pending = new Map()
  // Keep the content-addressed pieces separately across releases. Physics
  // modules often have identical bytes even when gallery code changes.
  const piecesCacheName = 'noora-engine-pieces-v1'
  const pieceMemory = new Map()
  const moduleMemory = new Map()
  const allPieces = new Map(
    config.assets.flatMap((asset) => asset.parts.map((piece) => [piece.url, piece])),
  )
  const totalBytes = [...allPieces.values()].reduce((sum, piece) => sum + piece.size, 0)
  const subscribers = new Set()
  let preparing
  let preferMirror = false

  function report(data) {
    for (const port of subscribers) {
      try {
        port.postMessage(data)
      } catch {
        subscribers.delete(port)
      }
    }
  }

  function progress() {
    const verifiedBytes = [...pieceMemory.values()].reduce(
      (sum, bytes) => sum + bytes.byteLength,
      0,
    )
    report({
      type: 'progress',
      verifiedBytes,
      totalBytes,
      verifiedParts: pieceMemory.size,
      totalParts: allPieces.size,
    })
  }

  async function getSavedPiece(piece, cache) {
    const url = new URL(piece.url, origin).href
    // Migrate matching pieces from the earlier versioned downloader only.
    try {
      for (const name of await caches.keys()) {
        if (!name.startsWith('noora-engine-') || name === piecesCacheName) continue
        const response = await (await caches.open(name)).match(url)
        if (!response) continue
        try {
          const bytes = await validateResponse(response, piece)
          if (cache) await cache.put(url, new Response(bytes))
          return bytes
        } catch {
          /* obsolete/corrupt piece: try another cache or network */
        }
      }
    } catch {
      /* storage optional */
    }
    return undefined
  }

  async function loadVerifiedPiece(piece, cache) {
    const memory = pieceMemory.get(piece.url)
    if (memory) return memory
    const saved = await getSavedPiece(piece, cache)
    const bytes =
      saved ??
      (await getPiece(piece, {
        cache,
        origin,
        preferMirror,
        // A successful failover makes that route the next piece's first choice.
        onSourceSuccess: (mirror, attempt) => {
          if (attempt > 1) preferMirror = mirror
        },
        onRetry: (attempt, attempts, mirror) =>
          report({ type: 'retry', attempt, attempts, mirror }),
      }))
    pieceMemory.set(piece.url, bytes)
    progress()
    return bytes
  }

  async function prepareAll() {
    let cache
    let moduleCache
    try {
      cache = await caches.open(piecesCacheName)
      moduleCache = await caches.open(cacheName)
    } catch {
      /* cache is optional */
    }
    // Start by validating cached parts, then attempt every missing piece.
    // One bad piece cannot block every later piece in a module.
    progress()
    const results = await Promise.allSettled(
      [...allPieces.values()].map((piece) => limit(() => loadVerifiedPiece(piece, cache))),
    )
    if (results.some((result) => result.status === 'rejected')) {
      // If the release disappeared, use the existing bounded verified direct
      // fallback; otherwise keep all good pieces and resume without importing.
      const failures = results.filter((r) => r.status === 'rejected')
      if (!failures.every((r) => r.reason instanceof MissingEnginePiece)) return false
      await Promise.all([...assets.entries()].map(([url, asset]) => serve(asset, url)))
      return true
    }
    for (const [url, asset] of assets) {
      const bytes = await assembleAsset(asset, async (piece) => pieceMemory.get(piece.url))
      moduleMemory.set(url, bytes)
      try {
        await moduleCache?.put(url, moduleResponse(bytes))
      } catch {
        /* memory fallback */
      }
    }
    // Old caches are retained until migration and assembly succeed.
    try {
      const names = await caches.keys()
      await Promise.all(
        names
          .filter(
            (name) =>
              name.startsWith('noora-engine-') && name !== cacheName && name !== piecesCacheName,
          )
          .map((name) => caches.delete(name)),
      )
      if (cache) {
        const current = new Set([...allPieces.keys()].map((url) => new URL(url, origin).href))
        for (const request of await cache.keys())
          if (!current.has(request.url)) await cache.delete(request)
      }
    } catch {
      /* cache cleanup optional */
    }
    return true
  }

  self.addEventListener('message', (event) => {
    if (event.data?.type !== 'prepare-noora-engine' || !event.ports?.[0]) return
    const port = event.ports[0]
    subscribers.add(port)
    progress()
    if (!preparing) {
      preparing = prepareAll()
        .catch((error) => {
          console.warn('Noora engine preparation paused', error)
          return false
        })
        .finally(() => {
          preparing = undefined
        })
    }
    event.waitUntil(
      preparing.then((ready) => {
        try {
          port.postMessage({ type: 'result', ready })
        } finally {
          subscribers.delete(port)
          port.close()
        }
      }),
    )
  })

  self.addEventListener('install', (event) => {
    event.waitUntil(self.skipWaiting())
  })
  self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim())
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
    const inMemory = moduleMemory.get(url)
    if (inMemory) return moduleResponse(inMemory)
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
      const read = (piece) =>
        getPiece(piece, {
          cache,
          origin,
          onRetry: (attempt, attempts) =>
            void notify(clientId, { file: asset.label, attempt, attempts }),
        })
      async function assemble() {
        if (asset === config.startup) {
          // Queue the small entry fragments together so one stalled response
          // never holds up the other downloads. Reassemble in manifest order.
          const parts = new Map()
          await Promise.all(
            asset.parts.map(async (piece) => {
              parts.set(piece, await read(piece))
              void notify(clientId, {
                type: 'noora-startup',
                count: parts.size,
                total: asset.parts.length,
              })
            }),
          )
          return assembleAsset(asset, (piece) => parts.get(piece))
        }
        return assembleAsset(
          asset,
          (piece) => limit(() => read(piece)),
          (loaded, total) => void notify(clientId, { file: asset.label, loaded, total }),
        )
      }
      const download = assemble().catch(async (error) => {
        // If a startup fragment exhausts its retries, give the small entry
        // one verified direct attempt before asking the user to reload.
        // Large 3D modules still require evidence of a removed release.
        if (asset !== config.startup && !(error instanceof MissingEnginePiece)) throw error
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
    moduleMemory.set(url, bytes)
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
    // Only exact, build-listed same-origin files. Never retry API calls,
    // documents, admin requests, uploads, partial downloads or writes.
    if (
      event.request.method !== 'GET' ||
      event.request.mode === 'navigate' ||
      event.request.headers.has('range')
    )
      return
    const sample = samples.get(event.request.url)
    if (sample) {
      event.respondWith(
        serveSample(sample).catch(
          () => new Response(null, { status: 503, headers: { 'Cache-Control': 'no-store' } }),
        ),
      )
      return
    }
    const file = resources.get(event.request.url)
    if (file) {
      const type = file.url.endsWith('.css')
        ? 'text/css'
        : file.url.endsWith('.woff2')
          ? 'font/woff2'
          : 'text/javascript'
      event.respondWith(
        getPiece(file, { origin })
          .then(
            (data) =>
              new Response(data, {
                headers: { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' },
              }),
          )
          .catch(
            () => new Response(null, { status: 503, headers: { 'Cache-Control': 'no-store' } }),
          ),
      )
      return
    }
    const asset = event.request.url === startupURL ? config.startup : assets.get(event.request.url)
    if (!asset) return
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

  async function serveSample(sample) {
    let cache
    try {
      cache = await caches.open(cacheName)
    } catch {
      // A private window may have no persistent storage.
    }
    let data
    const parts = new Map()
    try {
      await Promise.all(
        sample.parts.map((piece) =>
          limit(async () => {
            parts.set(piece, await getPiece(piece, { origin, cache }))
          }),
        ),
      )
      data = await assembleAsset(sample, (piece) => parts.get(piece))
    } catch {
      // Old worker, unavailable part or failing cache. Keep the original usable.
      data = await getPiece(sample, { origin, attempts: 1, timeoutMs: 18000 })
    }
    return new Response(data, {
      headers: { 'Content-Type': 'image/webp', 'X-Content-Type-Options': 'nosniff' },
    })
  }
}

if (release && typeof self !== 'undefined' && 'skipWaiting' in self) installWorker(release)
