import { mainFrames } from '../src/features/artworks/utils/mainFrames.ts'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { gallery } from '../src/features/gallery/galleryData.ts'
import { mockArtworks } from '../src/features/artworks/data/mockArtworks.ts'
import { buildGalleryParts, getGallerySpawn } from '../src/features/gallery/galleryLayout.ts'
import { getJson } from '../src/services/catalog/apiClient.ts'
import { decodeGallerySnapshot } from '../src/services/catalog/galleryService.ts'
import {
  createCatalogProvider,
  readCatalogConfig,
  studioOrigin,
} from '../src/services/catalog/provider.ts'
import { CatalogError } from '../src/services/catalog/types.ts'
import { definition } from '../src/mini/definition.ts'

const raw = readFileSync(
  new URL('../../docs/api/gallery-snapshot.example.json', import.meta.url),
  'utf8',
)
const fixture = () => JSON.parse(raw)
const origin = 'http://localhost:8000'
const galleryId = 'noora-gallery'
const decode = (payload: unknown) => decodeGallerySnapshot(payload, origin, galleryId)

test('open forms on the secure API host only for a separate frontend', () => {
  const api = {
    VITE_GALLERY_DATA_SOURCE: 'api',
    VITE_GALLERY_API_BASE_URL: 'https://studio.example.org/api/v1/',
  }
  assert.equal(studioOrigin(api, 'https://gallery.example.org'), 'https://studio.example.org')
  assert.equal(studioOrigin(api, 'https://studio.example.org'), '')
  for (const base of ['/api/v1/', 'bad', 'http://studio.example.org/api/v1/']) {
    assert.equal(
      studioOrigin({ ...api, VITE_GALLERY_API_BASE_URL: base }, 'https://gallery.example.org'),
      '',
    )
  }
})
test('studio snapshots retain default main mounts and respect a resized frame', () => {
  const raw = fixture()
  const placement = raw.artworks[0].placement
  Object.assign(placement, { slot_id: 'place-42', frame: 'classic', mount: [1.4, 1.25] })
  const room = gallery.rooms.find((r) => r.id === placement.room_id)!
  const work = decode(raw).artworks[0]
  assert.equal(work.placement.slotId, 'place-42')
  assert.ok(mainFrames(gallery, room, [work])[0].placement.mount![0] > 1.4)
  placement.mount = [1.6, 1.3]
  assert.deepEqual(
    mainFrames(gallery, room, [decode(raw).artworks[0]])[0].placement.mount,
    placement.mount,
  )
})

test('Mini accepts only a known entrance and a unique correctly mounted assignment per runtime slot', () => {
  const demo = fixture()
  const room = { ...definition.room, id: 'runtime-room', title: 'Private' }
  const value = {
    ...demo,
    mini: { template: 'mini', version: 1, style: 'mini-industrial' },
    gallery: {
      ...demo.gallery,
      spawn_room_id: room.id,
      spawn_local_xz: definition.spawn,
      spawn_yaw: 0,
    },
    rooms: [room],
    passages: [],
    artworks: definition.slots
      .map((slot, i) => ({
        ...demo.artworks[i],
        placement: {
          slot_id: slot.id,
          mount: [slot.width, slot.height],
          room_id: room.id,
          position: slot.position,
          rotation: slot.rotation,
          scale: 1,
        },
      }))
      .reverse(),
  }
  assert.equal(decode(value).mini, 'mini-industrial')
  assert.equal(decode(value).artworks[0].placement.roomId, 'runtime-room')
  assert.equal(decode(value).artworks[0].placement.slotId, value.artworks[0].placement.slot_id)
  assert.throws(() => decode({ ...value, mini: undefined }))
  assert.throws(() => decode({ ...value, mini: { ...value.mini, version: 2 } }))
  assert.throws(() => decode({ ...value, mini: { ...value.mini, style: 'other' } }))
  assert.throws(() => decode({ ...value, gallery: { ...value.gallery, spawn_local_xz: [0, 0] } }))
  for (const change of [
    { slot_id: 'missing' },
    { scale: 2 },
    { mount: [0, 0] },
    { position: [0, 1, 1] },
    { rotation: [0, 2, 0] },
    value.artworks[1].placement,
  ]) {
    const copy = structuredClone(value)
    Object.assign(copy.artworks[0].placement, change)
    assert.throws(() => decode(copy))
  }
})
const isCatalogError = (code: string) => (error: unknown) =>
  error instanceof CatalogError && error.code === code

