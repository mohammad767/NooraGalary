import assert from 'node:assert/strict'
import test from 'node:test'
import { createTouchInput, prefersTouchControls } from '../src/controllers/touch/touchInput.ts'
import { calculateMovementDirection } from '../src/controllers/utils/movement.ts'
import { initialVisitState, visitReducer } from '../src/features/visit/visitState.ts'

test('coarse mobile pointer selects touch; a touchscreen laptop with a fine pointer stays desktop', () => {
  assert.equal(prefersTouchControls(true, false, 5), true)
  assert.equal(prefersTouchControls(false, false, 5), true)
  assert.equal(prefersTouchControls(false, true, 5), false)
  assert.equal(prefersTouchControls(false, true, 0), false)
})

test('independent held pointers combine movement and release without sticking', () => {
  const input = createTouchInput()
  input.press(1, 'forward')
  input.press(2, 'left')
  assert.deepEqual(input.movement(), { forward: true, backward: false, left: true, right: false })
  assert.ok(Math.abs(calculateMovementDirection(input.movement(), 0).length() - 1) < 1e-8)
  input.release(1)
  assert.equal(input.movement().forward, false)
  assert.equal(input.movement().left, true)
  // Two pointers on the same direction must not cancel one another.
  input.press(3, 'left')
  input.release(2)
  assert.equal(input.movement().left, true)
  input.reset()
  assert.equal(input.movement().left, false)
})

test('look deltas are finite, accumulated once, and discarded on reset', () => {
  const input = createTouchInput()
  input.addLook(2, 4)
  input.addLook(6, -7)
  input.addLook(Infinity, 3)
  assert.deepEqual(input.consumeLook(), { x: 8, y: -3 })
  assert.deepEqual(input.consumeLook(), { x: 0, y: 0 })
  input.addLook(30, 30)
  input.press(12, 'right')
  input.reset()
  assert.deepEqual(input.consumeLook(), { x: 0, y: 0 })
  assert.equal(input.movement().right, false)
})

test('inspect events are synchronous, not queued for a later room', () => {
  const input = createTouchInput()
  let calls = 0
  input.inspect()
  const unsubscribe = input.subscribeInspect(() => calls++)
  assert.equal(calls, 0)
  input.inspect()
  assert.equal(calls, 1)
  unsubscribe()
  input.inspect()
  assert.equal(calls, 1)
})

test('touch resume/pause and close details require a ready controller without Pointer Lock', () => {
  let state = visitReducer(initialVisitState, { type: 'start', totalArtworks: 0 })
  assert.equal(visitReducer(state, { type: 'touch-resume' }).mode, 'loading')
  state = visitReducer(state, { type: 'controller-ready', ready: true })
  state = visitReducer(state, { type: 'touch-resume' })
  assert.equal(state.mode, 'exploring')
  state = visitReducer(state, { type: 'inspect', id: 'painting' })
  assert.equal(visitReducer(state, { type: 'touch-pause' }).mode, 'inspecting')
  state = visitReducer(state, { type: 'close-details' })
  state = visitReducer(state, { type: 'touch-resume' })
  assert.equal(state.mode, 'exploring')
  state = visitReducer(state, { type: 'touch-pause' })
  assert.equal(state.mode, 'paused')
  assert.equal(state.attempt, 1)
  assert.equal(visitReducer(initialVisitState, { type: 'touch-resume' }).mode, 'landing')
})
