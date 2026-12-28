import { miniFov } from '../mini/samples'
import { Canvas, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useState } from 'react'
import { type SeatUI, seatBridge } from '../mini/seat'
import GalleryScene from './GalleryScene'
import { createGallerySpawn } from './gallerySpawn'
import { readBenchmarkOptions } from '../features/benchmark/renderStrategy'
import { createBenchmarkStore } from '../features/benchmark/benchmark'
import BenchmarkProbe from '../features/benchmark/BenchmarkProbe'
import BenchmarkPanel from '../features/benchmark/BenchmarkPanel'
import type { GalleryCatalog } from '../services/catalog/types'
import type { TouchInput } from '../controllers/touch/touchInput'
import type { GalleryLocation } from '../features/gallery/gallery.types'

interface GalleryCanvasProps {
  catalog: GalleryCatalog
  controllerEnabled: boolean
  touchInput?: TouchInput
  onTouchResume?: () => void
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
  const mini = import.meta.env.DEV && sceneProps.catalog.mini
  const [seat, setSeat] = useState<SeatUI>('standing')
  const bridge = useMemo(
    () => (import.meta.env.DEV && mini ? seatBridge(setSeat) : undefined),
    [mini],
  )
  const options = useMemo(() => readBenchmarkOptions(window.location.search), [])
  const benchmarkStore = useMemo(
    () => (options.enabled ? createBenchmarkStore() : null),
    [options.enabled],
  )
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
          fov: mini ? miniFov(location.search) : 50,
          near: 0.1,
          far: 100,
        }}
        dpr={mini && sceneProps.touchInput ? 1 : [1, 1.5]}
        gl={{
          antialias: true,
          alpha: false,
        }}
        fallback={<p>3D rendering is unavailable. The collection can be browsed without WebGL.</p>}
      >
        <SceneHealth onError={onError} />
        <GalleryScene
          {...sceneProps}
          bench={mini ? bridge : undefined}
          strategy={options.strategy}
        />
        {benchmarkStore && (
          <BenchmarkProbe
            catalog={sceneProps.catalog}
            controllerEnabled={sceneProps.controllerEnabled}
            strategy={options.strategy}
            store={benchmarkStore}
          />
        )}
      </Canvas>
      {mini && bridge && sceneProps.controllerEnabled && seat !== 'standing' && (
        <button
          type="button"
          className="bench-action"
          data-seat={seat}
          disabled={seat === 'sitting' || seat === 'rising'}
          onClick={() => bridge.request()}
        >
          {!sceneProps.touchInput ? 'F · ' : ''}
          {seat === 'available'
            ? 'Sit down'
            : seat === 'blocked'
              ? 'Path blocked · retry'
              : seat === 'sitting'
                ? 'Sitting…'
                : seat === 'rising'
                  ? 'Standing…'
                  : 'Stand up'}
        </button>
      )}
      {benchmarkStore && <BenchmarkPanel strategy={options.strategy} store={benchmarkStore} />}
    </div>
  )
}

export default GalleryCanvas
