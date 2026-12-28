import { useCallback, useEffect, useRef } from 'react'
import { useBench } from '../../mini/useBench'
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

const useSeatControl = import.meta.env.DEV ? useBench : () => undefined

function FirstPersonController({
  enabled = true,
  bench,
  touchInput,
  onTouchResume,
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

  const { isLocked, error, requestLock, exitLock } = usePointerLock(
    touchInput ? null : gl.domElement,
  )

  const inputRef = useFirstPersonInput(!touchInput && isLocked)
  const control = useSeatControl(
    bench,
    enabled && !!(touchInput || isLocked),
    touchInput,
    bodyRef,
    colliderRef,
  )
  const resume = useCallback(async () => {
    if (touchInput) onTouchResume?.()
    else await requestLock()
  }, [touchInput, onTouchResume, requestLock])

  useEffect(() => {
    onResumeRequestReady?.(resume)

    return () => {
      onResumeRequestReady?.(null)
    }
  }, [onResumeRequestReady, resume])

  useEffect(() => {
    if (!touchInput) onPointerLockChange?.(isLocked)
  }, [touchInput, isLocked, onPointerLockChange])

  useEffect(() => {
    if (!touchInput && error) onPointerLockError?.(error)
  }, [touchInput, error, onPointerLockError])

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
    if (!enabled) {
      if (touchInput) touchInput.reset()
      else exitLock()
    }
  }, [enabled, touchInput, exitLock])

  useEffect(() => {
    if (touchInput) return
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
  }, [enabled, gl.domElement, touchInput])

  useBeforePhysicsStep(() => {
    const body = bodyRef.current
    const collider = colliderRef.current
    const characterController = characterControllerRef.current

    if (!body || !collider || !characterController) return

    if (import.meta.env.DEV && control && !control.seat.movingAllowed) {
      verticalVelocity.current = 0
      return
    }
    const delta = world.timestep

    if (characterController.computedGrounded() && verticalVelocity.current < 0) {
      verticalVelocity.current = 0
    } else {
      verticalVelocity.current -= PLAYER_GRAVITY * delta
    }

    const direction = calculateMovementDirection(
      enabled && (touchInput || isLocked)
        ? (touchInput?.movement() ?? inputRef.current)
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
  useFrame((_, dt) => {
    const eyeAnchor = eyeAnchorRef.current
    if (!eyeAnchor) return

    if (enabled && touchInput) {
      const { x, y } = touchInput.consumeLook()
      // Touch drags need more rotation per CSS pixel than relative mouse input.
      const next = calculateLookAngles(yaw.current, pitch.current, x * 3, y * 3)
      yaw.current = next.yaw
      pitch.current = next.pitch
    }
    syncFirstPersonCamera(camera, eyeAnchor, yaw.current, pitch.current)
    if (import.meta.env.DEV && control) {
      const { seat, update } = control
      const wasWalking = seat.movingAllowed
      update(dt, yaw.current, pitch.current)
      if (!wasWalking || !seat.movingAllowed) {
        const input = inputRef.current
        input.forward = input.backward = input.left = input.right = false
      }
    }
  }, -1)

  return (
    <RigidBody ref={bodyRef} type="kinematicPosition" colliders={false} position={spawnPosition}>
      <CapsuleCollider ref={colliderRef} args={[PLAYER_HALF_HEIGHT, PLAYER_RADIUS]} />
      <group ref={eyeAnchorRef} position={[0, PLAYER_EYE_HEIGHT, 0]} />
    </RigidBody>
  )
}

export default FirstPersonController
