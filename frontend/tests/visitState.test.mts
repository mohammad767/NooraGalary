import assert from 'node:assert/strict'
import test from 'node:test'
import { GalleryEngineLoadError, loadGalleryEngine } from '../src/scenes/galleryEngineLoad.ts'
import {
  canControl,
  initialVisitState,
  isSceneMounted,
  visitReducer,
  type VisitState,
} from '../src/features/visit/visitState.ts'

function readyVisit(): VisitState {
  let state = visitReducer(initialVisitState, { type: 'start', totalArtworks: 1 })
  state = visitReducer(state, { type: 'controller-ready', ready: true })
  return visitReducer(state, { type: 'asset-settled', id: 'art-1', result: 'loaded' })
}

test('enter waits for the controller and every distinct artwork', () => {
  let state = visitReducer(initialVisitState, { type: 'start', totalArtworks: 2 })
  assert.equal(state.mode, 'loading')
  state = visitReducer(state, { type: 'asset-settled', id: 'one', result: 'loaded' })
  state = visitReducer(state, { type: 'asset-settled', id: 'one', result: 'loaded' })
  state = visitReducer(state, { type: 'controller-ready', ready: true })
  assert.equal(state.mode, 'loading')
  state = visitReducer(state, { type: 'asset-settled', id: 'two', result: 'failed' })
  assert.equal(state.mode, 'ready')
  assert.equal(state.loadedArtworks.two, 'failed')
})

test('an empty room can be ready without artwork assets', () => {
  const state = visitReducer(visitReducer(initialVisitState, { type: 'start', totalArtworks: 0 }), {
    type: 'controller-ready',
    ready: true,
  })
  assert.equal(state.mode, 'ready')
})

test('pointer lock unlocks exploration and pauses without remounting the scene', () => {
  let state = readyVisit()
  state = visitReducer(state, { type: 'pointer-change', locked: true })
  assert.equal(state.mode, 'exploring')
  state = visitReducer(state, { type: 'pointer-change', locked: false })
  assert.equal(state.mode, 'paused')
  assert.ok(isSceneMounted(state.mode))
  assert.equal(canControl(state.mode), false)
  state = visitReducer(state, { type: 'pointer-change', locked: true })
  assert.equal(state.mode, 'exploring')
  assert.equal(state.attempt, 1)
})

test('artwork details take precedence over asynchronous pointer unlock, then resume', () => {
  let state = visitReducer(readyVisit(), { type: 'pointer-change', locked: true })
  state = visitReducer(state, { type: 'inspect', id: 'art-1' })
  assert.equal(state.mode, 'inspecting')
  assert.equal(canControl(state.mode), false)
  state = visitReducer(state, { type: 'pointer-change', locked: false })
  assert.equal(state.mode, 'inspecting')
  assert.equal(state.selectedId, 'art-1')
  state = visitReducer(state, { type: 'close-details' })
  assert.equal(state.mode, 'paused')
  assert.equal(state.selectedId, null)
  state = visitReducer(state, { type: 'pointer-change', locked: true })
  state = visitReducer(state, { type: 'inspect', id: 'art-1' })
  assert.deepEqual(state.viewedIds, ['art-1'])
})

test('pointer lock denied keeps the pause screen actionable', () => {
  let state = visitReducer(readyVisit(), { type: 'pointer-error', message: 'denied' })
  assert.equal(state.mode, 'ready')
  assert.equal(state.message, 'denied')
  state = visitReducer(state, { type: 'pointer-change', locked: true })
  assert.equal(state.message, null)
  assert.equal(state.mode, 'exploring')
})

test('collection detail needs no WebGL and closes back to the collection', () => {
  let state = visitReducer(initialVisitState, { type: 'collection' })
  state = visitReducer(state, { type: 'inspect', id: 'art-1' })
  assert.equal(state.mode, 'collection-details')
  assert.equal(isSceneMounted(state.mode), false)
  state = visitReducer(state, { type: 'close-details' })
  assert.equal(state.mode, 'collection')
})