test('the published API seed fixture reproduces the full approved six-room layout and 24 artwork records', () => {
  const result = decode(fixture())
  assert.deepEqual(result.gallery, {
    ...gallery,
    passages: gallery.passages.map((passage) => ({ ...passage, steps: passage.steps })),
  })
  assert.equal(result.artworks.length, 24)
  assert.equal(buildGalleryParts(result.gallery).length, 98)
  result.artworks.forEach((artwork, index) => {
    const mock = mockArtworks[index]
    for (const key of [
      'id',
      'title',
      'description',
      'artistName',
      'dateDisplay',
      'year',
      'medium',
      'dimensions',
      'sourceCredit',
      'sourceUrl',
    ] as const) {
      assert.equal(artwork[key], mock[key])
    }
    assert.deepEqual(artwork.placement, mock.placement)
    assert.equal(artwork.imageUrl, origin + mock.imageUrl.replace('/assets/', '/media/'))
  })
})

test('API data can change room identity, gallery title, spawn and collection without touching mocks', () => {
  const value = fixture()
  value.gallery.title = 'API gallery'
  value.gallery.spawn_room_id = 'paper-cabinet'
  value.gallery.spawn_local_xz = [1, 0]
  value.gallery.spawn_yaw = 0
  value.rooms[5].title = 'New basement'
  value.artworks[0].title = 'Updated artwork'
  const result = decode(value)
  assert.equal(result.gallery.title, 'API gallery')
  assert.equal(result.gallery.rooms.at(-1)?.title, 'New basement')
  assert.deepEqual(getGallerySpawn(result.gallery, 0.9), [-20, -1.5, 0])
  assert.equal(result.artworks[0].title, 'Updated artwork')
  assert.notEqual(result.artworks[0].title, mockArtworks[0].title)
})

test('an empty artwork collection is valid and an empty layout is rejected', () => {
  const value = fixture()
  value.artworks = []
  value.artists = []
  assert.deepEqual(decode(value).artworks, [])
  value.rooms = []
  assert.throws(() => decode(value), isCatalogError('invalid-data'))
})

test('schema and requested gallery identity are validated', () => {
  for (const value of [null, [], {}, { ...fixture(), schema_version: 2 }]) {
    assert.throws(() => decode(value), isCatalogError('invalid-data'))
  }
  const value = fixture()
  value.gallery.id = 'different-gallery'
  assert.throws(() => decode(value), isCatalogError('invalid-data'))
})

test('invalid layout and artist collection are still rejected', () => {
  const mutations: ((value: ReturnType<typeof fixture>) => void)[] = [
    (value) => value.rooms.push(value.rooms[0]),
    (value) => (value.rooms[1].number = value.rooms[0].number),
    (value) => value.artists.push(value.artists[0]),
    (value) => (value.rooms[0].theme.wall = 'red'),
    (value) => (value.rooms[0].center = [0, null, 0]),
    (value) => (value.rooms[0].width = '12'),
  ]
  for (const mutate of mutations) {
    const value = fixture()
    mutate(value)
    assert.throws(() => decode(value), isCatalogError('invalid-data'))
  }
})

