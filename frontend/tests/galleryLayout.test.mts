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
  passagePoint,
} from '../src/features/gallery/galleryLayout.ts'
import {
  MAX_STAIR_STEP_HEIGHT,
  MIN_STAIR_TREAD_WIDTH,
  STAIR_SNAP_DISTANCE,
} from '../src/controllers/first-person/constants.ts'
import type { GeometryPart, Position3 } from '../src/features/gallery/gallery.types.ts'

const contains = (part: GeometryPart, point: Position3) =>
  point.every((value, axis) => Math.abs(value - part.center[axis]) <= part.size[axis] / 2 + 1e-9)

const atRoom = (id: string): Position3 => {
  const [x, y, z] = findRoom(gallery, id).center
  return [x, y + 1.6, z]
}

test('six unique rooms form connected ground, upstairs and basement wings', () => {
  assert.equal(gallery.rooms.length, 6)
  assert.equal(new Set(gallery.rooms.map((room) => room.id)).size, 6)
  assert.equal(gallery.passages.length, 5)
  assert.deepEqual(
    gallery.rooms.map((room) => room.center[1]),
    [0, 0, 2.4, 2.4, -2.4, -2.4],
  )
  assert.deepEqual(getGallerySpawn(gallery, 0.9), [0, 0.9, -5.5])
  assert.deepEqual(locateGalleryPosition(gallery, getGallerySpawn(gallery, 0.9)), {
    kind: 'room',
    roomId: gallery.spawnRoomId,
  })
  const reachable = new Set([gallery.spawnRoomId])
  for (let i = 0; i < gallery.rooms.length; i++) {
    for (const passage of gallery.passages) {
      if (reachable.has(passage.fromRoomId)) reachable.add(passage.toRoomId)
      if (reachable.has(passage.toRoomId)) reachable.add(passage.fromRoomId)
    }
  }
  assert.equal(reachable.size, 6)
  for (const passage of gallery.passages) {
    const bounds = passageBounds(gallery, passage)
    assert.ok(bounds.length > 0 && passage.width > 0.7 && passage.height > 1.8)
  }
  assert.deepEqual(
    gallery.passages.map((passage) => {
      const { axis, direction } = passageBounds(gallery, passage)
      return [axis, direction]
    }),
    [
      ['z', 1],
      ['z', 1],
      ['x', 1],
      ['x', -1],
      ['z', -1],
    ],
  )
})

test('all twenty-four artworks are unique, within room bounds and clear of doorways', () => {
  assert.equal(new Set(mockArtworks.map((artwork) => artwork.id)).size, 24)
  for (const room of gallery.rooms) {
    const works = getArtworksForRoom(mockArtworks, room.id)
    assert.equal(works.length, 4)
    for (const { placement } of works) {
      assert.ok(Math.abs(Math.abs(placement.position[0]) - (room.width / 2 - 0.18)) < 1e-9)
      assert.ok(Math.abs(placement.position[2]) + 0.75 < room.length / 2)
      assert.ok(placement.position[1] + 0.85 < room.height)
      const wall = placement.position[0] < 0 ? 'left' : 'right'
      for (const passage of gallery.passages) {
        const bounds = passageBounds(gallery, passage)
        if (
          (passage.fromRoomId === room.id && bounds.fromSide === wall) ||
          (passage.toRoomId === room.id && bounds.toSide === wall)
        ) {
          assert.ok(Math.abs(placement.position[2]) - 0.75 > passage.width / 2)
        }
      }
    }
  }
})

test('location detection recognizes every room and all five passage axes and elevations', () => {
  for (const room of gallery.rooms) {
    assert.equal(locationKey(locateGalleryPosition(gallery, atRoom(room.id))!), 'room:' + room.id)
    assert.equal(
      locateGalleryPosition(gallery, [room.center[0], room.center[1] - 1, room.center[2]]),
      null,
    )
  }
  for (const passage of gallery.passages) {
    const bounds = passageBounds(gallery, passage)
    for (const f of [0.1, 0.5, 0.9]) {
      const position = passagePoint(bounds, bounds.length * f, bounds.y + bounds.rise * f + 1.6)
      assert.equal(locationKey(locateGalleryPosition(gallery, position)!), 'passage:' + passage.id)
    }
    const outside = passagePoint(
      bounds,
      bounds.length / 2,
      bounds.y + bounds.rise / 2 + 1.6,
      passage.width / 2 + 0.5,
    )
    assert.equal(locateGalleryPosition(gallery, outside), null)
  }
})

test('artwork residency includes only the connected neighbors or passage endpoints', () => {
  const at = (id: string) => getMountedRoomIds(gallery, { kind: 'room', roomId: id })
  assert.deepEqual(at('main-gallery'), ['main-gallery', 'print-portrait'])
  assert.deepEqual(at('print-portrait'), [
    'main-gallery',
    'print-portrait',
    'color-form',
    'heritage-vault',
  ])
  assert.deepEqual(at('color-form'), ['print-portrait', 'color-form', 'modern-salon'])
  assert.deepEqual(at('modern-salon'), ['color-form', 'modern-salon'])
  assert.deepEqual(at('heritage-vault'), ['print-portrait', 'heritage-vault', 'paper-cabinet'])
  assert.deepEqual(at('paper-cabinet'), ['heritage-vault', 'paper-cabinet'])
  for (const passage of gallery.passages) {
    assert.deepEqual(
      new Set(getMountedRoomIds(gallery, { kind: 'passage', passageId: passage.id })),
      new Set([passage.fromRoomId, passage.toRoomId]),
    )
  }
})

