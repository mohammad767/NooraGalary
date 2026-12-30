import { definition, validateSlots, capacity, fitMount, bySlot } from '../src/mini/definition.ts'
import { composeMini, demoAssignments, demoWorks, miniCatalog } from '../src/mini/catalog.ts'
import { directVisit, sampleId, titles, miniFov, type MiniId } from '../src/mini/samples.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { galleryFor, slots, colliders, bench } from '../src/mini/layout.ts'
import { canSit, createSeat, safeReturn, seatBridge } from '../src/mini/seat.ts'
import { calculateLookAngles } from '../src/controllers/utils/cameraLook.ts'
import { MAX_LOOK_ANGLE } from '../src/controllers/first-person/constants.ts'
const gallery = galleryFor('mini-modern')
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
test('only explicit Mini IDs activate a sample and study controls stay local', () => {
  for (const query of [
    '',
    '?visit=1',
    '?sample=',
    '?sample=unknown',
    '?sample=constructor',
    '?sample=__proto__',
    '?sample=Mini-Modern',
  ])
    assert.equal(sampleId(query), undefined)
  assert.equal(miniFov('?visit=1&fov=60'), 74)
  assert.equal(miniFov('?study=entry&fov=60'), 60)
  assert.equal(miniFov('?study=entry&fov=90'), 74)
})
test('direct entry accepts the main gallery and known samples only', () => {
  assert.ok(directVisit('?visit=1'))
  for (const id of Object.keys(titles)) {
    assert.ok(directVisit('?sample=' + id + '&visit=1'))
    assert.equal(directVisit('?sample=' + id), false)
  }
  for (const query of ['', '?sample=&visit=1', '?sample=unknown&visit=1', '?visit=0'])
    assert.equal(directVisit(query), false)
})
for (const id of Object.keys(titles) as MiniId[]) {
  test(id + ' keeps the same ordered collection, layout and isolated visit state', () => {
    assert.equal(sampleId('?visit=1&sample=' + id), id)
    const first = miniCatalog(id)
    assert.deepEqual(
      [first.mini, first.gallery.id, first.gallery.rooms[0].id, first.gallery.spawnRoomId],
      [id, id, definition.room.id, definition.room.id],
    )
    assert.equal(first.gallery.rooms.length, 1)
    assert.equal(first.gallery.passages.length, 0)
    assert.deepEqual(
      first.artworks.map((a) => a.id),
      ['solstice', 'amber', 'mist', 'tide', 'olive'],
    )
    for (const a of first.artworks) {
      const slot = bySlot[a.placement.slotId!]
      assert.equal(a.placement.roomId, definition.room.id)
      assert.deepEqual(a.placement.position, slot.position)
      assert.deepEqual(a.placement.mount, [slot.width, slot.height])
      assert.ok(a.imageUrl.endsWith('/' + a.id + '.webp'))
      assert.ok(colliders.find((p) => p.id === 'frame-' + slot.id))
    }
    const a = createSeat(),
      b = createSeat()
    assert.ok(a.sit(start))
    a.tick(0.5, true, false)
    assert.equal(a.phase, 'seated')
    assert.equal(b.phase, 'standing')
    first.artworks[0].placement.position[1] = 0
    assert.equal(miniCatalog(id).artworks[0].placement.position[1], 1.75)
    a.reset()
    assert.equal(a.origin, null)
  })
  test(id + ' reorders, replaces and removes a slot without affecting another composition', () => {
    const base = miniCatalog(id)
    const layout = structuredClone(definition)
    layout.slots.reverse()
    const binding = demoAssignments.toReversed()
    const works = demoWorks.toReversed()
    const expected = structuredClone({ layout, binding, works })
    assert.deepEqual(composeMini(layout, id, works, binding), base)
    const substitute = { ...demoWorks[1], id: 'portrait', title: 'Portrait' }
    const changed = composeMini(
      layout,
      id,
      [...works, substitute],
      binding.map((b) => (b.slotId === 'front-center' ? { ...b, artworkId: substitute.id } : b)),
    )
    const empty = composeMini(
      layout,
      id,
      works,
      binding.filter((b) => b.slotId !== 'front-center'),
    )
    assert.deepEqual(changed.artworks.slice(1), base.artworks.slice(1))
    assert.deepEqual(empty.artworks, base.artworks.slice(1))
    assert.deepEqual(changed.artworks[0].placement, base.artworks[0].placement)
    assert.equal(changed.artworks[0].id, 'portrait')
    changed.artworks[1].placement.position[0] = 200
    assert.deepEqual(empty.artworks, miniCatalog(id).artworks.slice(1))
    assert.deepEqual({ layout, binding, works }, expected)
  })
}
test('slot constraints, assignment errors and unstretched dimensions', () => {
  assert.equal(capacity, 5)
  const make = (a: typeof demoAssignments) => composeMini(definition, 'mini-luxury', demoWorks, a)
  assert.throws(() => make([...demoAssignments, demoAssignments[0]]), /capacity/)
  assert.throws(() => make([demoAssignments[0], demoAssignments[0]]), /Duplicate/)
  assert.throws(
    () => make([{ slotId: 'left-near', artworkId: 'solstice' }, demoAssignments[0]]),
    /Duplicate/,
  )
  assert.throws(() => make([{ slotId: 'front-center', artworkId: 'missing' }]), /Unknown/)
  assert.throws(() => make([{ slotId: 'missing', artworkId: 'amber' }]), /Unknown/)
  for (const [prop, value, pattern] of [
    ['width', 0, /dimensions/],
    ['height', NaN, /dimensions/],
    ['id', 'bad', /Unknown/],
    ['position', [-2.98, 1.72, 4], /outside/],
    ['position', [-2.98, 1.72, -2.3], /Overlapping/],
  ] as const) {
    const copy = structuredClone(definition)
    Object.assign(
      copy.slots.find((s) => s.id === 'left-near')!,
      { [prop]: value },
    )
    assert.throws(() => validateSlots(copy), pattern)
  }
  for (const ratio of [0.55, 1, 2.1]) {
    const { imageWidth: w, imageHeight: h } = fitMount(2.01, 1.34, ratio)
    assert.ok(w <= 2.01 && h <= 1.34 && Math.abs(w / h - ratio) < 1e-8)
  }
})