test('a malformed artwork is skipped, a duplicate keeps the first valid record, and warnings identify the field', (t) => {
  const warn = t.mock.method(console, 'warn', () => {})
  const mutations: ((value: ReturnType<typeof fixture>) => void)[] = [
    (value) => (value.artworks[0] = null),
    (value) => (value.artworks[0].artist_id = 'missing'),
    (value) => (value.artworks[0].placement.room_id = 'missing'),
    (value) => (value.artworks[0].placement.position = [1000, 0, 0]),
    (value) => (value.artworks[0].placement.rotation = [0, '0', 0]),
    (value) => (value.artworks[0].placement.scale = 0),
    (value) => (value.artworks[0].id = 'constructor'),
    (value) => (value.artworks[0].source_url = 'ftp://example.com/art'),
    (value) => (value.artworks[0].description = 'a'.repeat(20001)),
    (value) => (value.artworks[0].dimensions = '🖼'.repeat(10001)),
  ]
  for (const mutate of mutations) {
    const value = fixture()
    mutate(value)
    const result = decode(value)
    assert.deepEqual(
      result.artworks.map(({ id }) => id),
      fixture()
        .artworks.slice(1)
        .map(({ id }: { id: string }) => id),
    )
    assert.deepEqual(result.gallery, decode(fixture()).gallery)
  }
  const value = fixture()
  value.artworks.push({ ...value.artworks[0], title: 'duplicate' })
  const result = decode(value)
  assert.equal(result.artworks.length, 24)
  assert.equal(result.artworks[0].title, value.artworks[0].title)
  assert.equal(warn.mock.callCount(), mutations.length + 1)
  assert.match(String(warn.mock.calls[0].arguments[1]), /artworks\[0\]/)
})

test('all invalid artworks result in an empty collection, but malformed envelopes remain rejected', (t) => {
  t.mock.method(console, 'warn', () => {})
  const value = fixture()
  value.artworks = [null, {}]
  assert.deepEqual(decode(value).artworks, [])
  for (const artworks of [null, {}, Array(2001).fill(null)]) {
    value.artworks = artworks
    assert.throws(() => decode(value), isCatalogError('invalid-data'))
  }
})

test('unreachable rooms, overlapping rooms, broken stair slope and unsafe spawn are rejected', () => {
  for (const mutate of [
    (value) => value.passages.pop(),
    (value) => (value.rooms[1].center = value.rooms[0].center),
    (value) => (value.passages[1].steps = 3),
    (value) => (value.passages[0].to_room_id = 'missing'),
    (value) => (value.passages[0].height = 1),
    (value) => (value.gallery.spawn_local_xz = [5.9, 0]),
    (value) => (value.gallery.spawn_room_id = 'missing'),
  ]) {
    const value = fixture()
    mutate(value)
    assert.throws(() => decode(value), isCatalogError('invalid-data'))
  }
})

test('a passage cannot run through an unrelated room interior', () => {
  const value = fixture()
  value.rooms.push({
    ...value.rooms[0],
    id: 'intruder',
    number: '99',
    title: 'Intruder',
    center: [0, 0, 10],
    width: 3,
    length: 2.4,
  })
  assert.throws(() => decode(value), /overlaps unrelated room/)
})

test('media paths resolve against API origin, CDN URLs stay intact and unsafe artworks are skipped', (t) => {
  t.mock.method(console, 'warn', () => {})
  let value = fixture()
  value.artworks[0].image_url = 'https://cdn.example.com/art.webp'
  assert.equal(decode(value).artworks[0].imageUrl, 'https://cdn.example.com/art.webp')
  for (const url of [
    'javascript:alert(1)',
    'data:image/png;base64,abc',
    '//evil.example/image',
    'https://user:pass@example.com/x',
    'image.webp',
    'file:///tmp/image',
  ]) {
    value = fixture()
    value.artworks[0].image_url = url
    assert.equal(decode(value).artworks.length, 23)
  }
  value = fixture()
  value.artworks[0].source_url = ''
  assert.equal(decode(value).artworks[0].sourceUrl, undefined)
  value.artworks[0].source_url = 'javascript:alert(1)'
  assert.equal(decode(value).artworks.length, 23)
})

