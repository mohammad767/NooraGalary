function FoundationObjects() {
  return (
    <group>
      {/* Box */}
      <mesh position={[-2.2, 1.4, 0]} rotation={[0.4, 0.5, 0]}>
        <boxGeometry args={[1.5, 1.5, 1.5]} />

        <meshStandardMaterial color="#b89b72" roughness={0.45} metalness={0.2} />
      </mesh>

      {/* Sphere */}
      <mesh position={[0, 1.4, 0]}>
        <sphereGeometry args={[0.85, 48, 32]} />

        <meshStandardMaterial color="#8c9ca8" roughness={0.3} metalness={0.35} />
      </mesh>

      {/* Torus */}
      <mesh position={[2.2, 1.4, 0]} rotation={[0.8, 0.2, 0]}>
        <torusGeometry args={[0.85, 0.22, 16, 64]} />

        <meshStandardMaterial color="#b87563" roughness={0.35} metalness={0.4} />
      </mesh>
    </group>
  )
}

export default FoundationObjects
