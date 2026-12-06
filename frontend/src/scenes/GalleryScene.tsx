import GalleryPhysics from './physics/GalleryPhysics'
import GalleryRoom from './objects/GalleryRoom'

function GalleryScene() {
  return (
    <>
      <color attach="background" args={['#151515']} />

      {/* Ambient lighting */}
      <ambientLight intensity={0.8} />

      {/* Main directional light */}
      <directionalLight position={[0, 4, 3]} intensity={1.5} />

      {/* Warm gallery lighting */}
      <pointLight position={[0, 3.8, 0]} color="#ffe2bd" intensity={8} distance={14} />

      <pointLight position={[-3, 3.8, -4]} color="#ffe2bd" intensity={6} distance={12} />

      <pointLight position={[3, 3.8, 4]} color="#ffe2bd" intensity={6} distance={12} />

      <GalleryPhysics>
        <GalleryRoom />
      </GalleryPhysics>
    </>
  )
}

export default GalleryScene
