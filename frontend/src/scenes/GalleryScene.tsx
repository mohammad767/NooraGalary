import GalleryPhysics from './physics/GalleryPhysics'
import GalleryRoom from './objects/GalleryRoom'
import GalleryRoomColliders from './objects/GalleryRoomColliders'
import FirstPersonController from '../controllers/first-person/FirstPersonController'

function GalleryScene() {
  return (
    <>
      <color attach="background" args={['#151515']} />

      <ambientLight intensity={0.8} />

      <directionalLight position={[0, 4, 3]} intensity={1.5} />

      <pointLight position={[0, 3.8, 0]} color="#ffe2bd" intensity={8} distance={14} />

      <pointLight position={[-3, 3.8, -4]} color="#ffe2bd" intensity={6} distance={12} />

      <pointLight position={[3, 3.8, 4]} color="#ffe2bd" intensity={6} distance={12} />

      <GalleryPhysics>
        <GalleryRoom />
        <GalleryRoomColliders />
        <FirstPersonController />
      </GalleryPhysics>
    </>
  )
}

export default GalleryScene
