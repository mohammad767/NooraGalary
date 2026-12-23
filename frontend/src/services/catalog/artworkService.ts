import type { Artwork } from '../../features/artworks/types/artwork.types'
import type { RoomDefinition } from '../../features/gallery/gallery.types'
import { CatalogError, type Artist } from './types.ts'
import {
  finite,
  httpUrl,
  identifier,
  integer,
  invalid,
  list,
  optionalString,
  record,
  string,
  vector3,
} from './validation.ts'

export function decodeArtworks(
  value: unknown,
  artists: Artist[],
  rooms: RoomDefinition[],
  apiOrigin: string,
): Artwork[] {
  const artistsById = new Map(artists.map((artist) => [artist.id, artist]))
  const roomsById = new Map(rooms.map((room) => [room.id, room]))
  const artworks: Artwork[] = []
  const seen = new Set<string>()
  // Keep the collection envelope and its resource limit strict. An invalid
  // individual record must not prevent visitors from exploring the layout.
  list(value, 'artworks', 2000).forEach((entry, index) => {
    const path = `artworks[${index}]`
    try {
      const artwork = record(entry, path)
      const artist = artistsById.get(identifier(artwork.artist_id, path + '.artist_id'))
      if (!artist) return invalid(path + '.artist_id', 'unknown artist')
      const placement = record(artwork.placement, path + '.placement')
      const room = roomsById.get(identifier(placement.room_id, path + '.placement.room_id'))
      if (!room) return invalid(path + '.placement.room_id', 'unknown room')
      const position = vector3(placement.position, path + '.placement.position')
      if (
        Math.abs(position[0]) >= room.width / 2 ||
        position[1] <= 0 ||
        position[1] >= room.height ||
        Math.abs(position[2]) >= room.length / 2
      ) {
        invalid(path + '.placement.position', 'artwork center must be inside its room')
      }
      const decoded: Artwork = {
        id: identifier(artwork.id, path + '.id'),
        title: string(artwork.title, path + '.title'),
        description: string(artwork.description, path + '.description', true),
        artistName: artist.name,
        imageUrl: httpUrl(artwork.image_url, path + '.image_url', apiOrigin),
        sourceUrl:
          artwork.source_url == null || artwork.source_url === ''
            ? undefined
            : httpUrl(artwork.source_url, path + '.source_url'),
        sourceCredit: optionalString(artwork.source_credit, path + '.source_credit'),
        dateDisplay: optionalString(artwork.date_display, path + '.date_display'),
        year:
          artwork.year == null ? undefined : integer(artwork.year, path + '.year', -10000, 10000),
        medium: optionalString(artwork.medium, path + '.medium'),
        dimensions: optionalString(artwork.dimensions, path + '.dimensions'),
        placement: {
          roomId: room.id,
          position,
          rotation: vector3(placement.rotation, path + '.placement.rotation'),
          scale: finite(placement.scale, path + '.placement.scale', 0.01, 10),
        },
      }
      if (seen.has(decoded.id)) invalid(path + '.id', 'duplicate identifier')
      seen.add(decoded.id)
      artworks.push(decoded)
    } catch (error) {
      if (!(error instanceof CatalogError) || error.code !== 'invalid-data') throw error
      // Validation messages contain field paths, not the untrusted field values.
      console.warn('Skipping invalid artwork:', error.message)
    }
  })
  return artworks
}
