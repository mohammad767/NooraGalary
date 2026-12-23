import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  calculateFrameMovement,
  calculateMovementDirection,
  calculateMovementVelocity,
} from '../src/controllers/utils/movement.ts'
import { getArtworksForRoom } from '../src/features/artworks/utils/artworkPlacement.ts'
import { mockArtworks } from '../src/features/artworks/data/mockArtworks.ts'

const idle = { forward: false, backward: false, left: false, right: false }

test('idle and opposing inputs produce no movement', () => {
  assert.equal(calculateMovementDirection(idle, 0).length(), 0)
  assert.equal(
    calculateMovementDirection({ ...idle, forward: true, backward: true }, 0).length(),
    0,
  )
  assert.equal(
    calculateMovementDirection({ ...idle, left: true, right: true }, Math.PI / 3).length(),
    0,
  )
})

test('diagonal movement is normalized', () => {
  const direction = calculateMovementDirection({ ...idle, forward: true, right: true }, 0)
  assert.ok(Math.abs(direction.length() - 1) < 1e-10)
  assert.ok(direction.x > 0 && direction.z < 0)
})

test('forward movement follows camera yaw', () => {
  const direction = calculateMovementDirection({ ...idle, forward: true }, Math.PI / 2)
  assert.ok(Math.abs(direction.x + 1) < 1e-10)
  assert.ok(Math.abs(direction.z) < 1e-10)
})

test('frame movement uses speed and elapsed time without mutating direction', () => {
  const direction = calculateMovementDirection({ ...idle, forward: true }, 0)
  const velocity = calculateMovementVelocity(direction, { speed: 4 })
  const movement = calculateFrameMovement(velocity, 0.25)
  assert.equal(movement.z, -1)
  assert.equal(direction.length(), 1)
  assert.equal(velocity.length(), 4)
})

test('room filtering includes matching artworks only', () => {
  const sample = mockArtworks[0]
  assert.ok(sample)
  const other = { ...sample, id: 'other', placement: { ...sample.placement, roomId: 'other' } }
  assert.deepEqual(getArtworksForRoom([sample, other], sample.placement.roomId), [sample])
  assert.deepEqual(getArtworksForRoom([sample, other], 'missing'), [])
})

test('all four movement keys remain camera-relative as yaw changes', () => {
  for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const forward = calculateMovementDirection({ ...idle, forward: true }, yaw)
    const backward = calculateMovementDirection({ ...idle, backward: true }, yaw)
    const left = calculateMovementDirection({ ...idle, left: true }, yaw)
    const right = calculateMovementDirection({ ...idle, right: true }, yaw)
    assert.ok(Math.abs(forward.x + Math.sin(yaw)) < 1e-10)
    assert.ok(Math.abs(forward.z + Math.cos(yaw)) < 1e-10)
    assert.ok(Math.abs(right.x - Math.cos(yaw)) < 1e-10)
    assert.ok(Math.abs(right.z + Math.sin(yaw)) < 1e-10)
    assert.ok(forward.clone().add(backward).length() < 1e-10)
    assert.ok(left.clone().add(right).length() < 1e-10)
    assert.ok(Math.abs(forward.dot(right)) < 1e-10)
    assert.equal(forward.y, 0)
    assert.equal(right.y, 0)
  }
})

test('frame displacement is independent of frame subdivision', () => {
  const direction = calculateMovementDirection({ ...idle, forward: true, right: true }, 0.4)
  const velocity = calculateMovementVelocity(direction, { speed: 3.5 })
  const whole = calculateFrameMovement(velocity, 0.5)
  const split = calculateFrameMovement(velocity, 0.25).add(calculateFrameMovement(velocity, 0.25))
  assert.ok(whole.distanceTo(split) < 1e-10)
  assert.equal(calculateFrameMovement(velocity, 0).length(), 0)
  assert.ok(Math.abs(velocity.length() - 3.5) < 1e-10)
})

test('room filtering preserves input order and does not mutate the source', () => {
  const records = [...mockArtworks]
  assert.equal(getArtworksForRoom(records, 'main-gallery').length, 4)
  assert.deepEqual(getArtworksForRoom(records, 'main-gallery'), mockArtworks.slice(0, 4))
  assert.deepEqual(records, mockArtworks)
  assert.deepEqual(getArtworksForRoom([], 'main-gallery'), [])
})

test('every sample artwork has a unique, bundled WebP image', () => {
  const paths = mockArtworks.map((artwork) => artwork.imageUrl)
  assert.equal(new Set(paths).size, 24)
  for (const artwork of mockArtworks) {
    assert.match(artwork.imageUrl, /^\/assets\/artworks\/met-\d+\.webp$/)
    assert.ok(artwork.title && artwork.artistName && artwork.dateDisplay)
    const image = readFileSync(new URL('../public' + artwork.imageUrl, import.meta.url))
    assert.equal(image.toString('ascii', 0, 4), 'RIFF')
    assert.equal(image.toString('ascii', 8, 12), 'WEBP')
  }
})
