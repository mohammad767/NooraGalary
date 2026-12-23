import assert from 'node:assert/strict'
import test from 'node:test'
import { gallery } from '../src/features/gallery/galleryData.ts'
import { mockArtworks } from '../src/features/artworks/data/mockArtworks.ts'
import { getArtworksForRoom } from '../src/features/artworks/utils/artworkPlacement.ts'
import {
  buildGalleryParts,
  buildRoomParts,
  buildPassageParts,
  findRoom,
  getGallerySpawn,
  getMountedRoomIds,
  locateGalleryPosition,
  locationKey,
  passageBounds,
} from '../src/features/gallery/galleryLayout.ts'
import {
  MAX_STAIR_STEP_HEIGHT,
  MIN_STAIR_TREAD_WIDTH,
  STAIR_SNAP_DISTANCE,
} from '../src/controllers/first-person/constants.ts'
import type { GeometryPart, Position3 } from '../src/features/gallery/gallery.types.ts'

const contains = (part: GeometryPart, point: Position3) =>
  point.every((value, axis) => Math.abs(value - part.center[axis]) <= part.size[axis] / 2 + 1e-9)

test('gallery model has three distinct rooms, two valid passages and a valid spawn', () => {
  assert.equal(gallery.rooms.length, 3)
  assert.equal(new Set(gallery.rooms.map((room) => room.id)).size, 3)
  assert.equal(gallery.passages.length, 2)
  assert.equal(findRoom(gallery, gallery.spawnRoomId).id, 'main-gallery')
  assert.deepEqual(getGallerySpawn(gallery, 0.9), [0, 0.9, -5.5])
  assert.deepEqual(locateGalleryPosition(gallery, getGallerySpawn(gallery, 0.9)), {
    kind: 'room',
    roomId: gallery.spawnRoomId,
  })
  for (const passage of gallery.passages) {
    const bounds = passageBounds(gallery, passage)
    assert.equal(bounds.length, passage.steps ? 10 : 4)
    assert.ok(passage.width > 0.7 && passage.height > 1.8)
  }
})

test('every artwork remains uniquely assigned to an independent room and inside its local bounds', () => {
  assert.equal(new Set(mockArtworks.map((artwork) => artwork.id)).size, 12)
  for (const room of gallery.rooms) {
    const works = getArtworksForRoom(mockArtworks, room.id)
    assert.equal(works.length, 4)
    for (const { placement } of works) {
      assert.ok(Math.abs(Math.abs(placement.position[0]) - (room.width / 2 - 0.18)) < 1e-9)
      assert.ok(Math.abs(placement.position[2]) < room.length / 2)
      assert.ok(placement.position[1] < room.height)
    }
  }
})

test('room and passage detection follows the entire chain in both directions', () => {
  const sequence: Position3[] = [
    [0, 1.6, -5.5],
    [0, 1.6, 9],
    [0, 1.6, 19],
    [0, 2.8, 31],
    [0, 4, 44],
  ]
  const expected = [
    'room:main-gallery',
    'passage:passage-01-02',
    'room:print-portrait',
    'passage:passage-02-03',
    'room:color-form',
  ]
  assert.deepEqual(
    sequence.map((position) => locationKey(locateGalleryPosition(gallery, position)!)),
    expected,
  )
  assert.deepEqual(
    [...sequence]
      .reverse()
      .map((position) => locationKey(locateGalleryPosition(gallery, position)!)),
    [...expected].reverse(),
  )
  assert.equal(locateGalleryPosition(gallery, [3, 1.6, 10]), null)
  assert.equal(locateGalleryPosition(gallery, [0, 4, 53]), null)
  assert.equal(locateGalleryPosition(gallery, [0, 1.6, 44]), null)
})

test('only current and adjacent resources are selected, including both passage endpoints', () => {
  const at = (z: number, y = 1.6) =>
    getMountedRoomIds(gallery, locateGalleryPosition(gallery, [0, y, z])!)
  assert.deepEqual(at(0), ['main-gallery', 'print-portrait'])
  assert.deepEqual(at(10), ['main-gallery', 'print-portrait'])
  assert.deepEqual(at(19), ['main-gallery', 'print-portrait', 'color-form'])
  assert.deepEqual(at(31, 2.8), ['print-portrait', 'color-form'])
  assert.deepEqual(at(44, 4), ['print-portrait', 'color-form'])
  assert.deepEqual(at(0), ['main-gallery', 'print-portrait'])
})

