import type {
  GalleryDefinition,
  GalleryLocation,
  GeometryPart,
  PassageDefinition,
  Position3,
  RoomDefinition,
} from './gallery.types'
import type { ArtworkPlacement } from '../artworks/types/artwork.types'

export const WALL_THICKNESS = 0.2

export function findRoom(layout: GalleryDefinition, id: string): RoomDefinition {
  const room = layout.rooms.find((entry) => entry.id === id)
  if (!room) throw new Error(`Unknown gallery room: ${id}`)
  return room
}

export function getGallerySpawn(layout: GalleryDefinition, bodyHeight: number): Position3 {
  const room = findRoom(layout, layout.spawnRoomId)
  const [x, z] = layout.spawnLocalXZ
  if (Math.abs(x) >= room.width / 2 || Math.abs(z) >= room.length / 2) {
    throw new Error('Gallery spawn must be inside the spawn room')
  }
  return [room.center[0] + x, room.center[1] + bodyHeight, room.center[2] + z]
}

type Axis = 'x' | 'z'
type WallSide = 'left' | 'right' | 'back' | 'front'

export function passageBounds(layout: GalleryDefinition, passage: PassageDefinition) {
  const from = findRoom(layout, passage.fromRoomId)
  const to = findRoom(layout, passage.toRoomId)
  const dx = to.center[0] - from.center[0]
  const dz = to.center[2] - from.center[2]
  if ((dx === 0) === (dz === 0)) throw new Error(`Invalid aligned passage: ${passage.id}`)
  const axis: Axis = dx !== 0 ? 'x' : 'z'
  const direction = Math.sign(dx || dz)
  const index = axis === 'x' ? 0 : 2
  const cross = from.center[index === 0 ? 2 : 0]
  const span = (room: RoomDefinition) => (axis === 'x' ? room.width : room.length)
  const crossSpan = (room: RoomDefinition) => (axis === 'x' ? room.length : room.width)
  const start = from.center[index] + (direction * span(from)) / 2
  const end = to.center[index] - (direction * span(to)) / 2
  const length = (end - start) * direction
  const y = from.center[1]
  const endY = to.center[1]
  const rise = endY - y
  const steps = passage.steps ?? 0
  if (
    length <= 0 ||
    (rise === 0 && steps !== 0) ||
    (rise !== 0 &&
      (!Number.isInteger(steps) ||
        steps < 2 ||
        Math.abs(rise) / steps > 0.25 ||
        length / steps < 0.65)) ||
    passage.width <= 0 ||
    passage.width >= Math.min(crossSpan(from), crossSpan(to)) ||
    passage.height <= 0 ||
    passage.height >= Math.min(from.height, to.height)
  ) {
    throw new Error(`Invalid aligned passage: ${passage.id}`)
  }
  const fromSide: WallSide =
    axis === 'x' ? (direction > 0 ? 'right' : 'left') : direction > 0 ? 'front' : 'back'
  const toSide: WallSide =
    axis === 'x' ? (direction > 0 ? 'left' : 'right') : direction > 0 ? 'back' : 'front'
  return { axis, direction, cross, y, endY, rise, steps, start, end, length, fromSide, toSide }
}

/** Distance is measured from the first doorway, lateral offset across the passage. */
export function passagePoint(
  bounds: ReturnType<typeof passageBounds>,
  distance: number,
  y: number,
  lateral = 0,
): Position3 {
  const longitudinal = bounds.start + bounds.direction * distance
  return bounds.axis === 'x'
    ? [longitudinal, y, bounds.cross + lateral]
    : [bounds.cross + lateral, y, longitudinal]
}

function part(
  id: string,
  kind: GeometryPart['kind'],
  center: Position3,
  size: Position3,
): GeometryPart {
  return { id, kind, center, size }
}

/** Geometry and collision share the same authored boxes; wall openings cannot drift apart. */
export function buildRoomParts(layout: GalleryDefinition, room: RoomDefinition): GeometryPart[] {
  const [x, y, z] = room.center
  const { width, height, length } = room
  const t = WALL_THICKNESS
  const parts = [
    part(`${room.id}-floor`, 'floor', [x, y - t / 2, z], [width, t, length]),
    part(`${room.id}-ceiling`, 'ceiling', [x, y + height + t / 2, z], [width, t, length]),
  ]
  for (const side of ['left', 'right', 'back', 'front'] as const) {
    const onX = side === 'left' || side === 'right'
    const positive = side === 'right' || side === 'front'
    const wall = (onX ? x : z) + ((positive ? 1 : -1) * (onX ? width : length)) / 2
    const span = onX ? length : width
    const center = (offset: number, elevation: number): Position3 =>
      onX ? [wall, elevation, z + offset] : [x + offset, elevation, wall]
    const size = (w: number, h: number): Position3 => (onX ? [t, h, w] : [w, h, t])
    const doors = layout.passages.filter((passage) => {
      if (passage.fromRoomId !== room.id && passage.toRoomId !== room.id) return false
      const bounds = passageBounds(layout, passage)
      return (passage.fromRoomId === room.id ? bounds.fromSide : bounds.toSide) === side
    })
    if (doors.length > 1) throw new Error(`Multiple doors on ${room.id} ${side}`)
    const door = doors[0]
    if (!door) {
      parts.push(part(`${room.id}-${side}`, 'wall', center(0, y + height / 2), size(span, height)))
      continue
    }
    const sideWidth = (span - door.width) / 2
    const sideOffset = (span + door.width) / 4
    parts.push(
      part(
        `${room.id}-${side}-a`,
        'wall',
        center(-sideOffset, y + height / 2),
        size(sideWidth, height),
      ),
      part(
        `${room.id}-${side}-b`,
        'wall',
        center(sideOffset, y + height / 2),
        size(sideWidth, height),
      ),
      part(
        `${room.id}-${side}-lintel`,
        'lintel',
        center(0, y + (height + door.height) / 2),
        size(door.width, height - door.height),
      ),
    )
  }

  return parts
}

