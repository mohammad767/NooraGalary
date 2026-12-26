import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import type { Artwork } from '../../../features/artworks/types/artwork.types'
import ArtworkErrorBoundary from './ArtworkErrorBoundary'
import ArtworkImage from './ArtworkImage'
import OakFrame from '../../../mini/OakFrame'
import InstancedBoxes from '../InstancedBoxes'
import { createFrameBars } from '../../utils/boxBatches'
import type { RenderStrategy } from '../../../features/benchmark/renderStrategy'

interface ArtworkFrameProps {
  artwork: Artwork
  isTargeted: boolean
  strategy: RenderStrategy
  onArtworkSettled: (id: string, result: 'loaded' | 'failed') => void
  onArtworkReleased: (id: string) => void
}

function ArtworkFrame({
  artwork,
  isTargeted,
  strategy,
  onArtworkSettled,
  onArtworkReleased,
}: ArtworkFrameProps) {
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

  useEffect(
    () => () => onArtworkReleased(artwork.id),
    [artwork.id, artwork.imageUrl, onArtworkReleased],
  )

  const mount = import.meta.env.DEV ? artwork.placement.mount : undefined
  const [maxWidth, maxHeight] = mount ?? [1.3, 1.55]
  const imageHeight = Math.min(maxHeight, maxWidth / aspectRatio)
  const imageWidth = imageHeight * aspectRatio
  const frameBorder = 0.075
  const outerWidth = imageWidth + frameBorder * 2
  const outerHeight = imageHeight + frameBorder * 2
  const frameColor = isTargeted ? '#d7b77b' : '#6f5639'
  const bars = useMemo(() => createFrameBars(imageWidth, imageHeight), [imageWidth, imageHeight])

  return (
    <group scale={artwork.placement.scale}>
      {import.meta.env.DEV && mount ? (
        <OakFrame width={imageWidth} height={imageHeight} artwork={artwork} active={isTargeted} />
      ) : (
        <>
          <mesh position={[0, 0, -0.02]}>
            <planeGeometry args={[outerWidth, outerHeight]} />
            <meshStandardMaterial color="#2a241e" roughness={0.75} />
          </mesh>

          {strategy === 'optimized' ? (
            <InstancedBoxes boxes={bars} color={frameColor} metalness={0.55} roughness={0.38} />
          ) : (
            bars.map((bar, index) => (
              <mesh key={index} position={bar.center}>
                <boxGeometry args={bar.size} />
                <meshStandardMaterial color={frameColor} metalness={0.55} roughness={0.38} />
              </mesh>
            ))
          )}
        </>
      )}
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
        <ArtworkImage
          key={artwork.imageUrl}
          artworkId={artwork.id}
          height={imageHeight}
          imageUrl={artwork.imageUrl}
          onAspectRatioChange={handleAspectRatioChange}
          onLoaded={handleSettled}
          onFailed={handleFailed}
          width={imageWidth}
        />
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

export const MemoizedArtworkFrame = memo(ArtworkFrame)

export default ArtworkFrame