test('environment settings default to mock and normalize the API trailing slash', () => {
  assert.deepEqual(readCatalogConfig({}), { source: 'mock' })
  assert.deepEqual(
    readCatalogConfig({
      VITE_GALLERY_DATA_SOURCE: 'api',
      VITE_GALLERY_API_BASE_URL: origin + '/api/v1',
    }),
    { source: 'api', baseUrl: origin + '/api/v1/', galleryId },
  )
  for (const env of [
    { VITE_GALLERY_DATA_SOURCE: 'other' },
    { VITE_GALLERY_DATA_SOURCE: 'api' },
    { VITE_GALLERY_DATA_SOURCE: 'api', VITE_GALLERY_API_BASE_URL: 'javascript:bad' },
    { VITE_GALLERY_DATA_SOURCE: 'api', VITE_GALLERY_API_BASE_URL: origin + '?key=secret' },
    {
      VITE_GALLERY_DATA_SOURCE: 'api',
      VITE_GALLERY_API_BASE_URL: origin,
      VITE_GALLERY_ID: '../bad',
    },
  ])
    assert.throws(() => readCatalogConfig(env), isCatalogError('configuration'))
})

test('production API path resolves against the browser origin, without accepting cross-origin paths', () => {
  const env = { VITE_GALLERY_DATA_SOURCE: 'api', VITE_GALLERY_API_BASE_URL: '/api/v1/' }
  assert.deepEqual(readCatalogConfig(env, origin), {
    source: 'api',
    baseUrl: origin + '/api/v1/',
    galleryId,
  })
  for (const base of ['//evil.example/api', '/\\evil.example/api', '/api/?secret=1']) {
    assert.throws(
      () => readCatalogConfig({ ...env, VITE_GALLERY_API_BASE_URL: base }, origin),
      isCatalogError('configuration'),
    )
  }
})

test('mock mode uses no network and returns independent snapshots', async () => {
  const provider = createCatalogProvider({ source: 'mock' }, async () => {
    throw new Error('mock must not fetch')
  })
  const a = await provider.load()
  const b = await provider.load()
  assert.equal(a.artworks.length, 24)
  assert.equal(a.gallery.rooms.length, 6)
  a.gallery.title = 'mutation'
  assert.equal(b.gallery.title, gallery.title)
})

test('API provider makes one public GET to the versioned snapshot endpoint', async () => {
  const calls: string[] = []
  const provider = createCatalogProvider(
    { source: 'api', baseUrl: origin + '/api/v1/', galleryId },
    async (url, init) => {
      calls.push(String(url))
      assert.equal(init?.method, 'GET')
      assert.equal(init?.credentials, 'omit')
      assert.equal(new Headers(init?.headers).get('Accept'), 'application/json')
      assert.ok(init?.signal instanceof AbortSignal)
      return Response.json(fixture())
    },
  )
  const result = await provider.load()
  assert.deepEqual(calls, [origin + '/api/v1/galleries/noora-gallery/snapshot/'])
  assert.equal(result.artworks.length, 24)
})

test('API provider exposes permanent HTTP, invalid JSON and invalid contract errors without mock fallback', async () => {
  const config = { source: 'api' as const, baseUrl: origin + '/api/v1/', galleryId }
  for (const [fetcher, code] of [
    [async () => new Response('missing', { status: 404 }), 'http'],
    [async () => new Response('<html>bad</html>'), 'invalid-data'],
    [async () => Response.json({ results: [] }), 'invalid-data'],
  ] as const) {
    await assert.rejects(createCatalogProvider(config, fetcher).load(), isCatalogError(code))
  }
})