export function buildPassageParts(
  layout: GalleryDefinition,
  passage: PassageDefinition,
): GeometryPart[] {
  const bounds = passageBounds(layout, passage)
  const { y, endY, rise, steps, length, axis } = bounds
  const { width, height } = passage
  const t = WALL_THICKNESS
  const bottom = Math.min(y, endY)
  const top = Math.max(y, endY)
  const sideHeight = top - bottom + height
  const size = (crossWidth: number, h: number, depth: number): Position3 =>
    axis === 'x' ? [depth, h, crossWidth] : [crossWidth, h, depth]
  // Ascending steps meet the upper doorway; descending steps mirror their geometry.
  const floors =
    steps > 0
      ? Array.from({ length: steps }, (_, index) => {
          const tread = length / steps
          const stepTop = y + rise * ((index + (rise > 0 ? 1 : 0)) / steps)
          const stepHeight = stepTop - (bottom - t)
          return part(
            `${passage.id}-step-${index + 1}`,
            'floor',
            passagePoint(bounds, tread * (index + 0.5), bottom - t + stepHeight / 2),
            size(width + 2 * t, stepHeight, tread + 0.02),
          )
        })
      : [
          part(
            `${passage.id}-floor`,
            'floor',
            passagePoint(bounds, length / 2, y - t / 2),
            size(width + 2 * t, t, length + t),
          ),
        ]
  return [
    ...floors,
    part(
      `${passage.id}-ceiling`,
      'ceiling',
      passagePoint(bounds, length / 2, top + height + t / 2),
      size(width + 2 * t, t, length + t),
    ),
    ...[-1, 1].map((side, i) =>
      part(
        `${passage.id}-side-${i}`,
        'wall',
        passagePoint(bounds, length / 2, bottom + sideHeight / 2, (side * (width + t)) / 2),
        size(t, sideHeight, length + t),
      ),
    ),
  ]
}

export function buildGalleryParts(layout: GalleryDefinition): GeometryPart[] {
  return [
    ...layout.rooms.flatMap((room) => buildRoomParts(layout, room)),
    ...layout.passages.flatMap((passage) => buildPassageParts(layout, passage)),
  ]
}

export function locateGalleryPosition(
  layout: GalleryDefinition,
  position: Position3,
): GalleryLocation | null {
  const [x, y, z] = position
  for (const room of layout.rooms) {
    if (
      y >= room.center[1] - 0.05 &&
      y <= room.center[1] + room.height &&
      Math.abs(x - room.center[0]) <= room.width / 2 &&
      Math.abs(z - room.center[2]) <= room.length / 2
    ) {
      return { kind: 'room', roomId: room.id }
    }
  }
  for (const passage of layout.passages) {
    const bounds = passageBounds(layout, passage)
    const longitudinal = bounds.axis === 'x' ? x : z
    const cross = bounds.axis === 'x' ? z : x
    const distance = (longitudinal - bounds.start) * bounds.direction
    if (
      y >= Math.min(bounds.y, bounds.endY) - 0.05 &&
      y <= Math.max(bounds.y, bounds.endY) + passage.height &&
      Math.abs(cross - bounds.cross) <= passage.width / 2 &&
      distance >= 0 &&
      distance <= bounds.length
    ) {
      return { kind: 'passage', passageId: passage.id }
    }
  }
  return null
}

export function locationKey(location: GalleryLocation): string {
  return location.kind === 'room' ? `room:${location.roomId}` : `passage:${location.passageId}`
}

/** Keep current and neighbouring artworks; while in a passage, keep both endpoints. */
export function getMountedRoomIds(layout: GalleryDefinition, location: GalleryLocation): string[] {
  const ids = new Set<string>()
  if (location.kind === 'room') {
    ids.add(location.roomId)
    for (const passage of layout.passages) {
      if (passage.fromRoomId === location.roomId) ids.add(passage.toRoomId)
      if (passage.toRoomId === location.roomId) ids.add(passage.fromRoomId)
    }
  } else {
    const passage = layout.passages.find((entry) => entry.id === location.passageId)
    if (passage) {
      ids.add(passage.fromRoomId)
      ids.add(passage.toRoomId)
    }
  }
  return layout.rooms.filter((room) => ids.has(room.id)).map((room) => room.id)
}

/** Placement is room-local, allowing geometry to move without rewriting artwork metadata. */
export function placeArtworkOnWall(
  layout: GalleryDefinition,
  roomId: string,
  side: 'left' | 'right',
  z: number,
): ArtworkPlacement {
  const room = findRoom(layout, roomId)
  const direction = side === 'left' ? -1 : 1
  return {
    roomId,
    position: [direction * (room.width / 2 - 0.18), 2.35, z],
    rotation: [0, (-direction * Math.PI) / 2, 0],
    scale: 1,
  }
}
