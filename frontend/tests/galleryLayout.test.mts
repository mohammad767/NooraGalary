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
    assert.equal(bounds.length, 4)
    assert.ok(passage.width > 0.7 && passage.height > 1.8)
  }
})

test('every artwork remains uniquely assigned to an independent room and inside its local bounds', () => {
  assert.equal(new Set(mockArtworks.map((artwork) => artwork.id)).size, 6)
  for (const room of gallery.rooms) {
    const works = getArtworksForRoom(mockArtworks, room.id)
    assert.equal(works.length, 2)
    for (const { placement } of works) {
      assert.ok(Math.abs(Math.abs(placement.position[0]) - (room.width / 2 - 0.18)) < 1e-9)
      assert.ok(Math.abs(placement.position[2]) < room.length / 2)
      assert.ok(placement.position[1] < room.height)
    }
  }
})

test('room and passage detection follows the entire chain in both directions', () => {
  const sequence = [-5.5, 9, 19, 28, 38]
  const expected = [
    'room:main-gallery',
    'passage:passage-01-02',
    'room:print-portrait',
    'passage:passage-02-03',
    'room:color-form',
  ]
  assert.deepEqual(
    sequence.map((z) => locationKey(locateGalleryPosition(gallery, [0, 1.6, z])!)),
    expected,
  )
  assert.deepEqual(
    [...sequence].reverse().map((z) => locationKey(locateGalleryPosition(gallery, [0, 1.6, z])!)),
    [...expected].reverse(),
  )
  assert.equal(locateGalleryPosition(gallery, [3, 1.6, 10]), null)
  assert.equal(locateGalleryPosition(gallery, [0, 1.6, 47]), null)
})

test('only current and adjacent resources are selected, including both passage endpoints', () => {
  const at = (z: number) => getMountedRoomIds(gallery, locateGalleryPosition(gallery, [0, 1.6, z])!)
  assert.deepEqual(at(0), ['main-gallery', 'print-portrait'])
  assert.deepEqual(at(10), ['main-gallery', 'print-portrait'])
  assert.deepEqual(at(19), ['main-gallery', 'print-portrait', 'color-form'])
  assert.deepEqual(at(28), ['print-portrait', 'color-form'])
  assert.deepEqual(at(38), ['print-portrait', 'color-form'])
  assert.deepEqual(at(0), ['main-gallery', 'print-portrait'])
})

test('procedural collider parts have positive dimensions and unique IDs', () => {
  const parts = buildGalleryParts(gallery)
  assert.equal(parts.length, new Set(parts.map((part) => part.id)).size)
  for (const part of parts) assert.ok(part.size.every((size) => size > 0))
})

test('every internal door is traversable at player height while side walls and lintels remain solid', () => {
  const parts = buildGalleryParts(gallery)
  for (const passage of gallery.passages) {
    const { startZ, endZ } = passageBounds(gallery, passage)
    for (const z of [startZ, (startZ + endZ) / 2, endZ]) {
      assert.equal(
        parts.some((part) => contains(part, [0, 0.9, z])),
        false,
      )
      assert.ok(parts.some((part) => part.kind !== 'floor' && contains(part, [1.25, 0.9, z])))
    }
    assert.ok(parts.some((part) => part.kind === 'lintel' && contains(part, [0, 3.1, startZ])))
    assert.ok(
      buildPassageParts(gallery, passage).some((part) =>
        contains(part, [0, 2.9, (startZ + endZ) / 2]),
      ),
    )
  }
})

test('the continuous floor spans rooms and passages and both exterior end walls are closed', () => {
  const parts = buildGalleryParts(gallery)
  const floors = parts.filter((part) => part.kind === 'floor')
  for (let z = -7.8; z < 45.9; z += 0.05) {
    assert.ok(
      floors.some((part) => contains(part, [0, -0.1, z])),
      `floor gap at ${z}`,
    )
  }
  assert.ok(parts.some((part) => part.kind === 'wall' && contains(part, [0, 0.9, -8])))
  assert.ok(parts.some((part) => part.kind === 'wall' && contains(part, [0, 0.9, 46])))
  for (const room of gallery.rooms) {
    assert.ok(
      buildRoomParts(gallery, room).some((part) =>
        contains(part, [room.center[0] - room.width / 2, 0.9, room.center[2]]),
      ),
    )
  }
})
