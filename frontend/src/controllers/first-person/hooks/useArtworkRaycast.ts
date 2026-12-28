import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Raycaster, Vector2, type Group, type Object3D } from 'three'
import type { TouchInput } from '../../touch/touchInput'

const MAX_ARTWORK_INTERACTION_DISTANCE = 6

interface UseArtworkRaycastOptions {
  deferInspect?: boolean
  targetGroup: RefObject<Group | null>
  enabled: boolean
  touchInput?: TouchInput
  onSelect: (artworkId: string) => void
}

function findArtworkId(object: Object3D): string | null {
  let current: Object3D | null = object

  while (current) {
    const artworkId = current.userData.artworkId

    if (typeof artworkId === 'string') {
      return artworkId
    }

    current = current.parent
  }

  return null
}

function useArtworkRaycast({
  deferInspect,
  targetGroup,
  enabled,
  touchInput,
  onSelect,
}: UseArtworkRaycastOptions) {
  const { camera, gl } = useThree()
  const pending = useRef(false)
  const raycaster = useMemo(() => new Raycaster(), [])
  const screenCenter = useMemo(() => new Vector2(0, 0), [])
  const hoveredArtworkRef = useRef<string | null>(null)
  const [hoveredArtworkId, setHoveredArtworkId] = useState<string | null>(null)

  // Priority 0: the camera pose and world matrix were synchronized at priority -1.
  useFrame(() => {
    let nextArtworkId: string | null = null

    if (
      enabled &&
      (touchInput || document.pointerLockElement === gl.domElement) &&
      targetGroup.current
    ) {
      raycaster.setFromCamera(screenCenter, camera)

      const intersections = raycaster.intersectObjects(targetGroup.current.children, true)
      const nearestArtwork = intersections.find(
        (intersection) =>
          intersection.distance <= MAX_ARTWORK_INTERACTION_DISTANCE &&
          findArtworkId(intersection.object) !== null,
      )

      if (nearestArtwork) {
        nextArtworkId = findArtworkId(nearestArtwork.object)
      }
    }

    if (pending.current) {
      pending.current = false
      if (nextArtworkId) onSelect(nextArtworkId)
    }
    if (hoveredArtworkRef.current !== nextArtworkId) {
      hoveredArtworkRef.current = nextArtworkId
      setHoveredArtworkId(nextArtworkId)
    }
  }, 0)

  useEffect(() => {
    pending.current = false
    if (!enabled) return
    if (touchInput) {
      return touchInput.subscribeInspect(() => {
        if (deferInspect) pending.current = true
        else if (hoveredArtworkRef.current) onSelect(hoveredArtworkRef.current)
      })
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'KeyE' || event.repeat || document.pointerLockElement !== gl.domElement) {
        return
      }

      // In a Mini the last input may still be waiting for the seated camera update.
      if (deferInspect) {
        pending.current = true
        event.preventDefault()
        return
      }
      const artworkId = hoveredArtworkRef.current

      if (!artworkId) return

      event.preventDefault()
      onSelect(artworkId)
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [deferInspect, enabled, gl.domElement, onSelect, touchInput])

  return hoveredArtworkId
}

export default useArtworkRaycast