test('cold gateway 502/503 and CORS-like network failure recover without refresh', async () => {
  let calls = 0
  const payload = await getJson(origin, {
    timeoutMs: 1000,
    retryDelayMs: 1,
    fetcher: async () => {
      calls++
      if (calls === 1) return new Response('gateway page', { status: 502 })
      if (calls === 2) throw new TypeError('Failed to fetch')
      if (calls === 3) return new Response('still waking', { status: 503 })
      if (calls === 4) return new Response('gateway timeout', { status: 504 })
      return Response.json(fixture())
    },
  })
  assert.equal(calls, 5)
  assert.equal(decode(payload).artworks.length, 24)
})

test('temporary response body interruption retries, malformed JSON does not', async () => {
  let calls = 0
  const payload = await getJson(origin, {
    timeoutMs: 1000,
    retryDelayMs: 1,
    fetcher: async () => {
      if (++calls === 1) {
        return new Response(
          new ReadableStream({
            start(c) {
              c.error(new TypeError('interrupted'))
            },
          }),
        )
      }
      return Response.json(fixture())
    },
  })
  assert.equal(decode(payload).artworks.length, 24)
  assert.equal(calls, 2)
  calls = 0
  await assert.rejects(
    getJson(origin, {
      retryDelayMs: 1,
      fetcher: async () => {
        calls++
        return new Response('<html>bad</html>')
      },
    }),
    isCatalogError('invalid-data'),
  )
  assert.equal(calls, 1)
})

test('permanent HTTP failures are not retried, even when gateway retry is enabled', async () => {
  for (const status of [401, 403, 404, 409, 429, 500]) {
    let calls = 0
    await assert.rejects(
      getJson(origin, {
        retryDelayMs: 1,
        fetcher: async () => {
          calls++
          return new Response('error', { status })
        },
      }),
      isCatalogError('http'),
    )
    assert.equal(calls, 1)
  }
})

test('retries share one total deadline and cancellation stops pending backoff', async () => {
  let calls = 0
  const fetcher: typeof fetch = async () => {
    calls++
    return new Response('waking', { status: 502 })
  }
  await assert.rejects(
    getJson(origin, {
      timeoutMs: 45,
      retryDelayMs: 2,
      fetcher,
    }),
    isCatalogError('timeout'),
  )
  assert.ok(calls > 1)
  calls = 0
  const controller = new AbortController()
  const request = getJson(origin, { signal: controller.signal, retryDelayMs: 1000, fetcher })
  await new Promise((resolve) => setTimeout(resolve, 10))
  controller.abort()
  await assert.rejects(request, { name: 'AbortError' })
  assert.equal(calls, 1)
})

test('timeout and caller abort cancel the request and do not masquerade as success', async () => {
  const waitingFetch: typeof fetch = async (_, options) => {
    const signal = options?.signal
    return new Promise<Response>((_, reject) => {
      signal?.addEventListener('abort', () => reject(signal.reason), { once: true })
    })
  }
  await assert.rejects(
    getJson(origin, { timeoutMs: 5, fetcher: waitingFetch }),
    isCatalogError('timeout'),
  )
  const controller = new AbortController()
  const pending = getJson(origin, { signal: controller.signal, fetcher: waitingFetch })
  controller.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  await assert.rejects(getJson(origin, { signal: controller.signal, fetcher: waitingFetch }), {
    name: 'AbortError',
  })
})

test('hosted API timeout accepts the longer cold-start budget but rejects invalid values', () => {
  const env = {
    VITE_GALLERY_DATA_SOURCE: 'api',
    VITE_GALLERY_API_BASE_URL: origin + '/api/v1/',
    VITE_GALLERY_API_TIMEOUT_MS: '90000',
  }
  assert.deepEqual(readCatalogConfig(env), {
    source: 'api',
    baseUrl: origin + '/api/v1/',
    galleryId,
    timeoutMs: 90000,
  })
  for (const timeout of ['0', 'NaN', '120001', '5.5']) {
    assert.throws(
      () => readCatalogConfig({ ...env, VITE_GALLERY_API_TIMEOUT_MS: timeout }),
      isCatalogError('configuration'),
    )
  }
})
