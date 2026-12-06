import { Canvas } from '@react-three/fiber'
import GalleryScene from './GalleryScene'

function GalleryCanvas() {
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
        <GalleryScene />
      </Canvas>
    </div>
  )
}

export default GalleryCanvas
