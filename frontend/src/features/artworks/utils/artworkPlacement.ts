import type { Artwork } from '../types/artwork.types'

export function getArtworksForRoom(artworks: Artwork[], roomId: string): Artwork[] {
  return artworks.filter((artwork) => artwork.placement.roomId === roomId)
}
