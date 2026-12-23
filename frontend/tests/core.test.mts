import assert from 'node:assert/strict'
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
