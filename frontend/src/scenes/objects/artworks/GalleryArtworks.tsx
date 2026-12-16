import { useRef } from 'react'
import type { Group } from 'three'
import type { Artwork } from '../../../features/artworks/types/artwork.types'
import useArtworkRaycast from '../../../controllers/first-person/hooks/useArtworkRaycast'
import ArtworkFrame from './ArtworkFrame'

interface GalleryArtworksProps {
  artworks: Artwork[]
  enabled: boolean
  onSelect: (artworkId: string) => void
}

function GalleryArtworks({ artworks, enabled, onSelect }: GalleryArtworksProps) {
  const artworksGroupRef = useRef<Group>(null)
  const hoveredArtworkId = useArtworkRaycast({
    targetGroup: artworksGroupRef,
    enabled,
    onSelect,
  })

  return (
    <group ref={artworksGroupRef}>
      {artworks.map((artwork) => (
        <group
          key={artwork.id}
          position={artwork.placement.position}
          rotation={artwork.placement.rotation}
        >
          <ArtworkFrame artwork={artwork} isTargeted={hoveredArtworkId === artwork.id} />
        </group>
      ))}
    </group>
  )
}

export default GalleryArtworks
