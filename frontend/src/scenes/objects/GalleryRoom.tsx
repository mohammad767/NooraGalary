import { DoubleSide } from 'three'

function GalleryRoom() {
  return (
    <group>
      {/* Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[12, 16]} />

        <meshStandardMaterial color="#55514c" roughness={0.85} side={DoubleSide} />
      </mesh>

      {/* Ceiling */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 4.5, 0]}>
        <planeGeometry args={[12, 16]} />

        <meshStandardMaterial color="#e8e3d9" roughness={0.95} side={DoubleSide} />
      </mesh>

      {/* Back wall */}
      <mesh position={[0, 2.25, -8]}>
        <boxGeometry args={[12, 4.5, 0.2]} />

        <meshStandardMaterial color="#e8e1d5" roughness={0.9} side={DoubleSide} />
      </mesh>

      {/* Left wall */}
      <mesh position={[-6, 2.25, 0]}>
        <boxGeometry args={[0.2, 4.5, 16]} />

        <meshStandardMaterial color="#e8e1d5" roughness={0.9} side={DoubleSide} />
      </mesh>

      {/* Right wall */}
      <mesh position={[6, 2.25, 0]}>
        <boxGeometry args={[0.2, 4.5, 16]} />

        <meshStandardMaterial color="#e8e1d5" roughness={0.9} side={DoubleSide} />
      </mesh>

      {/* Front wall - Left section */}
      <mesh position={[-3.6, 2.25, 8]}>
        <boxGeometry args={[4.8, 4.5, 0.2]} />

        <meshStandardMaterial color="#e8e1d5" roughness={0.9} side={DoubleSide} />
      </mesh>

      {/* Front wall - Right section */}
      <mesh position={[3.6, 2.25, 8]}>
        <boxGeometry args={[4.8, 4.5, 0.2]} />

        <meshStandardMaterial color="#e8e1d5" roughness={0.9} side={DoubleSide} />
      </mesh>

      {/* Front wall - Above entrance */}
      <mesh position={[0, 3.65, 8]}>
        <boxGeometry args={[2.4, 1.7, 0.2]} />

        <meshStandardMaterial color="#e8e1d5" roughness={0.9} side={DoubleSide} />
      </mesh>
    </group>
  )
}

export default GalleryRoom
