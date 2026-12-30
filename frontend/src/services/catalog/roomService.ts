import type {
  GalleryDefinition,
  PassageDefinition,
  RoomDefinition,
} from '../../features/gallery/gallery.types'
import {
  buildGalleryParts,
  getGallerySpawn,
  passageBounds,
} from '../../features/gallery/galleryLayout.ts'
import { PLAYER_HALF_HEIGHT, PLAYER_RADIUS } from '../../controllers/first-person/constants.ts'
import {
  color,
  finite,
  identifier,
  integer,
  invalid,
  list,
  record,
  string,
  unique,
  vector3,
} from './validation.ts'

export function decodeRooms(value: unknown): RoomDefinition[] {
  const rooms = unique(
    list(value, 'rooms', 64).map((entry, index) => {
      const path = `rooms[${index}]`
      const room = record(entry, path)
      const theme = record(room.theme, path + '.theme')
      const finish =
        room.finish && typeof room.finish === 'object'
          ? record(room.finish, path + '.finish')
          : undefined
      return {
        ...(finish
          ? {
              finish: {
                wall: string(finish.wall, path),
                ceiling: string(finish.ceiling, path),
                floor: string(finish.floor, path),
                light: string(finish.light, path),
              },
            }
          : {}),
        id: identifier(room.id, path + '.id'),
        number: string(room.number, path + '.number'),
        title: string(room.title, path + '.title'),
        center: vector3(room.center, path + '.center'),
        width: finite(room.width, path + '.width', 2.4, 250),
        length: finite(room.length, path + '.length', 2.4, 250),
        height: finite(room.height, path + '.height', 2.5, 50),
        theme: {
          floor: color(theme.floor, path + '.theme.floor'),
          wall: color(theme.wall, path + '.theme.wall'),
          ceiling: color(theme.ceiling, path + '.theme.ceiling'),
          light: color(theme.light, path + '.theme.light'),
        },
      }
    }),
    'rooms',
  )
  if (!rooms.length) invalid('rooms', 'a walkable gallery requires at least one room')
  if (new Set(rooms.map((room) => room.number)).size !== rooms.length)
    invalid('rooms', 'duplicate room number')
  return rooms
}

export function decodePassages(value: unknown): PassageDefinition[] {
  return unique(
    list(value, 'passages', 128).map((entry, index) => {
      const path = `passages[${index}]`
      const passage = record(entry, path)
      return {
        id: identifier(passage.id, path + '.id'),
        fromRoomId: identifier(passage.from_room_id, path + '.from_room_id'),
        toRoomId: identifier(passage.to_room_id, path + '.to_room_id'),
        width: finite(passage.width, path + '.width', 1, 250),
        height: finite(passage.height, path + '.height', 2, 50),
        steps: passage.steps == null ? undefined : integer(passage.steps, path + '.steps', 0, 128),
      }
    }),
    'passages',
  )
}

/** Reject a scene that would be disconnected, contradictory or physically invalid before it mounts. */
export function validateLayout(gallery: GalleryDefinition, miniDoor = false): void {
  const spawn = gallery.rooms.find((room) => room.id === gallery.spawnRoomId)
  if (!spawn) return invalid('gallery.spawn_room_id', 'unknown room')
  const [x, z] = gallery.spawnLocalXZ
  const margin = PLAYER_RADIUS + 0.12
  if (
    !miniDoor &&
    (Math.abs(x) >= spawn.width / 2 - margin || Math.abs(z) >= spawn.length / 2 - margin)
  ) {
    invalid('gallery.spawn_local_xz', 'spawn is too close to a wall')
  }
  for (const [index, a] of gallery.rooms.entries()) {
    for (const b of gallery.rooms.slice(index + 1)) {
      if (
        Math.abs(a.center[0] - b.center[0]) < (a.width + b.width) / 2 &&
        Math.abs(a.center[2] - b.center[2]) < (a.length + b.length) / 2 &&
        a.center[1] < b.center[1] + b.height &&
        b.center[1] < a.center[1] + a.height
      )
        invalid('rooms', `overlapping room interiors: ${a.id}, ${b.id}`)
    }
  }
  // Check passage interiors as well as room AABBs. The authored layout does not support
  // intersections between unrelated rooms/passages or crossing corridors.
  type Bounds = { x: [number, number]; y: [number, number]; z: [number, number] }
  const overlaps = (a: Bounds, b: Bounds) =>
    (['x', 'y', 'z'] as const).every(
      (axis) => Math.min(a[axis][1], b[axis][1]) - Math.max(a[axis][0], b[axis][0]) > 1e-8,
    )
  try {
    getGallerySpawn(gallery, PLAYER_RADIUS + PLAYER_HALF_HEIGHT)
    const passageVolumes = gallery.passages.map((passage) => {
      const bound = passageBounds(gallery, passage)
      const along: [number, number] = [
        Math.min(bound.start, bound.end),
        Math.max(bound.start, bound.end),
      ]
      const across: [number, number] = [
        bound.cross - passage.width / 2,
        bound.cross + passage.width / 2,
      ]
      const volume: Bounds = {
        x: bound.axis === 'x' ? along : across,
        y: [Math.min(bound.y, bound.endY), Math.max(bound.y, bound.endY) + passage.height],
        z: bound.axis === 'z' ? along : across,
      }
      for (const room of gallery.rooms) {
        if (room.id === passage.fromRoomId || room.id === passage.toRoomId) continue
        const [x, y, z] = room.center
        if (
          overlaps(volume, {
            x: [x - room.width / 2, x + room.width / 2],
            y: [y, y + room.height],
            z: [z - room.length / 2, z + room.length / 2],
          })
        )
          throw new Error(`passage ${passage.id} overlaps unrelated room ${room.id}`)
      }
      return { id: passage.id, volume }
    })
    for (const [index, a] of passageVolumes.entries()) {
      for (const b of passageVolumes.slice(index + 1)) {
        if (overlaps(a.volume, b.volume)) throw new Error(`overlapping passages: ${a.id}, ${b.id}`)
      }
    }
    buildGalleryParts(gallery)
  } catch (error) {
    invalid('gallery layout', error instanceof Error ? error.message : 'invalid geometry')
  }
  const reachable = new Set([gallery.spawnRoomId])
  for (let pass = 0; pass < gallery.rooms.length; pass++) {
    for (const passage of gallery.passages) {
      if (reachable.has(passage.fromRoomId)) reachable.add(passage.toRoomId)
      if (reachable.has(passage.toRoomId)) reachable.add(passage.fromRoomId)
    }
  }
  if (reachable.size !== gallery.rooms.length)
    invalid('passages', 'some rooms cannot be reached from spawn')
}
