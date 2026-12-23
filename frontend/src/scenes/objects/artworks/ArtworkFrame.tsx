import { Suspense, useCallback, useEffect, useState } from 'react'
import type { Artwork } from '../../../features/artworks/types/artwork.types'
import ArtworkErrorBoundary from './ArtworkErrorBoundary'
import ArtworkImage from './ArtworkImage'

interface ArtworkFrameProps {
  artwork: Artwork
  isTargeted: boolean
  onArtworkSettled: (id: string, result: 'loaded' | 'failed') => void
}

function ArtworkFrame({ artwork, isTargeted, onArtworkSettled }: ArtworkFrameProps) {
  const [aspectRatio, setAspectRatio] = useState(2 / 3)
  const handleAspectRatioChange = useCallback((nextAspectRatio: number) => {
    setAspectRatio(nextAspectRatio)
  }, [])

  const handleSettled = useCallback(
    () => onArtworkSettled(artwork.id, 'loaded'),
    [artwork.id, onArtworkSettled],
  )
  const handleFailed = useCallback(
    () => onArtworkSettled(artwork.id, 'failed'),
    [artwork.id, onArtworkSettled],
  )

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
          <FailedArtwork
            id={artwork.id}
            width={imageWidth}
            height={imageHeight}
            onFailed={handleFailed}
          />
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
            onLoaded={handleSettled}
            width={imageWidth}
          />
        </Suspense>
      </ArtworkErrorBoundary>
    </group>
  )
}

function FailedArtwork({
  id,
  width,
  height,
  onFailed,
}: {
  id: string
  width: number
  height: number
  onFailed: () => void
}) {
  useEffect(onFailed, [onFailed])
  return (
    <mesh userData={{ artworkId: id }} position={[0, 0, 0.065]}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial color="#5b5148" />
    </mesh>
  )
}

export default ArtworkFrame
