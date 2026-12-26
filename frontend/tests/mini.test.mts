import test from 'node:test'
import assert from 'node:assert/strict'
import { gallery, slots, colliders, bench } from '../src/mini/layout.ts'
import { canSit, createSeat, safeReturn, seatBridge } from '../src/mini/seat.ts'
import { calculateLookAngles } from '../src/controllers/utils/cameraLook.ts'
import { MAX_LOOK_ANGLE } from '../src/controllers/first-person/constants.ts'
const start = { x: 0, y: 0.91, z: 0.65 }

test('one Mini room, five distinct slots, four side works and a central bench', () => {
  assert.equal(gallery.rooms.length, 1)
  assert.equal(new Set(slots.map((s) => s.position.join())).size, 5)
  assert.equal(slots[0].width / slots[0].height, 2)
  assert.deepEqual(
    slots.slice(1).map((s) => Math.sign(s.position[0])),
    [-1, -1, 1, 1],
  )
  for (const i of [1, 3])
    assert.ok(slots[i].position[2] - slots[i + 1].position[2] > slots[i].width)
  assert.deepEqual(colliders.find((p) => p.id === 'bench')?.size, [
    bench.width,
    bench.height,
    bench.depth,
  ])
})
test('seat requires clear line of sight from either long side facing in', () => {
  assert.ok(canSit(start, 0, 0, true))
  assert.ok(canSit({ ...start, z: -1 }, Math.PI, 0, true))
  assert.equal(canSit(start, 0, 0, false), false)
  assert.equal(canSit(start, Math.PI, 0, true), false)
  assert.equal(canSit({ ...start, z: 2 }, 0, 0, true), false)
  assert.equal(canSit({ ...start, x: 1.6 }, 0, 0, true), false)
  assert.equal(canSit(start, 0, 1.3, true), false)
})
test('looking past the end of the bench does not offer a seat', () => {
  for (const side of [1, -1]) {
    const nearEnd = { ...start, x: bench.width / 2 - 0.05, z: side * 1.35 }
    const facing = side === 1 ? 0 : Math.PI
    assert.equal(canSit(nearEnd, facing - side * 0.5, 0, true), false)
    assert.ok(canSit(nearEnd, facing + side * 0.5, 0, true))
  }
})
test('sit and rise freeze walking, reject repeats and suspend on pause', () => {
  const s = createSeat()
  assert.ok(s.sit(start))
  assert.ok(!s.sit(start))
  assert.ok(!s.movingAllowed)
  s.tick(0.2, true, false)
  assert.equal(s.blend, 0.5)
  s.tick(2, false, false)
  assert.equal(s.blend, 0.5)
  assert.equal(
    s.rise(() => true),
    undefined,
  )
  s.tick(0.2, true, false)
  assert.equal(s.phase, 'seated')
  assert.equal(
    s.rise(() => false),
    undefined,
  )
  assert.equal(s.phase, 'seated')
  assert.deepEqual(
    s.rise(() => true),
    start,
  )
  assert.ok(!s.movingAllowed)
  s.tick(0.41, true, false)
  assert.ok(s.movingAllowed)
  assert.equal(s.origin, null)
})
test('nearest collision-free side, reduced motion and exit cleanup', () => {
  assert.equal(
    safeReturn(start, () => false),
    undefined,
  )
  assert.ok(safeReturn(start, (p) => p.z < 0)!.z < 0)
  const s = createSeat()
  const ui = seatBridge(() => {})
  const off = ui.subscribe(() => s.sit(start))
  ui.request()
  s.tick(0.001, true, true)
  assert.equal(s.blend, 1)
  s.rise(() => true)
  s.reset()
  off()
  ui.request()
  assert.equal(s.origin, null)
  assert.equal(s.blend, 0)
  assert.ok(s.movingAllowed)
})
test('look remains unbounded in both horizontal directions with natural pitch limits', () => {
  for (const sign of [1, -1]) {
    const { yaw, pitch } = calculateLookAngles(0, 0, -sign * 8000, -sign * 8000)
    assert.ok(yaw * sign > 4 * Math.PI)
    assert.equal(pitch, sign * MAX_LOOK_ANGLE)
  }
})
