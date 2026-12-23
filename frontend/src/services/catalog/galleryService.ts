import type { GalleryDefinition } from '../../features/gallery/gallery.types'
import { decodeArtists } from './artistService.ts'
import { decodeArtworks } from './artworkService.ts'
import { decodePassages, decodeRooms, validateLayout } from './roomService.ts'
import type { GalleryCatalog } from './types.ts'
import { finite, identifier, invalid, record, string, vector2 } from './validation.ts'

export function decodeGallerySnapshot(
  payload: unknown,
  apiOrigin: string,
  expectedId: string,
): GalleryCatalog {
  const data = record(payload, 'snapshot')
  if (data.schema_version !== 1) invalid('schema_version', 'expected version 1')
  const metadata = record(data.gallery, 'gallery')
  const gallery: GalleryDefinition = {
    id: identifier(metadata.id, 'gallery.id'),
    title: string(metadata.title, 'gallery.title'),
    spawnRoomId: identifier(metadata.spawn_room_id, 'gallery.spawn_room_id'),
    spawnLocalXZ: vector2(metadata.spawn_local_xz, 'gallery.spawn_local_xz'),
    spawnYaw: finite(metadata.spawn_yaw, 'gallery.spawn_yaw'),
    rooms: decodeRooms(data.rooms),
    passages: decodePassages(data.passages),
  }
  if (gallery.id !== expectedId)
    invalid('gallery.id', 'response does not match the requested gallery')
  validateLayout(gallery)
  const artists = decodeArtists(data.artists)
  const artworks = decodeArtworks(data.artworks, artists, gallery.rooms, apiOrigin)
  return { gallery, artists, artworks }
}
