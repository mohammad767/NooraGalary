import { Canvas } from '@react-three/fiber'
import GalleryScene from './GalleryScene'

interface GalleryCanvasProps {
  controllerEnabled: boolean
  onArtworkSelect: (artworkId: string) => void
  onPointerLockChange: (isLocked: boolean) => void
  onPointerLockError: (error: string | null) => void
  onResumeRequestReady: (request: (() => Promise<void>) | null) => void
}

function GalleryCanvas({
  controllerEnabled,
  onArtworkSelect,
  onPointerLockChange,
  onPointerLockError,
  onResumeRequestReady,
}: GalleryCanvasProps) {
  return (
    <div className="gallery-canvas">
      <Canvas
        camera={{
          position: [0, 1.6, -5.5],
          rotation: [0, Math.PI, 0],
          fov: 50,
          near: 0.1,
          far: 100,
        }}
        dpr={[1, 1.5]}
        gl={{
          antialias: true,
          alpha: false,
        }}
      >
        <GalleryScene
          controllerEnabled={controllerEnabled}
          onArtworkSelect={onArtworkSelect}
          onPointerLockChange={onPointerLockChange}
          onPointerLockError={onPointerLockError}
          onResumeRequestReady={onResumeRequestReady}
        />
      </Canvas>
    </div>
  )
}

export default GalleryCanvas
