import test from 'node:test'
import assert from 'node:assert/strict'
import { adjacent, assign, slot, type Room, type Work, type Doc } from '../src/studio/design.ts'
import { date, digits, monthCount, visitPath, planMatches } from '../src/studio/types.ts'
test('fixed inquiry terms survive wizard and initial agreement edits', () => {
  const plan = { id: 1, template: 1, price: 200, capacity: 4, days: 14, active: true }
  const inquiry = { plan: 1, price: 200, artwork_count: 4, duration_days: 14 }
  assert.ok(planMatches(plan, inquiry))
  for (const change of [{ id: 2 }, { days: 30 }, { price: 250 }, { capacity: 5 }]) {
    assert.equal(planMatches({ ...plan, ...change }, inquiry), false)
  }
  assert.ok(planMatches(plan, { ...inquiry, plan: null, price: null, artwork_count: 3 }))
  assert.equal(planMatches(plan, { ...inquiry, plan: null, price: null, artwork_count: 5 }), false)
  assert.ok(planMatches(plan))
})

test('Main visits use the original entry and exhibitions keep the dedicated path', () => {
  assert.equal(visitPath('noora-gallery'), '/?visit=1')
  assert.equal(visitPath('private-event'), '/?exhibition=private-event&visit=1')
})
test('Monthly dashboard totals follow Persian New Year across Gregorian months', () => {
  assert.equal(
    monthCount({
      today: '2026-04-04',
      visits: [
        { day: '2026-03-19', total: 11 },
        { day: '2026-03-23', total: 3 },
        { day: '2026-04-01', total: 1 },
      ],
    }),
    4,
  )
  assert.equal(monthCount({ today: '2026-04-04', visits: [] }), null)
})

test('Moving, swapping and unassigning keep unrelated studio placements stable', () => {
  const rows = [
    { id: 'one', slot: 'a' },
    { id: 'two', slot: 'b' },
    { id: 'three', slot: '' },
  ] as Work[]
  const swapped = assign(rows, 'one', 'b')
  assert.deepEqual(
    swapped.map((x) => x.slot),
    ['b', 'a', ''],
  )
  assert.deepEqual(
    assign(swapped, 'two', '').map((x) => x.slot),
    ['b', '', ''],
  )
  assert.deepEqual(
    assign(rows, 'three', 'a').map((x) => x.slot),
    ['', 'b', 'a'],
  )
  assert.equal(assign(rows, 'invalid', 'a'), rows)
  assert.equal(rows[0].slot, 'a')
})
test('Copied rooms have unique slots, an independent identity and connected endpoints', () => {
  const first = { id: 'a', number: '1', length: 10, z: 0 } as Room
  const mount = slot('a', 'front', 0)
  const copy = adjacent(
    { rooms: [first], slots: [mount], passages: [] } as unknown as Doc,
    first,
    true,
  )
  assert.notEqual(copy.slots[1].id, mount.id)
  assert.equal(copy.slots[1].room, copy.rooms[1].id)
  assert.equal(copy.passages[0].b, copy.rooms[1].id)
  assert.equal(copy.rooms[1].z, -13)
})
test('Persian and Arabic numbers and Iranian calendar', () => {
  assert.equal(digits('۱۲٣٠۴۵۶٧٨۹'), '1230456789')
  assert.match(date('2026-12-29'), /۱۴۰۵/)
})