test('retry opens a fresh loading session and exit ignores late scene events', () => {
  let state = visitReducer(readyVisit(), { type: 'failure', message: 'WebGL unavailable' })
  assert.equal(state.mode, 'error')
  assert.equal(isSceneMounted(state.mode), false)
  state = visitReducer(state, { type: 'start', totalArtworks: 1 })
  assert.equal(state.attempt, 2)
  assert.deepEqual(state.loadedArtworks, {})
  state = visitReducer(state, { type: 'home' })
  state = visitReducer(state, { type: 'pointer-change', locked: true })
  state = visitReducer(state, { type: 'asset-settled', id: 'late', result: 'loaded' })
  assert.equal(state.mode, 'landing')
  assert.deepEqual(state.loadedArtworks, {})
})

test('initial room plus adjoining artwork IDs alone gate entry, not distant works', () => {
  let state = visitReducer(initialVisitState, {
    type: 'start',
    totalArtworks: 6,
    initialArtworkIds: ['a', 'b', 'c', 'd'],
    location: { kind: 'room', roomId: 'main-gallery' },
  })
  state = visitReducer(state, { type: 'controller-ready', ready: true })
  for (const id of ['a', 'b', 'c', 'distant']) {
    state = visitReducer(state, { type: 'asset-settled', id, result: 'loaded' })
  }
  assert.equal(state.mode, 'loading')
  state = visitReducer(state, { type: 'asset-settled', id: 'd', result: 'failed' })
  assert.equal(state.mode, 'ready')
  assert.equal(state.totalArtworks, 6)
})

test('moving between rooms releases only unloaded image status and keeps visited progress', () => {
  let state = visitReducer(readyVisit(), { type: 'pointer-change', locked: true })
  state = visitReducer(state, { type: 'inspect', id: 'art-1' })
  state = visitReducer(state, { type: 'close-details' })
  state = visitReducer(state, { type: 'pointer-change', locked: true })
  state = visitReducer(state, {
    type: 'location-change',
    location: { kind: 'passage', passageId: 'p' },
  })
  state = visitReducer(state, { type: 'asset-released', id: 'art-1' })
  assert.equal(state.mode, 'exploring')
  assert.deepEqual(state.location, { kind: 'passage', passageId: 'p' })
  assert.deepEqual(state.viewedIds, ['art-1'])
  assert.equal(state.loadedArtworks['art-1'], undefined)
  state = visitReducer(state, { type: 'asset-settled', id: 'art-1', result: 'loaded' })
  assert.equal(state.loadedArtworks['art-1'], 'loaded')
})

test('slow or pending artwork assets never block a ready 3D controller indefinitely', () => {
  let state = visitReducer(initialVisitState, { type: 'start', totalArtworks: 8 })
  state = visitReducer(state, { type: 'continue-with-pending-artworks' })
  assert.equal(state.mode, 'loading')
  state = visitReducer(state, { type: 'controller-ready', ready: true })
  state = visitReducer(state, { type: 'continue-with-pending-artworks' })
  assert.equal(state.mode, 'ready')
  state = visitReducer(state, { type: 'pointer-change', locked: true })
  assert.equal(state.mode, 'exploring')
  state = visitReducer(state, { type: 'asset-settled', id: 'late', result: 'loaded' })
  assert.equal(state.loadedArtworks.late, 'loaded')
  assert.equal(state.mode, 'exploring')
})

test('failed 3D imports are distinguished from WebGL failures and require a fresh page', async () => {
  const cause = new TypeError('Network interruption')
  await assert.rejects(
    loadGalleryEngine(async () => {
      throw cause
    }),
    (error) => error instanceof GalleryEngineLoadError && error.cause === cause,
  )
  assert.equal(await loadGalleryEngine(async () => 'module'), 'module')
  let state = visitReducer(initialVisitState, { type: 'start', totalArtworks: 8 })
  state = visitReducer(state, { type: 'failure', message: 'Download failed', requiresReload: true })
  assert.equal(state.requiresReload, true)
  assert.equal(state.mode, 'error')
  state = visitReducer(state, { type: 'collection' })
  assert.equal(state.requiresReload, false)
})
