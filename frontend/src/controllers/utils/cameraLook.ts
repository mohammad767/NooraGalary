import type { Camera, Object3D } from 'three'
import { MAX_LOOK_ANGLE, MOUSE_SENSITIVITY } from '../first-person/constants.ts'

export function calculateLookAngles(
  yaw: number,
  pitch: number,
  movementX: number,
  movementY: number,
) {
  return {
    yaw: yaw - movementX * MOUSE_SENSITIVITY,
    pitch: Math.max(
      -MAX_LOOK_ANGLE,
      Math.min(MAX_LOOK_ANGLE, pitch - movementY * MOUSE_SENSITIVITY),
    ),
  }
}

export function syncFirstPersonCamera(
  camera: Camera,
  eyeAnchor: Object3D,
  yaw: number,
  pitch: number,
): void {
  // The anchor inherits Rapier's interpolated visual transform, not its discrete physics tick.
  eyeAnchor.getWorldPosition(camera.position)
  camera.rotation.set(pitch, yaw, 0, 'YXZ')
  // Raycaster reads matrixWorld before the renderer updates it.
  camera.updateMatrixWorld()
}
