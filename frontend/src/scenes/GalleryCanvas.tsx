import { Canvas, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import GalleryScene from './GalleryScene'
import { createGallerySpawn } from './gallerySpawn'
import type { GalleryCatalog } from '../services/catalog/types'
import type { GalleryLocation } from '../features/gallery/gallery.types'

interface GalleryCanvasProps {
  catalog: GalleryCatalog
  controllerEnabled: boolean
  onArtworkSelect: (artworkId: string) => void
  onPointerLockChange: (isLocked: boolean) => void
  onPointerLockError: (message: string) => void
  onResumeRequestReady: (request: (() => Promise<void>) | null) => void
  onArtworkSettled: (id: string, result: 'loaded' | 'failed') => void
  onArtworkReleased: (id: string) => void
  onLocationChange: (location: GalleryLocation) => void
  onError: (message: string) => void
}

function SceneHealth({ onError }: { onError: GalleryCanvasProps['onError'] }) {
  const canvas = useThree((state) => state.gl.domElement)
  useEffect(() => {
    const handleLost = (event: Event) => {
      event.preventDefault()
      onError('The graphics context was lost. Retry the 3D visit or browse the collection.')
    }
    canvas.addEventListener('webglcontextlost', handleLost)
    return () => canvas.removeEventListener('webglcontextlost', handleLost)
  }, [canvas, onError])
  return null
}

function GalleryCanvas({ onError, ...sceneProps }: GalleryCanvasProps) {
  const { cameraSpawnPosition, cameraSpawnRotation } = useMemo(
    () => createGallerySpawn(sceneProps.catalog.gallery),
    [sceneProps.catalog.gallery],
  )
  return (
    <div className="gallery-canvas">
      <Canvas
        camera={{
          position: cameraSpawnPosition,
          rotation: cameraSpawnRotation,
          fov: 50,
          near: 0.1,
          far: 100,
        }}
        dpr={[1, 1.5]}
        gl={{
          antialias: true,
          alpha: false,
        }}
        fallback={<p>3D rendering is unavailable. The collection can be browsed without WebGL.</p>}
      >
        <SceneHealth onError={onError} />
        <GalleryScene {...sceneProps} />
      </Canvas>
    </div>
  )
}

export default GalleryCanvas
