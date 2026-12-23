import { CuboidCollider, RigidBody } from '@react-three/rapier'

function GalleryRoomColliders() {
  return (
    <RigidBody type="fixed" colliders={false}>
      {/* Entrance blocker */}
      <CuboidCollider position={[0, 1.4, 8]} args={[1.2, 1.4, 0.1]} />
      {/* Floor */}
      <CuboidCollider position={[0, -0.1, 0]} args={[6, 0.1, 8]} />

      {/* Ceiling */}
      <CuboidCollider position={[0, 4.6, 0]} args={[6, 0.1, 8]} />

      {/* Back wall */}
      <CuboidCollider position={[0, 2.25, -8]} args={[6, 2.25, 0.1]} />

      {/* Left wall */}
      <CuboidCollider position={[-6, 2.25, 0]} args={[0.1, 2.25, 8]} />

      {/* Right wall */}
      <CuboidCollider position={[6, 2.25, 0]} args={[0.1, 2.25, 8]} />

      {/* Front wall - Left section */}
      <CuboidCollider position={[-3.6, 2.25, 8]} args={[2.4, 2.25, 0.1]} />

      {/* Front wall - Right section */}
      <CuboidCollider position={[3.6, 2.25, 8]} args={[2.4, 2.25, 0.1]} />

      {/* Front wall - Above entrance */}
      <CuboidCollider position={[0, 3.65, 8]} args={[1.2, 0.85, 0.1]} />
    </RigidBody>
  )
}

export default GalleryRoomColliders
