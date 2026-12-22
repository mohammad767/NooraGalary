import { Suspense, useCallback, useState } from 'react'
import type { Artwork } from '../../../features/artworks/types/artwork.types'
import ArtworkErrorBoundary from './ArtworkErrorBoundary'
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
  const frameDepth = 0.07
  const frameZ = 0.025
  const barHeight = frameBorder
  const barWidth = frameBorder

  return (
    <group scale={artwork.placement.scale}>
      <mesh position={[0, 0, -0.02]}>
        <planeGeometry args={[outerWidth, outerHeight]} />
        <meshStandardMaterial color="#2a241e" roughness={0.75} />
      </mesh>

      <mesh position={[0, imageHeight / 2 + frameBorder / 2, frameZ]}>
        <boxGeometry args={[outerWidth, barHeight, frameDepth]} />
        <meshStandardMaterial color={frameColor} metalness={0.55} roughness={0.38} />
      </mesh>
      <mesh position={[0, -imageHeight / 2 - frameBorder / 2, frameZ]}>
        <boxGeometry args={[outerWidth, barHeight, frameDepth]} />
        <meshStandardMaterial color={frameColor} metalness={0.55} roughness={0.38} />
      </mesh>
      <mesh position={[-imageWidth / 2 - frameBorder / 2, 0, frameZ]}>
        <boxGeometry args={[barWidth, imageHeight, frameDepth]} />
        <meshStandardMaterial color={frameColor} metalness={0.55} roughness={0.38} />
      </mesh>
      <mesh position={[imageWidth / 2 + frameBorder / 2, 0, frameZ]}>
        <boxGeometry args={[barWidth, imageHeight, frameDepth]} />
        <meshStandardMaterial color={frameColor} metalness={0.55} roughness={0.38} />
      </mesh>

      <ArtworkErrorBoundary
        artworkId={artwork.id}
        resetKey={artwork.imageUrl}
        fallback={
          <mesh userData={{ artworkId: artwork.id }} position={[0, 0, 0.065]}>
            <planeGeometry args={[imageWidth, imageHeight]} />
            <meshBasicMaterial color="#5b5148" />
          </mesh>
        }
      >
        <Suspense
          fallback={
            <mesh userData={{ artworkId: artwork.id }} position={[0, 0, 0.065]}>
              <planeGeometry args={[imageWidth, imageHeight]} />
              <meshBasicMaterial color="#82796d" />
            </mesh>
          }
        >
          <ArtworkImage
            artworkId={artwork.id}
            height={imageHeight}
            imageUrl={artwork.imageUrl}
            onAspectRatioChange={handleAspectRatioChange}
            width={imageWidth}
          />
        </Suspense>
      </ArtworkErrorBoundary>
    </group>
  )
}

export default ArtworkFrame
