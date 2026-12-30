import { definition, capacity } from '../../mini/definition.ts'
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
  vector2,
  vector3,
} from './validation.ts'

export function decodeArtworks(
  value: unknown,
  artists: Artist[],
  rooms: RoomDefinition[],
  apiOrigin: string,
  mini = false,
): Artwork[] {
  const artistsById = new Map(artists.map((artist) => [artist.id, artist]))
  const roomsById = new Map(rooms.map((room) => [room.id, room]))
  const artworks: Artwork[] = []
  const slots = new Set<string>()
  const seen = new Set<string>()
  // Keep the collection envelope and its resource limit strict. An invalid
  // individual record must not prevent visitors from exploring the layout.
  list(value, 'artworks', mini ? capacity : 2000).forEach((entry, index) => {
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
      if (mini) {
        const slotId = identifier(placement.slot_id, path + '.placement.slot_id')
        const spec = definition.slots.find((s) => s.id === slotId)
        const mount = vector2(placement.mount, path + '.placement.mount')
        if (
          !spec ||
          slots.has(slotId) ||
          mount[0] !== spec.width ||
          mount[1] !== spec.height ||
          decoded.placement.scale !== 1 ||
          position.some((v, i) => v !== spec.position[i]) ||
          decoded.placement.rotation.some((v, i) => v !== spec.rotation[i])
        )
          invalid(path + '.placement', 'invalid or duplicate Mini assignment')
        slots.add(slotId)
        decoded.placement = { ...decoded.placement, slotId, mount }
      }
      if (
        typeof placement.frame === 'string' &&
        ['classic', 'thin', 'none'].includes(placement.frame)
      ) {
        const mount = vector2(placement.mount, path + '.placement.mount')
        if (mount.some((v) => v < 0.15 || v > 250)) invalid(path, 'invalid mount')
        decoded.placement = {
          ...decoded.placement,
          mount,
          slotId:
            typeof placement.slot_id === 'string' ? placement.slot_id : decoded.placement.slotId,
          frame: placement.frame,
          tint:
            typeof placement.tint === 'string' && /^#[a-f0-9]{6}$/i.test(placement.tint)
              ? placement.tint
              : '#84532f',
          lamp: placement.lamp === true,
        }
      }
      if (seen.has(decoded.id)) invalid(path + '.id', 'duplicate identifier')
      seen.add(decoded.id)
      artworks.push(decoded)
    } catch (error) {
      if (mini || !(error instanceof CatalogError) || error.code !== 'invalid-data') throw error
      // Validation messages contain field paths, not the untrusted field values.
      console.warn('Skipping invalid artwork:', error.message)
    }
  })
  return artworks
}
