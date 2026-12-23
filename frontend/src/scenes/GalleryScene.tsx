import { mockArtworks } from '../features/artworks/data/mockArtworks'
import { getArtworksForRoom } from '../features/artworks/utils/artworkPlacement'
import GalleryArtworks from './objects/artworks/GalleryArtworks'
import FirstPersonController from '../controllers/first-person/FirstPersonController'
import GalleryPhysics from './physics/GalleryPhysics'
import GalleryRoom from './objects/GalleryRoom'
import GalleryRoomColliders from './objects/GalleryRoomColliders'

interface GallerySceneProps {
  controllerEnabled: boolean
  onArtworkSelect: (artworkId: string) => void
  onPointerLockChange: (isLocked: boolean) => void
  onPointerLockError: (message: string) => void
  onArtworkSettled: (id: string, result: 'loaded' | 'failed') => void
  onResumeRequestReady: (request: (() => Promise<void>) | null) => void
}

const mainGalleryArtworks = getArtworksForRoom(mockArtworks, 'main-gallery')

function GalleryScene({
  controllerEnabled,
  onArtworkSelect,
  onPointerLockChange,
  onPointerLockError,
  onArtworkSettled,
  onResumeRequestReady,
}: GallerySceneProps) {
  return (
    <>
      <color attach="background" args={['#151515']} />

      <ambientLight intensity={0.8} />

      <directionalLight position={[0, 4, 3]} intensity={1.5} />

      <pointLight position={[0, 3.8, 0]} color="#ffe2bd" intensity={8} distance={14} />

      <pointLight position={[-3, 3.8, -4]} color="#ffe2bd" intensity={6} distance={12} />

      <pointLight position={[3, 3.8, 4]} color="#ffe2bd" intensity={6} distance={12} />

      <GalleryArtworks
        artworks={mainGalleryArtworks}
        enabled={controllerEnabled}
        onSelect={onArtworkSelect}
        onArtworkSettled={onArtworkSettled}
      />

      <GalleryPhysics>
        <GalleryRoom />
        <GalleryRoomColliders />
        <FirstPersonController
          enabled={controllerEnabled}
          onPointerLockChange={onPointerLockChange}
          onPointerLockError={onPointerLockError}
          onResumeRequestReady={onResumeRequestReady}
        />
      </GalleryPhysics>
    </>
  )
}

export default GalleryScene
