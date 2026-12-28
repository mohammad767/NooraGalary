import { useEffect, useMemo, useContext } from 'react'
import { plaque, FrameContext } from './finishes'
import type { Artwork } from '../features/artworks/types/artwork.types'
export default function OakFrame({
  width: w,
  height: h,
  artwork,
  active,
}: {
  width: number
  height: number
  artwork: Artwork
  active: boolean
}) {
  const maps = useContext(FrameContext)!
  const label = useMemo(() => plaque(artwork.title, artwork.artistName), [artwork])
  useEffect(() => () => label.dispose(), [label])
  return (
    <>
      <mesh position={[0, -0.035, -0.018]}>
        <planeGeometry args={[((w + 0.085) * 512) / 436, ((h + 0.09) * 320) / 244]} />
        <meshBasicMaterial
          map={maps.shade}
          transparent
          opacity={0.46}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0, 0.027]}>
        <boxGeometry args={[w + 0.016, h + 0.016, 0.068]} />
        <meshStandardMaterial color="#4d3421" />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh
            position={[0, s * (h / 2 + 0.019), 0.034]}
            geometry={maps.bar}
            scale={[w + 0.064, 0.026, 0.102]}
            material={maps.frame}
          />
          <mesh
            position={[s * (w / 2 + 0.019), 0, 0.034]}
            rotation={[0, 0, Math.PI / 2]}
            geometry={maps.bar}
            scale={[h + 0.012, 0.026, 0.102]}
            material={maps.frame}
          />
        </group>
      ))}
      <mesh position={[w / 2 + 0.148, -h / 2 + 0.098, -0.011]}>
        <boxGeometry args={[0.183, 0.069, 0.014]} />
        <meshBasicMaterial map={label} color={active ? '#fff4dc' : '#f1ede4'} toneMapped={false} />
      </mesh>
    </>
  )
}
