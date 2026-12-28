import { useEffect, useRef, useState } from 'react'
import { useRapier, type RapierRigidBody, type RapierCollider } from '@react-three/rapier'
import { useThree } from '@react-three/fiber'
import { canSit, createSeat, type SeatBridge, type SeatUI } from './seat'
import { bench } from './layout'
import type { FirstPersonControllerProps } from '../controllers/first-person/types'
import type { RefObject } from 'react'

export function useBench(
  bridge: SeatBridge | undefined,
  active: boolean,
  touch: FirstPersonControllerProps['touchInput'],
  body: RefObject<RapierRigidBody | null>,
  collider: RefObject<RapierCollider | null>,
) {
  const [seat] = useState(createSeat)
  const { world, rapier } = useRapier()
  const { camera, gl } = useThree()
  const [measure] = useState(
    () => import.meta.env.DEV && new URLSearchParams(location.search).has('stats'),
  )
  const last = useRef<SeatUI>('standing')
  const blocked = useRef(false)
  const pendingSit = useRef(false)
  const [reduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)'))
  useEffect(() => {
    if (!bridge) return
    const request = () => {
      const player = body.current,
        shape = collider.current
      // The DOM overlay can open before the next 3D frame disables input.
      if (document.querySelector('[aria-modal="true"]')) return
      if (!active || !player || !shape || (!touch && document.pointerLockElement !== gl.domElement))
        return
      if (seat.phase === 'standing' && last.current === 'available') {
        // Recheck the sightline after this frame's mouse/touch input.
        pendingSit.current = true
        return
      } else if (seat.phase === 'seated') {
        const dest = seat.rise(
          (point) =>
            !world.intersectionWithShape(
              point,
              player.rotation(),
              shape.shape,
              undefined,
              undefined,
              shape,
            ),
        )
        blocked.current = !dest
        if (dest) {
          player.setTranslation(dest, true)
          player.setNextKinematicTranslation(dest)
        }
      } else return
      touch?.reset()
    }
    const unsubscribe = bridge.subscribe(request)
    const press = (e: KeyboardEvent) => {
      if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) request()
    }
    window.addEventListener('keydown', press)
    return () => {
      window.removeEventListener('keydown', press)
      pendingSit.current = false
      unsubscribe()
    }
  }, [active, bridge, seat, world, gl, touch, body, collider])
  useEffect(
    () => () => {
      seat.reset()
      last.current = 'standing'
      blocked.current = false
      bridge?.report('standing')
    },
    [bridge, seat],
  )
  return {
    seat,
    update(dt: number, yaw: number, pitch: number) {
      if (!bridge) return
      const requested = pendingSit.current
      pendingSit.current = false
      seat.tick(dt, active, reduced.matches)
      let status: SeatUI = seat.phase
      const origin = seat.origin
      if (origin) {
        const t = seat.blend
        camera.position.lerp({ x: origin.x * 0.55, y: bench.eye, z: 0 }, t)
        camera.updateMatrixWorld()
        if (blocked.current) status = 'blocked'
      } else if (active && canSit(camera.position, yaw, pitch, true)) {
        const p = camera.position
        const dz = (Math.sign(p.z) * bench.depth) / 2 - p.z
        const dir = { x: dz * Math.tan(yaw), y: bench.height - p.y, z: dz }
        const hit = world.castRay(
          new rapier.Ray(p, dir),
          0.999,
          true,
          undefined,
          undefined,
          collider.current ?? undefined,
        )
        if (!hit) {
          status = 'available'
          const player = body.current
          if (requested && player && canSit(player.translation(), yaw, pitch, true)) {
            seat.sit(player.translation())
            status = seat.phase
            touch?.reset()
          }
        }
      }
      if (import.meta.env.DEV && measure)
        gl.domElement.setAttribute(
          'data-pose',
          JSON.stringify({
            ...camera.position,
            yaw,
            pitch,
            status,
            calls: gl.info.render.calls,
            dt,
          }),
        )
      if (last.current !== status) {
        last.current = status
        bridge.report(status)
      }
    },
  }
}
