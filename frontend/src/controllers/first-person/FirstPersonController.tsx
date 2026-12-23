import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import type { Group } from 'three'
import {
  CapsuleCollider,
  RigidBody,
  useBeforePhysicsStep,
  useRapier,
  type RapierCollider,
  type RapierRigidBody,
} from '@react-three/rapier'

import usePointerLock from './hooks/usePointerLock'
import useFirstPersonInput from './hooks/useFirstPersonInput'

import {
  CHARACTER_CONTROLLER_OFFSET,
  MAX_STAIR_STEP_HEIGHT,
  MIN_STAIR_TREAD_WIDTH,
  STAIR_SNAP_DISTANCE,
  PLAYER_EYE_HEIGHT,
  PLAYER_GRAVITY,
  PLAYER_HALF_HEIGHT,
  PLAYER_MOVE_SPEED,
  PLAYER_RADIUS,
} from './constants'

import {
  calculateFrameMovement,
  calculateMovementDirection,
  calculateMovementVelocity,
} from '../utils/movement'

import { calculateLookAngles, syncFirstPersonCamera } from '../utils/cameraLook'
import type { FirstPersonControllerProps } from './types'

function FirstPersonController({
  enabled = true,
  spawnPosition,
  onPointerLockChange,
  onPointerLockError,
  onResumeRequestReady,
}: FirstPersonControllerProps) {
  const { camera, gl } = useThree()
  const { world } = useRapier()

  const bodyRef = useRef<RapierRigidBody | null>(null)
  const colliderRef = useRef<RapierCollider | null>(null)
  const eyeAnchorRef = useRef<Group>(null)

  const characterControllerRef = useRef<ReturnType<typeof world.createCharacterController> | null>(
    null,
  )

  const verticalVelocity = useRef(0)

  const yaw = useRef(camera.rotation.y)
  const pitch = useRef(camera.rotation.x)

  const { isLocked, error, requestLock, exitLock } = usePointerLock(gl.domElement)

  const inputRef = useFirstPersonInput(isLocked)

  useEffect(() => {
    onResumeRequestReady?.(requestLock)

    return () => {
      onResumeRequestReady?.(null)
    }
  }, [onResumeRequestReady, requestLock])

  useEffect(() => {
    onPointerLockChange?.(isLocked)
  }, [isLocked, onPointerLockChange])

  useEffect(() => {
    if (error) onPointerLockError?.(error)
  }, [error, onPointerLockError])

  useEffect(() => {
    const characterController = world.createCharacterController(CHARACTER_CONTROLLER_OFFSET)

    characterController.setSlideEnabled(true)
    // Walk actual stair colliders; snap down short risers instead of falling between steps.
    characterController.enableAutostep(MAX_STAIR_STEP_HEIGHT, MIN_STAIR_TREAD_WIDTH, false)
    characterController.enableSnapToGround(STAIR_SNAP_DISTANCE)
    characterControllerRef.current = characterController

    return () => {
      world.removeCharacterController(characterController)
      characterControllerRef.current = null
    }
  }, [world])

  useEffect(() => {
    if (!enabled) exitLock()
  }, [enabled, exitLock])

  useEffect(() => {
    const handleMouseMove = (event: MouseEvent) => {
      const isPointerLocked = document.pointerLockElement === gl.domElement

      if (!enabled || !isPointerLocked) {
        return
      }

      const next = calculateLookAngles(yaw.current, pitch.current, event.movementX, event.movementY)
      yaw.current = next.yaw
      pitch.current = next.pitch
    }

    document.addEventListener('mousemove', handleMouseMove)

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
    }
  }, [enabled, gl.domElement])

  useBeforePhysicsStep(() => {
    const body = bodyRef.current
    const collider = colliderRef.current
    const characterController = characterControllerRef.current

    if (!body || !collider || !characterController) return

    const delta = world.timestep

    if (characterController.computedGrounded() && verticalVelocity.current < 0) {
      verticalVelocity.current = 0
    } else {
      verticalVelocity.current -= PLAYER_GRAVITY * delta
    }

    const direction = calculateMovementDirection(
      enabled && isLocked
        ? inputRef.current
        : {
            forward: false,
            backward: false,
            left: false,
            right: false,
          },
      yaw.current,
    )

    const velocity = calculateMovementVelocity(direction, {
      speed: PLAYER_MOVE_SPEED,
    })

    const movement = calculateFrameMovement(velocity, delta)
    movement.y = verticalVelocity.current * delta

    characterController.computeColliderMovement(collider, movement)

    const correctedMovement = characterController.computedMovement()
    const currentPosition = body.translation()

    body.setNextKinematicTranslation({
      x: currentPosition.x + correctedMovement.x,
      y: currentPosition.y + correctedMovement.y,
      z: currentPosition.z + correctedMovement.z,
    })

    if (characterController.computedGrounded()) {
      verticalVelocity.current = 0
    }
  })

  // Run after Rapier interpolation (-2) and before artwork raycasting (0).
  useFrame(() => {
    const eyeAnchor = eyeAnchorRef.current
    if (!eyeAnchor) return

    syncFirstPersonCamera(camera, eyeAnchor, yaw.current, pitch.current)
  }, -1)

  return (
    <RigidBody ref={bodyRef} type="kinematicPosition" colliders={false} position={spawnPosition}>
      <CapsuleCollider ref={colliderRef} args={[PLAYER_HALF_HEIGHT, PLAYER_RADIUS]} />
      <group ref={eyeAnchorRef} position={[0, PLAYER_EYE_HEIGHT, 0]} />
    </RigidBody>
  )
}

export default FirstPersonController
