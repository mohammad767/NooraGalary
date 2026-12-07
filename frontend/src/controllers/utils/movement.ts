import { Vector3 } from 'three'

import type { MovementInput } from '../first-person/hooks/useFirstPersonInput'

export interface MovementConfig {
  speed: number
}

const WORLD_UP = new Vector3(0, 1, 0)

export function calculateMovementDirection(input: MovementInput, yaw: number): Vector3 {
  const direction = new Vector3()

  const forward = new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw))

  const right = new Vector3().crossVectors(forward, WORLD_UP).normalize()

  if (input.forward) direction.add(forward)
  if (input.backward) direction.sub(forward)
  if (input.right) direction.add(right)
  if (input.left) direction.sub(right)

  if (direction.lengthSq() > 0) {
    direction.normalize()
  }

  return direction
}

export function calculateMovementVelocity(direction: Vector3, config: MovementConfig): Vector3 {
  return direction.clone().multiplyScalar(config.speed)
}

export function calculateFrameMovement(velocity: Vector3, delta: number): Vector3 {
  return velocity.clone().multiplyScalar(delta)
}