test('procedural collider parts have positive dimensions and unique IDs', () => {
  const parts = buildGalleryParts(gallery)
  assert.equal(parts.length, new Set(parts.map((part) => part.id)).size)
  for (const part of parts) assert.ok(part.size.every((size) => size > 0))
})

function surfaceAt(parts: GeometryPart[], point: Position3): number {
  const floors = parts.filter(
    (part) =>
      part.kind === 'floor' &&
      Math.abs(point[0] - part.center[0]) <= part.size[0] / 2 + 1e-9 &&
      Math.abs(point[2] - part.center[2]) <= part.size[2] / 2 + 1e-9,
  )
  assert.ok(floors.length > 0, `floor gap at ${point}`)
  return Math.max(...floors.map((part) => part.center[1] + part.size[1] / 2))
}

test('all five doors have open walkable thresholds, closed sides and lintels', () => {
  const parts = buildGalleryParts(gallery)
  for (const passage of gallery.passages) {
    const bounds = passageBounds(gallery, passage)
    for (const distance of [0, bounds.length / 2, bounds.length]) {
      const y = surfaceAt(parts, passagePoint(bounds, distance, 0)) + 0.9
      const center = passagePoint(bounds, distance, y)
      assert.equal(
        parts.some((part) => contains(part, center)),
        false,
        passage.id,
      )
      assert.ok(
        parts.some(
          (part) =>
            part.kind !== 'floor' &&
            contains(part, passagePoint(bounds, distance, y, passage.width / 2 + 0.05)),
        ),
      )
    }
    assert.ok(
      parts.some(
        (part) =>
          part.kind === 'lintel' &&
          contains(part, passagePoint(bounds, 0, bounds.y + passage.height + 0.1)),
      ),
    )
    assert.ok(
      parts.some(
        (part) =>
          part.kind === 'lintel' &&
          contains(part, passagePoint(bounds, bounds.length, bounds.endY + passage.height + 0.1)),
      ),
    )
    assert.ok(
      buildPassageParts(gallery, passage).some(
        (part) =>
          part.kind === 'ceiling' &&
          contains(
            part,
            passagePoint(
              bounds,
              bounds.length / 2,
              Math.max(bounds.y, bounds.endY) + passage.height + 0.1,
            ),
          ),
      ),
    )
  }
})

test('both stairways have twelve signed risers within autostep and snap limits', () => {
  const stairs = gallery.passages.filter((passage) => passage.steps)
  assert.equal(stairs.length, 2)
  assert.deepEqual(
    stairs.map((passage) => passageBounds(gallery, passage).rise),
    [2.4, -2.4],
  )
  for (const passage of stairs) {
    const bounds = passageBounds(gallery, passage)
    assert.equal(bounds.steps, 12)
    const riser = Math.abs(bounds.rise) / bounds.steps
    assert.ok(riser < MAX_STAIR_STEP_HEIGHT && riser < STAIR_SNAP_DISTANCE)
    assert.ok(bounds.length / bounds.steps > MIN_STAIR_TREAD_WIDTH)
    const parts = buildPassageParts(gallery, passage)
    for (let i = 0; i < bounds.steps; i++) {
      const point = passagePoint(bounds, (bounds.length * (i + 0.5)) / bounds.steps, 0)
      const expected = bounds.y + (bounds.rise * (i + (bounds.rise > 0 ? 1 : 0))) / bounds.steps
      assert.ok(Math.abs(surfaceAt(parts, point) - expected) < 1e-8)
    }
  }
})

test('each passage is continuous in either direction and unused room walls are sealed', () => {
  const parts = buildGalleryParts(gallery)
  for (const passage of gallery.passages) {
    const bounds = passageBounds(gallery, passage)
    let top = bounds.y
    for (let d = -0.5; d <= bounds.length + 0.5; d += 0.03) {
      const next = surfaceAt(parts, passagePoint(bounds, d, 0))
      assert.ok(Math.abs(next - top) <= MAX_STAIR_STEP_HEIGHT, `unsafe seam: ${passage.id} at ${d}`)
      top = next
    }
    assert.ok(Math.abs(top - bounds.endY) < 1e-8)
  }
  for (const room of gallery.rooms) {
    const [x, y, z] = room.center
    const doors = gallery.passages.flatMap((passage) => {
      const b = passageBounds(gallery, passage)
      return passage.fromRoomId === room.id
        ? [b.fromSide]
        : passage.toRoomId === room.id
          ? [b.toSide]
          : []
    })
    const walls: [string, Position3][] = [
      ['left', [x - room.width / 2, y + 0.9, z]],
      ['right', [x + room.width / 2, y + 0.9, z]],
      ['back', [x, y + 0.9, z - room.length / 2]],
      ['front', [x, y + 0.9, z + room.length / 2]],
    ]
    for (const [side, center] of walls) {
      assert.equal(
        buildRoomParts(gallery, room).some(
          (part) => part.kind === 'wall' && contains(part, center),
        ),
        !doors.some((door) => door === side),
      )
    }
  }
})
