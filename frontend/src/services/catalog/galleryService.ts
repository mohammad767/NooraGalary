import { definition } from '../../mini/definition.ts'
import type { MiniId } from '../../mini/samples.ts'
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
  let mini: MiniId | undefined
  if (data.mini !== undefined) {
    const meta = record(data.mini, 'mini')
    const style = identifier(meta.style, 'mini.style')
    const room = gallery.rooms[0]
    const spec = definition.room
    if (
      meta.template !== definition.template ||
      meta.version !== definition.version ||
      !definition.styles.includes(style) ||
      gallery.rooms.length !== 1 ||
      gallery.passages.length ||
      room.width !== spec.width ||
      room.height !== spec.height ||
      room.length !== spec.length ||
      room.center.some((v, i) => v !== spec.center[i]) ||
      gallery.spawnYaw !== definition.yaw ||
      gallery.spawnLocalXZ.some((v, i) => v !== definition.spawn[i])
    )
      invalid('mini', 'unknown layout, entrance or style')
    mini = style as MiniId
  }
  validateLayout(gallery, !!mini)
  const artists = decodeArtists(data.artists)
  const artworks = decodeArtworks(data.artworks, artists, gallery.rooms, apiOrigin, !!mini)
  return {
    gallery,
    artists,
    artworks,
    ...(mini ? { mini } : {}),
    ...(data.studio === true ? { studio: true } : {}),
  }
}
