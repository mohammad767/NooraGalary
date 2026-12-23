import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, PerspectiveCamera, Raycaster, Vector2, Vector3 } from 'three'
import { calculateLookAngles, syncFirstPersonCamera } from '../src/controllers/utils/cameraLook.ts'
import {
  calculateMovementDirection,
  calculateFrameMovement,
  calculateMovementVelocity,
} from '../src/controllers/utils/movement.ts'
import {
  MAX_LOOK_ANGLE,
  MOUSE_SENSITIVITY,
  PLAYER_EYE_HEIGHT,
} from '../src/controllers/first-person/constants.ts'

const epsilon = 1e-10
const idle = { forward: false, backward: false, left: false, right: false }

test('mouse deltas accumulate in yaw and clamp pitch to both limits', () => {
  const first = calculateLookAngles(0, 0, 100, -50)
  assert.equal(first.yaw, -100 * MOUSE_SENSITIVITY)
  assert.equal(first.pitch, 50 * MOUSE_SENSITIVITY)
  const up = calculateLookAngles(first.yaw, first.pitch, -50, -10000)
  assert.ok(Math.abs(up.yaw + 50 * MOUSE_SENSITIVITY) < epsilon)
  assert.equal(up.pitch, MAX_LOOK_ANGLE)
  const down = calculateLookAngles(up.yaw, up.pitch, 0, 10000)
  assert.equal(down.pitch, -MAX_LOOK_ANGLE)
})

test('camera pose synchronizes eye position and fresh ray before renderer updates matrices', () => {
  const body = new Group()
  const eye = new Group()
  body.add(eye)
  eye.position.set(0, PLAYER_EYE_HEIGHT, 0)
  const camera = new PerspectiveCamera()
  const raycaster = new Raycaster()
  syncFirstPersonCamera(camera, eye, 0, 0)
  body.position.set(1, 0.9, 2)
  syncFirstPersonCamera(camera, eye, Math.PI / 2, 0)
  // setFromCamera uses matrixWorld, so no renderer or implicit camera update is needed here.
  raycaster.setFromCamera(new Vector2(), camera)
  assert.ok(raycaster.ray.origin.distanceTo(new Vector3(1, 0.9 + PLAYER_EYE_HEIGHT, 2)) < epsilon)
  assert.ok(raycaster.ray.direction.distanceTo(new Vector3(-1, 0, 0)) < epsilon)
})

test('continuous mouse look and camera-relative movement stay in sync for WASD and diagonal input', () => {
  const body = new Group()
  const eye = new Group()
  body.add(eye)
  eye.position.y = PLAYER_EYE_HEIGHT
  const camera = new PerspectiveCamera()
  const raycaster = new Raycaster()
  let yaw = Math.PI
  let pitch = 0
  for (const input of [
    { ...idle, forward: true },
    { ...idle, left: true },
    { ...idle, backward: true },
    { ...idle, right: true },
    { ...idle, forward: true, right: true },
  ]) {
    const previousPosition = body.position.clone()
    const previousYaw = yaw
    ;({ yaw, pitch } = calculateLookAngles(yaw, pitch, 120, -20))
    assert.notEqual(yaw, previousYaw)
    const direction = calculateMovementDirection(input, yaw)
    const velocity = calculateMovementVelocity(direction, { speed: 3.5 })
    body.position.add(calculateFrameMovement(velocity, 1 / 60))
    syncFirstPersonCamera(camera, eye, yaw, pitch)
    raycaster.setFromCamera(new Vector2(), camera)
    const horizontalLook = raycaster.ray.direction.clone().setY(0).normalize()
    assert.ok(horizontalLook.distanceTo(new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw))) < epsilon)
    assert.ok(body.position.distanceTo(previousPosition) > 0)
    assert.ok(Math.abs(camera.position.y - PLAYER_EYE_HEIGHT) < epsilon)
    assert.ok(Math.abs(raycaster.ray.direction.y - Math.sin(pitch)) < epsilon)
  }
})
