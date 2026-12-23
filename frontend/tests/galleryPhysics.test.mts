import assert from 'node:assert/strict'
import test from 'node:test'
import { createRequire } from 'node:module'

// Resolve the exact engine bundled by the renderer, not three-stdlib's older Rapier.
const resolveFromRenderer = createRequire(
  createRequire(import.meta.url).resolve('@react-three/rapier'),
)
const RAPIER = resolveFromRenderer(
  '@dimforge/rapier3d-compat',
) as typeof import('@dimforge/rapier3d-compat')
import { gallery } from '../src/features/gallery/galleryData.ts'
import { buildGalleryParts, getGallerySpawn } from '../src/features/gallery/galleryLayout.ts'
import {
  CHARACTER_CONTROLLER_OFFSET,
  MAX_STAIR_STEP_HEIGHT,
  MIN_STAIR_TREAD_WIDTH,
  STAIR_SNAP_DISTANCE,
  PLAYER_GRAVITY,
  PLAYER_HALF_HEIGHT,
  PLAYER_RADIUS,
  PLAYER_MOVE_SPEED,
} from '../src/controllers/first-person/constants.ts'

test('Rapier capsule walks all six rooms, both stairways in both directions, and cannot escape', async () => {
  await RAPIER.init()
  const world = new RAPIER.World({ x: 0, y: -PLAYER_GRAVITY, z: 0 })
  const controller = world.createCharacterController(CHARACTER_CONTROLLER_OFFSET)
  controller.setSlideEnabled(true)
  controller.enableAutostep(MAX_STAIR_STEP_HEIGHT, MIN_STAIR_TREAD_WIDTH, false)
  controller.enableSnapToGround(STAIR_SNAP_DISTANCE)
  const bodyHeight = PLAYER_HALF_HEIGHT + PLAYER_RADIUS
  const [x, y, z] = getGallerySpawn(gallery, bodyHeight)
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z),
  )
  const collider = world.createCollider(
    RAPIER.ColliderDesc.capsule(PLAYER_HALF_HEIGHT, PLAYER_RADIUS),
    body,
  )
  for (const part of buildGalleryParts(gallery)) {
    const [sx, sy, sz] = part.size
    const [px, py, pz] = part.center
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(sx / 2, sy / 2, sz / 2).setTranslation(px, py, pz),
    )
  }
  let verticalVelocity = 0
  const dt = world.timestep
  function move(dx: number, dz: number) {
    if (controller.computedGrounded() && verticalVelocity < 0) verticalVelocity = 0
    else verticalVelocity -= PLAYER_GRAVITY * dt
    controller.computeColliderMovement(collider, { x: dx, y: verticalVelocity * dt, z: dz })
    const p = body.translation()
    const delta = controller.computedMovement()
    body.setNextKinematicTranslation({ x: p.x + delta.x, y: p.y + delta.y, z: p.z + delta.z })
    if (controller.computedGrounded()) verticalVelocity = 0
    world.step()
  }
  function walk(targetX: number, targetZ: number, floorY: number) {
    for (let i = 0; i < 1800; i++) {
      const p = body.translation()
      const dx = targetX - p.x,
        dz = targetZ - p.z
      const length = Math.hypot(dx, dz)
      if (length < 0.03) {
        for (let j = 0; j < 20; j++) move(0, 0)
        const settled = body.translation()
        assert.ok(
          Math.abs(settled.y - floorY - bodyHeight) < 0.06,
          `wrong floor at ${targetX},${targetZ}: ${settled.y}`,
        )
        return
      }
      const step = Math.min(PLAYER_MOVE_SPEED * dt, length)
      move((dx / length) * step, (dz / length) * step)
    }
    assert.fail(`stuck moving to ${targetX},${targetZ}: ${JSON.stringify(body.translation())}`)
  }
  try {
    world.step()
    walk(0, 19, 0)
    walk(0, 44, 2.4)
    walk(21, 44, 2.4)
    // An unopened exterior wall blocks the player.
    for (let i = 0; i < 240; i++) move(PLAYER_MOVE_SPEED * dt, 0)
    assert.ok(body.translation().x < 27.65 && body.translation().x > 27, 'upper salon end wall')
    walk(0, 44, 2.4)
    walk(0, 19, 0)
    walk(-21, 19, -2.4)
    walk(-21, 0, -2.4)
    for (let i = 0; i < 240; i++) move(0, -PLAYER_MOVE_SPEED * dt)
    assert.ok(body.translation().z > -7.65 && body.translation().z < -7, 'basement end wall')
    walk(-21, 19, -2.4)
    walk(0, 19, 0)
    walk(0, -5.5, 0)
  } finally {
    world.removeCharacterController(controller)
    world.free()
  }
})
