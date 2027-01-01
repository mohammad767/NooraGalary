import assert from 'node:assert/strict'
import test from 'node:test'
import {
  assembleAsset,
  createLimiter,
  getPiece,
  MissingEnginePiece,
  sha256,
} from '../build/engine-worker.mjs'

const origin = 'https://gallery.example'
const pause = async () => {}
const expectedBytes = new Uint8Array([10, 20, 30, 40])
const piece = {
  url: '/assets/engine-segment-test.js',
  size: expectedBytes.byteLength,
  sha256: await sha256(expectedBytes),
}

function memoryCache() {
  const values = new Map<string, Response>()
  return {
    values,
    async match(url: string) {
      return values.get(url)?.clone()
    },
    async put(url: string, response: Response) {
      values.set(url, response.clone())
    },
    async delete(url: string) {
      return values.delete(url)
    },
  }
}

test('interrupted, truncated and corrupted downloads are retried; only verified bytes are cached', async () => {
  const cache = memoryCache()
  const modes: (RequestCache | undefined)[] = []
  const retries: number[] = []
  const fetcher: typeof fetch = async (_, options) => {
    modes.push(options?.cache)
    if (modes.length === 1) throw new TypeError('network reset')
    if (modes.length === 2) return new Response(new Uint8Array([10, 20]))
    if (modes.length === 3) return new Response(new Uint8Array([1, 2, 3, 4]))
    return new Response(expectedBytes)
  }
  const bytes = await getPiece(piece, {
    origin,
    cache,
    pause,
    fetcher,
    onRetry: (attempt: number) => retries.push(attempt),
  })
  assert.deepEqual(new Uint8Array(bytes), expectedBytes)
  assert.deepEqual(modes, ['default', 'reload', 'reload', 'reload'])
  assert.deepEqual(retries, [2, 3, 4])
  assert.equal(cache.values.size, 1)
  const offline = await getPiece(piece, {
    origin,
    cache,
    pause,
    fetcher: async () => {
      throw new Error('must use cached verified piece')
    },
  })
  assert.deepEqual(new Uint8Array(offline), expectedBytes)
})

test('exhausted failures do not pollute cache, successful previous pieces remain', async () => {
  const cache = memoryCache()
  let calls = 0
  await assert.rejects(
    getPiece(piece, {
      origin,
      cache,
      pause,
      attempts: 3,
      fetcher: async () => {
        calls++
        return new Response('unavailable', { status: 503 })
      },
    }),
    /failed after retries/,
  )
  assert.equal(calls, 3)
  assert.equal(cache.values.size, 0)
})

test('stalled transfers are aborted and retried', async () => {
  let calls = 0
  const result = await getPiece(piece, {
    origin,
    pause,
    timeoutMs: 5,
    fetcher: async (_, options) => {
      calls++
      if (calls === 1)
        return new Promise<Response>((_, reject) => {
          options?.signal?.addEventListener('abort', () => reject(new Error('timeout')), {
            once: true,
          })
        })
      return new Response(expectedBytes)
    },
  })
  assert.equal(calls, 2)
  assert.deepEqual(new Uint8Array(result), expectedBytes)
})

test('ordered assembly checks exact full module SHA and rejects mismatched bytes', async () => {
  const first = new Uint8Array([10, 20])
  const second = new Uint8Array([30, 40])
  const parts = [
    { ...piece, url: '/first', size: first.length, sha256: await sha256(first) },
    { ...piece, url: '/second', size: second.length, sha256: await sha256(second) },
  ]
  const asset = { ...piece, parts }
  const progress: number[] = []
  const actual = await assembleAsset(
    asset,
    async (part: typeof piece) => (part.url === '/first' ? first.buffer : second.buffer),
    (loaded: number) => progress.push(loaded),
  )
  assert.deepEqual(actual, expectedBytes)
  assert.deepEqual(progress, [2, 4])
  await assert.rejects(
    assembleAsset(asset, async () => first.buffer),
    /integrity check/,
  )
})

test('a global limiter never runs more than two simultaneous downloads', async () => {
  const limit = createLimiter(2)
  let active = 0
  let maximum = 0
  await Promise.all(
    Array.from({ length: 10 }, (_, index) =>
      limit(async () => {
        active++
        maximum = Math.max(maximum, active)
        await new Promise((resolve) => setTimeout(resolve, (index % 3) + 1))
        active--
      }),
    ),
  )
  assert.equal(maximum, 2)
})

test('a removed immutable fragment is identified without wasting retries', async () => {
  let calls = 0
  await assert.rejects(
    getPiece(piece, {
      origin,
      pause,
      fetcher: async () => {
        calls++
        return new Response('missing', { status: 404 })
      },
    }),
    MissingEnginePiece,
  )
  assert.equal(calls, 1)
})

test('a permanently interrupted primary switches origins and accepts only verified bytes', async () => {
  const calls: string[] = []
  const cache = memoryCache()
  const mirrored = { ...piece, mirror: 'https://backup.example/engine-segment-test.js' }
  const bytes = await getPiece(mirrored, {
    origin,
    cache,
    pause,
    fetcher: async (url) => {
      calls.push(String(url))
      if (String(url).startsWith(origin)) throw new TypeError('primary connection reset')
      return new Response(expectedBytes)
    },
  })
  assert.deepEqual(new Uint8Array(bytes), expectedBytes)
  assert.deepEqual(calls, [origin + piece.url, mirrored.mirror])
  assert.equal(cache.values.size, 1)
  assert.ok(cache.values.has(origin + piece.url))
})

test('a missing primary still reaches the mirror, and corrupt mirror data is rejected', async () => {
  const mirrored = { ...piece, mirror: 'https://backup.example/engine-segment-test.js' }
  let calls = 0
  await assert.rejects(
    getPiece(mirrored, {
      origin,
      pause,
      fetcher: async (url) => {
        calls++
        return String(url).startsWith(origin)
          ? new Response('missing', { status: 404 })
          : new Response(new Uint8Array([0, 0, 0, 0]))
      },
    }),
    /failed after retries/,
  )
  assert.equal(calls, 4)
})

test('missing mirror does not consume more than one attempt', async () => {
  const mirror = 'https://backup.example/missing.js'
  const calls: string[] = []
  await getPiece(
    { ...piece, mirror },
    {
      origin,
      pause,
      preferMirror: true,
      fetcher: async (url) => {
        calls.push(String(url))
        if (url === mirror) return new Response('missing', { status: 400 })
        if (calls.length === 2) throw new TypeError('reset')
        return new Response(expectedBytes)
      },
    },
  )
  assert.deepEqual(calls, [mirror, origin + piece.url, origin + piece.url])
})

test('after failover the working mirror can be preferred for remaining pieces', async () => {
  const mirrored = { ...piece, mirror: 'https://backup.example/engine-segment-test.js' }
  const sources: string[] = []
  await getPiece(mirrored, {
    origin,
    preferMirror: true,
    pause,
    fetcher: async (url) => {
      sources.push(String(url))
      return new Response(expectedBytes)
    },
  })
  assert.deepEqual(sources, [mirrored.mirror])
})
