import { useCallback, useState } from 'react'
import type { Artwork } from '../../../features/artworks/types/artwork.types'
import ArtworkImage from './ArtworkImage'

interface ArtworkFrameProps {
  artwork: Artwork
  isTargeted: boolean
}

function ArtworkFrame({ artwork, isTargeted }: ArtworkFrameProps) {
  const [aspectRatio, setAspectRatio] = useState(2 / 3)
  const handleAspectRatioChange = useCallback((nextAspectRatio: number) => {
    setAspectRatio(nextAspectRatio)
  }, [])

  const maxHeight = 1.55
  const maxWidth = 1.3
  const imageHeight = Math.min(maxHeight, maxWidth / aspectRatio)
  const imageWidth = imageHeight * aspectRatio
  const frameBorder = 0.075
  const outerWidth = imageWidth + frameBorder * 2
  const outerHeight = imageHeight + frameBorder * 2
  const frameColor = isTargeted ? '#d7b77b' : '#6f5639'

  return (
    <group scale={artwork.placement.scale}>
      <mesh position={[0, 0, -0.015]}>
        <planeGeometry args={[outerWidth, outerHeight]} />
        <meshStandardMaterial color="#2a241e" roughness={0.75} />
      </mesh>

      <mesh position={[0, 0, 0.005]}>
        <boxGeometry args={[outerWidth, outerHeight, 0.07]} />
        <meshStandardMaterial color={frameColor} metalness={0.55} roughness={0.38} />
      </mesh>

      <mesh position={[0, 0, 0.045]}>
        <planeGeometry args={[imageWidth, imageHeight]} />
        <meshStandardMaterial color="#28231e" />
      </mesh>

      <ArtworkImage
        artworkId={artwork.id}
        height={imageHeight}
        imageUrl={artwork.imageUrl}
        onAspectRatioChange={handleAspectRatioChange}
        width={imageWidth}
      />
    </group>
  )
}

export default ArtworkFrame
