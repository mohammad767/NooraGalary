import type { MovementInput } from '../first-person/hooks/useFirstPersonInput.ts'

export type MoveDirection = keyof MovementInput

type Inspect = (point?: { x: number; y: number }) => void
export interface TouchInput {
  press: (pointerId: number, direction: MoveDirection) => void
  release: (pointerId: number) => void
  movement: () => MovementInput
  addLook: (x: number, y: number) => void
  consumeLook: () => { x: number; y: number }
  inspect: Inspect
  subscribeInspect: (listener: Inspect) => () => void
  reset: () => void
}

/** A visit-scoped input bridge between DOM touch controls and the 3D renderer. */
export function createTouchInput(): TouchInput {
  const pressed = new Map<number, MoveDirection>()
  const listeners = new Set<Inspect>()
  let lookX = 0
  let lookY = 0
  return {
    press(pointerId, direction) {
      pressed.set(pointerId, direction)
    },
    release(pointerId) {
      pressed.delete(pointerId)
    },
    movement() {
      const input: MovementInput = { forward: false, backward: false, left: false, right: false }
      for (const direction of pressed.values()) input[direction] = true
      return input
    },
    addLook(x, y) {
      if (Number.isFinite(x) && Number.isFinite(y)) {
        lookX += x
        lookY += y
      }
    },
    consumeLook() {
      const delta = { x: lookX, y: lookY }
      lookX = 0
      lookY = 0
      return delta
    },
    inspect(point) {
      // Do not queue an inspection request while no room is targeted.
      for (const listener of [...listeners]) listener(point)
    },
    subscribeInspect(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    reset() {
      pressed.clear()
      lookX = 0
      lookY = 0
    },
  }
}

/** A touchscreen laptop with a fine primary pointer should retain desktop controls. */
export function prefersTouchControls(
  primaryCoarse: boolean,
  anyFine: boolean,
  touchPoints: number,
) {
  return primaryCoarse || (!anyFine && touchPoints > 0)
}
