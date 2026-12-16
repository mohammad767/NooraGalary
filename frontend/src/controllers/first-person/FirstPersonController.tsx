import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  CapsuleCollider,
  RigidBody,
  useAfterPhysicsStep,
  useBeforePhysicsStep,
  useRapier,
  type RapierCollider,
  type RapierRigidBody,
} from '@react-three/rapier'

import usePointerLock from './hooks/usePointerLock'
import useFirstPersonInput from './hooks/useFirstPersonInput'

import {
  CHARACTER_CONTROLLER_OFFSET,
  MAX_LOOK_ANGLE,
  MOUSE_SENSITIVITY,
  PLAYER_EYE_HEIGHT,
  PLAYER_GRAVITY,
  PLAYER_HALF_HEIGHT,
  PLAYER_MOVE_SPEED,
  PLAYER_RADIUS,
  PLAYER_SPAWN_POSITION,
} from './constants'

import {
  calculateFrameMovement,
  calculateMovementDirection,
  calculateMovementVelocity,
} from '../utils/movement'

import type { FirstPersonControllerProps } from './types'

function FirstPersonController({
  enabled = true,
  onPointerLockChange,
  onPointerLockError,
  onResumeRequestReady,
}: FirstPersonControllerProps) {
  const { camera, gl } = useThree()
  const { world } = useRapier()

  const bodyRef = useRef<RapierRigidBody | null>(null)
  const colliderRef = useRef<RapierCollider | null>(null)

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
    onPointerLockError?.(error)
  }, [error, onPointerLockError])

  // Create and dispose the Rapier character controller.
  useEffect(() => {
    const characterController = world.createCharacterController(CHARACTER_CONTROLLER_OFFSET)

    characterController.setSlideEnabled(true)

    characterControllerRef.current = characterController

    return () => {
      world.removeCharacterController(characterController)
      characterControllerRef.current = null
    }
  }, [world])

  // Handle Pointer Lock.
  useEffect(() => {
    const canvas = gl.domElement

    if (!enabled) {
      exitLock()
      return
    }

    const handleCanvasClick = () => {
      void requestLock()
    }

    canvas.addEventListener('click', handleCanvasClick)

    return () => {
      canvas.removeEventListener('click', handleCanvasClick)
    }
  }, [enabled, gl.domElement, requestLock, exitLock])

  // Handle mouse movement. The known Mouse Look issue remains deferred.
  useEffect(() => {
    const handleMouseMove = (event: MouseEvent) => {
      const isPointerLocked = document.pointerLockElement === gl.domElement

      if (!enabled || !isPointerLocked) {
        return
      }

      yaw.current -= event.movementX * MOUSE_SENSITIVITY
      pitch.current -= event.movementY * MOUSE_SENSITIVITY

      pitch.current = Math.max(-MAX_LOOK_ANGLE, Math.min(MAX_LOOK_ANGLE, pitch.current))
    }

    const handlePointerLockChange = () => {}

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('pointerlockchange', handlePointerLockChange)

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('pointerlockchange', handlePointerLockChange)
    }
  }, [enabled, gl.domElement])

  // Calculate movement before each physics step.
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

  // Synchronize camera position after each physics step.
  useAfterPhysicsStep(() => {
    const body = bodyRef.current

    if (!body) return

    const position = body.translation()

    camera.position.set(position.x, position.y + PLAYER_EYE_HEIGHT, position.z)
  })

  useFrame(() => {
    camera.rotation.set(pitch.current, yaw.current, 0, 'YXZ')
  })

  return (
    <RigidBody
      ref={bodyRef}
      type="kinematicPosition"
      colliders={false}
      position={PLAYER_SPAWN_POSITION}
    >
      <CapsuleCollider ref={colliderRef} args={[PLAYER_HALF_HEIGHT, PLAYER_RADIUS]} />
    </RigidBody>
  )
}

export default FirstPersonController
