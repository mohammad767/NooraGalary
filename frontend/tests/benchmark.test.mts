import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createBenchmarkStore,
  createReport,
  summarizeFrames,
  type BenchmarkMetadata,
  type FrameSample,
} from '../src/features/benchmark/benchmark.ts'
import { readBenchmarkOptions } from '../src/features/benchmark/renderStrategy.ts'
import { createFrameBars, groupGeometryParts } from '../src/scenes/utils/boxBatches.ts'
import { gallery } from '../src/features/gallery/galleryData.ts'
import {
  buildRoomParts,
  buildPassageParts,
  buildGalleryParts,
} from '../src/features/gallery/galleryLayout.ts'
import type { GeometryPart } from '../src/features/gallery/gallery.types.ts'

const frame = (frameMs: number, drawCalls: number, location = 'room:01'): FrameSample => ({
  frameMs,
  drawCalls,
  triangles: drawCalls * 12,
  geometries: 10,
  textures: 8,
  location,
})

test('normal visits use optimized mode; baseline is explicit and debug-only', () => {
  assert.deepEqual(readBenchmarkOptions(''), { enabled: false, strategy: 'optimized' })
  assert.deepEqual(readBenchmarkOptions('?renderer=baseline'), {
    enabled: false,
    strategy: 'optimized',
  })
  assert.deepEqual(readBenchmarkOptions('?benchmark=1'), { enabled: true, strategy: 'optimized' })
  assert.deepEqual(readBenchmarkOptions('?benchmark=1&renderer=baseline'), {
    enabled: true,
    strategy: 'baseline',
  })
})

test('benchmark reports real interval-based average FPS and frame-time tail', () => {
  const result = summarizeFrames([
    frame(10, 20),
    frame(20, 30),
    frame(30, 40),
    frame(40, 50),
    frame(0, 100),
  ])
  assert.equal(result?.frames, 4)
  assert.equal(result?.durationMs, 100)
  assert.equal(result?.averageFps, 40)
  assert.equal(result?.medianFrameMs, 25)
  assert.equal(result?.p95FrameMs, 40)
  assert.equal(result?.worstFrameMs, 40)
  assert.equal(result?.averageDrawCalls, 35)
  assert.equal(result?.peakDrawCalls, 50)
  assert.equal(result?.averageTriangles, 420)
  assert.equal(result?.peakTextures, 8)
  assert.equal(result?.peakJsHeapMB, undefined)
  assert.equal(summarizeFrames([]), null)
})

test('local report keeps strategy, device metadata and location breakdown', () => {
  const metadata: BenchmarkMetadata = {
    startedAt: '2026-12-23T00:00:00.000Z',
    strategy: 'optimized',
    canvasWidth: 800,
    canvasHeight: 500,
    pixelRatio: 1,
    renderer: null,
    userAgent: 'test',
    catalogId: 'noora-gallery',
    roomCount: 6,
    artworkCount: 24,
  }
  const a = { ...frame(20, 10), jsHeapMB: 43 }
  const b = { ...frame(40, 20, 'passage:stairs'), jsHeapMB: 51 }
  const r = createReport(metadata, [a, b], 'manual')
  assert.equal(r?.metadata.strategy, 'optimized')
  assert.equal(r?.summary.peakJsHeapMB, 51)
  assert.equal(r?.locations['room:01'].frames, 1)
  assert.equal(r?.locations['passage:stairs'].averageFps, 25)
  assert.equal(createReport(metadata, [], 'paused'), null)
})

test('benchmark external store publishes immutable-view updates and detaches listeners', () => {
  const store = createBenchmarkStore()
  let calls = 0
  const stop = store.subscribe(() => calls++)
  const initial = store.getSnapshot()
  store.publish({ status: 'recording', summary: null, report: null })
  assert.equal(calls, 1)
  assert.equal(initial.status, 'ready')
  assert.equal(store.getSnapshot().status, 'recording')
  stop()
  store.publish({ status: 'ready', summary: null, report: null })
  assert.equal(calls, 1)
})

test('batching preserves every collider-aligned box and never mixes shadow/material properties', () => {
  const parts: GeometryPart[] = [
    { id: 'floor', kind: 'floor', center: [0, 0, 0], size: [2, 1, 2] },
    { id: 'wall1', kind: 'wall', center: [1, 2, 3], size: [0.2, 2, 6] },
    { id: 'wall2', kind: 'wall', center: [-1, 2, 3], size: [0.2, 2, 6] },
    { id: 'ceiling', kind: 'ceiling', center: [0, 3, 0], size: [2, 0.2, 2] },
  ]
  const batches = groupGeometryParts(parts, (p) => (p.kind === 'ceiling' ? '#ffffff' : '#777777'))
  assert.equal(batches.length, 3)
  assert.equal(batches.find((b) => b.receiveShadow)?.boxes.length, 1)
  assert.equal(batches.find((b) => !b.receiveShadow && b.color === '#777777')?.boxes.length, 2)
  const normalize = (boxes: { center: number[]; size: number[] }[]) =>
    boxes.map((b) => JSON.stringify([b.center, b.size])).sort()
  assert.deepEqual(normalize(batches.flatMap((b) => b.boxes)), normalize(parts))
  const whole = buildGalleryParts(gallery)
  const grouped = [
    ...gallery.rooms.flatMap((room) =>
      groupGeometryParts(buildRoomParts(gallery, room), (part) =>
        part.kind === 'floor'
          ? room.theme.floor
          : part.kind === 'ceiling'
            ? room.theme.ceiling
            : part.kind === 'lintel'
              ? '#9e8b6d'
              : room.theme.wall,
      ),
    ),
    ...gallery.passages.flatMap((passage) =>
      groupGeometryParts(buildPassageParts(gallery, passage), (part) =>
        part.kind === 'floor' ? '#6e6250' : part.kind === 'ceiling' ? '#ddcdb3' : '#c5b092',
      ),
    ),
  ]
  assert.deepEqual(normalize(grouped.flatMap((b) => b.boxes)), normalize(whole))
  assert.equal(whole.length, 98)
  assert(grouped.length < whole.length / 2)
})

test('all four instanced frame bars reproduce legacy dimensions on both portrait and landscape artwork', () => {
  for (const [width, height] of [
    [1.3, 0.8],
    [0.8, 1.55],
  ]) {
    const bars = createFrameBars(width, height)
    assert.equal(bars.length, 4)
    assert.deepEqual(bars[0].center, [0, height / 2 + 0.0375, 0.025])
    assert.deepEqual(bars[1].center, [0, -height / 2 - 0.0375, 0.025])
    assert.deepEqual(bars[2].center, [-width / 2 - 0.0375, 0, 0.025])
    assert.deepEqual(bars[3].center, [width / 2 + 0.0375, 0, 0.025])
    assert.deepEqual(bars[0].size, [width + 0.15, 0.075, 0.07])
    assert.deepEqual(bars[2].size, [0.075, height, 0.07])
  }
})