test('procedural collider parts have positive dimensions and unique IDs', () => {
  const parts = buildGalleryParts(gallery)
  assert.equal(parts.length, new Set(parts.map((part) => part.id)).size)
  for (const part of parts) assert.ok(part.size.every((size) => size > 0))
})

function surfaceAt(parts: GeometryPart[], z: number): number {
  const floors = parts.filter(
    (part) => part.kind === 'floor' && Math.abs(z - part.center[2]) <= part.size[2] / 2 + 1e-9,
  )
  assert.ok(floors.length > 0, `floor gap at ${z}`)
  return Math.max(...floors.map((part) => part.center[1] + part.size[1] / 2))
}

test('internal doors are open at the local floor level and side walls and lintels remain solid', () => {
  const parts = buildGalleryParts(gallery)
  for (const passage of gallery.passages) {
    const { startZ, endZ, y, endY } = passageBounds(gallery, passage)
    for (const z of [startZ, (startZ + endZ) / 2, endZ]) {
      const centerY = surfaceAt(parts, z) + 0.9
      assert.equal(
        parts.some((part) => contains(part, [0, centerY, z])),
        false,
      )
      assert.ok(parts.some((part) => part.kind !== 'floor' && contains(part, [1.25, centerY, z])))
    }
    assert.ok(parts.some((part) => part.kind === 'lintel' && contains(part, [0, y + 3.1, startZ])))
    assert.ok(parts.some((part) => part.kind === 'lintel' && contains(part, [0, endY + 3.1, endZ])))
    assert.ok(
      buildPassageParts(gallery, passage).some((part) =>
        contains(part, [0, endY + 2.9, (startZ + endZ) / 2]),
      ),
    )
  }
})

test('twelve ascending treads are continuous, within the character step/snap limits, and reach the upper room', () => {
  const stairs = gallery.passages[1]
  const bounds = passageBounds(gallery, stairs)
  assert.equal(bounds.steps, 12)
  assert.equal(bounds.rise, 2.4)
  assert.ok(bounds.rise / bounds.steps < MAX_STAIR_STEP_HEIGHT)
  assert.ok(bounds.rise / bounds.steps < STAIR_SNAP_DISTANCE)
  assert.ok(bounds.length / bounds.steps > MIN_STAIR_TREAD_WIDTH)
  let prior = 0
  const stairParts = buildPassageParts(gallery, stairs)
  for (let i = 0; i < bounds.steps; i++) {
    const z = bounds.startZ + (bounds.length * (i + 0.5)) / bounds.steps
    const top = surfaceAt(stairParts, z)
    assert.ok(Math.abs(top - (i + 1) * 0.2) < 1e-8)
    assert.ok(top > prior && top - prior < MAX_STAIR_STEP_HEIGHT)
    prior = top
  }
  assert.ok(Math.abs(prior - findRoom(gallery, 'color-form').center[1]) < 1e-8)
})

test('a continuous walkable floor spans all rooms and stairs; exterior end walls are closed', () => {
  const parts = buildGalleryParts(gallery)
  let top = 0
  for (let z = -7.8; z < 51.9; z += 0.03) {
    const next = surfaceAt(parts, z)
    assert.ok(Math.abs(next - top) <= MAX_STAIR_STEP_HEIGHT, `unsafe stair seam at ${z}`)
    top = next
  }
  assert.ok(parts.some((part) => part.kind === 'wall' && contains(part, [0, 0.9, -8])))
  assert.ok(parts.some((part) => part.kind === 'wall' && contains(part, [0, 3.3, 52])))
  for (const room of gallery.rooms) {
    assert.ok(
      buildRoomParts(gallery, room).some((part) =>
        contains(part, [room.center[0] - room.width / 2, room.center[1] + 0.9, room.center[2]]),
      ),
    )
  }
})
