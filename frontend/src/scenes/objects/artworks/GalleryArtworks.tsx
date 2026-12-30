import { useRef } from 'react'
import type { Group } from 'three'
import type { Position3 } from '../../../features/gallery/gallery.types'
import type { Artwork } from '../../../features/artworks/types/artwork.types'
import useArtworkRaycast from '../../../controllers/first-person/hooks/useArtworkRaycast'
import ArtworkFrame, { MemoizedArtworkFrame } from './ArtworkFrame'
import type { RenderStrategy } from '../../../features/benchmark/renderStrategy'
import type { TouchInput } from '../../../controllers/touch/touchInput'

interface GalleryArtworksProps {
  artworks: Artwork[]
  origin: Position3
  roomId: string
  enabled: boolean
  touchInput?: TouchInput
  strategy: RenderStrategy
  onSelect: (artworkId: string) => void
  onArtworkSettled: (id: string, result: 'loaded' | 'failed') => void
  onArtworkReleased: (id: string) => void
}

function GalleryArtworks({
  artworks,
  origin,
  roomId,
  enabled,
  touchInput,
  strategy,
  onSelect,
  onArtworkSettled,
  onArtworkReleased,
}: GalleryArtworksProps) {
  const artworksGroupRef = useRef<Group>(null)
  const hoveredArtworkId = useArtworkRaycast({
    targetGroup: artworksGroupRef,
    deferInspect: !!artworks[0]?.placement.mount,
    enabled,
    touchInput,
    onSelect,
  })

  const Frame = strategy === 'optimized' ? MemoizedArtworkFrame : ArtworkFrame
  return (
    <group ref={artworksGroupRef} name={`artworks-${roomId}`} position={origin}>
      {artworks.map((artwork) => (
        <group
          key={artwork.id}
          userData={{ artworkId: artwork.id }}
          position={artwork.placement.position}
          rotation={artwork.placement.rotation}
        >
          <Frame
            strategy={strategy}
            artwork={artwork}
            isTargeted={hoveredArtworkId === artwork.id}
            onArtworkSettled={onArtworkSettled}
            onArtworkReleased={onArtworkReleased}
          />
        </group>
      ))}
    </group>
  )
}

export default GalleryArtworks
