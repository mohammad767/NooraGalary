import { oakSet, OakContext } from '../mini/finishes'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { getArtworksForRoom } from '../features/artworks/utils/artworkPlacement'
import type { GalleryCatalog } from '../services/catalog/types'
import type { RenderStrategy } from '../features/benchmark/renderStrategy'
import type { GalleryDefinition, GalleryLocation } from '../features/gallery/gallery.types'
import {
  buildGalleryParts,
  buildPassageParts,
  buildRoomParts,
  getMountedRoomIds,
  locateGalleryPosition,
  locationKey,
} from '../features/gallery/galleryLayout'
import GalleryArtworks from './objects/artworks/GalleryArtworks'
import FirstPersonController from '../controllers/first-person/FirstPersonController'
import GalleryPhysics from './physics/GalleryPhysics'
import GalleryRoom from './objects/GalleryRoom'
import MiniRoom from '../mini/MiniRoom'
import { colliders } from '../mini/layout'
import GalleryRoomColliders from './objects/GalleryRoomColliders'
import GalleryPassage from './objects/GalleryPassage'
import { createGallerySpawn } from './gallerySpawn'
import type { TouchInput } from '../controllers/touch/touchInput'

interface GallerySceneProps {
  bench?: import('../mini/seat').SeatBridge
  catalog: GalleryCatalog
  strategy: RenderStrategy
  controllerEnabled: boolean
  touchInput?: TouchInput
  onTouchResume?: () => void
  onArtworkSelect: (artworkId: string) => void
  onPointerLockChange: (isLocked: boolean) => void
  onPointerLockError: (message: string) => void
  onArtworkSettled: (id: string, result: 'loaded' | 'failed') => void
  onArtworkReleased: (id: string) => void
  onLocationChange: (location: GalleryLocation) => void
  onResumeRequestReady: (request: (() => Promise<void>) | null) => void
}

function LocationTracker({
  gallery,
  onChange,
}: {
  gallery: GalleryDefinition
  onChange: (location: GalleryLocation) => void
}) {
  const previous = useRef(locationKey({ kind: 'room', roomId: gallery.spawnRoomId }))
  // Camera pose is synchronized at -1. Report location changes before raycast (0).
  useFrame(({ camera }) => {
    const { x, y, z } = camera.position
    const next = locateGalleryPosition(gallery, [x, y, z])
    if (!next) return
    const key = locationKey(next)
    if (previous.current !== key) {
      previous.current = key
      onChange(next)
    }
  }, -0.5)
  return null
}

function GalleryScene({
  catalog,
  bench,
  strategy,
  controllerEnabled,
  touchInput,
  onTouchResume,
  onArtworkSelect,
  onPointerLockChange,
  onPointerLockError,
  onResumeRequestReady,
  onArtworkSettled,
  onArtworkReleased,
  onLocationChange,
}: GallerySceneProps) {
  const { gallery, artworks } = catalog
  const roomParts = useMemo(
    () =>
      gallery.rooms.map((room) => ({
        room,
        parts: buildRoomParts(gallery, room),
        artworks: getArtworksForRoom(artworks, room.id),
      })),
    [gallery, artworks],
  )
  const passages = useMemo(
    () =>
      gallery.passages.map((passage) => ({
        passage,
        parts: buildPassageParts(gallery, passage),
      })),
    [gallery],
  )
  const colliderParts = useMemo(() => buildGalleryParts(gallery), [gallery])
  const { playerSpawnPosition } = useMemo(() => createGallerySpawn(gallery), [gallery])
  const [location, setLocation] = useState<GalleryLocation>({
    kind: 'room',
    roomId: gallery.spawnRoomId,
  })
  const handleLocation = useCallback(
    (next: GalleryLocation) => {
      setLocation(next)
      onLocationChange(next)
    },
    [onLocationChange],
  )
  const mountedRooms = getMountedRoomIds(gallery, location)
  const oak = useMemo(() => (import.meta.env.DEV && bench ? oakSet() : null), [bench])
  useEffect(
    () => () => {
      if (oak) Object.values(oak).forEach((obj) => obj.dispose())
    },
    [oak],
  )

  return (
    <OakContext.Provider value={oak}>
      <color attach="background" args={['#151515']} />
      {import.meta.env.DEV && bench ? (
        <MiniRoom adaptive={!!touchInput && controllerEnabled} />
      ) : (
        <>
          <ambientLight intensity={0.9} />
          <directionalLight position={[0, 4, 3]} intensity={1.35} />

          {/* All lightweight fixed geometry and collisions remain present, irrespective of textures. */}
          {roomParts.map(({ room, parts }) => (
            <GalleryRoom
              key={room.id}
              room={room}
              parts={parts}
              strategy={strategy}
              lighting={mountedRooms.includes(room.id)}
            />
          ))}
          {passages.map(({ passage, parts }) => (
            <GalleryPassage
              key={passage.id}
              layout={gallery}
              passage={passage}
              parts={parts}
              strategy={strategy}
              lighting={
                mountedRooms.includes(passage.fromRoomId) && mountedRooms.includes(passage.toRoomId)
              }
            />
          ))}
        </>
      )}
      {roomParts
        .filter(({ room }) => mountedRooms.includes(room.id))
        .map(({ room, artworks }) => (
          <GalleryArtworks
            key={room.id}
            roomId={room.id}
            strategy={strategy}
            origin={room.center}
            artworks={artworks}
            enabled={controllerEnabled && location.kind === 'room' && location.roomId === room.id}
            touchInput={touchInput}
            onSelect={onArtworkSelect}
            onArtworkSettled={onArtworkSettled}
            onArtworkReleased={onArtworkReleased}
          />
        ))}

      <GalleryPhysics>
        <GalleryRoomColliders parts={import.meta.env.DEV && bench ? colliders : colliderParts} />
        <FirstPersonController
          enabled={controllerEnabled}
          bench={bench}
          touchInput={touchInput}
          onTouchResume={onTouchResume}
          spawnPosition={playerSpawnPosition}
          onPointerLockChange={onPointerLockChange}
          onPointerLockError={onPointerLockError}
          onResumeRequestReady={onResumeRequestReady}
        />
        <LocationTracker gallery={gallery} onChange={handleLocation} />
      </GalleryPhysics>
    </OakContext.Provider>
  )
}

export default GalleryScene
