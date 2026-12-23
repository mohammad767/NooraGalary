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

export function passageBounds(layout: GalleryDefinition, passage: PassageDefinition) {
  const from = findRoom(layout, passage.fromRoomId)
  const to = findRoom(layout, passage.toRoomId)
  const startZ = from.center[2] + from.length / 2
  const endZ = to.center[2] - to.length / 2
  const rise = to.center[1] - from.center[1]
  const steps = passage.steps ?? 0
  if (
    from.center[0] !== to.center[0] ||
    rise < 0 ||
    (rise === 0 && steps !== 0) ||
    (rise > 0 &&
      (!Number.isInteger(steps) ||
        steps < 2 ||
        rise / steps > 0.25 ||
        (endZ - startZ) / steps < 0.65)) ||
    endZ <= startZ ||
    passage.width <= 0 ||
    passage.width >= Math.min(from.width, to.width) ||
    passage.height <= 0 ||
    passage.height >= Math.min(from.height, to.height)
  ) {
    throw new Error(`Invalid aligned passage: ${passage.id}`)
  }
  return {
    x: from.center[0],
    y: from.center[1],
    endY: to.center[1],
    rise,
    steps,
    startZ,
    endZ,
    length: endZ - startZ,
    centerZ: (startZ + endZ) / 2,
  }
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
    part(`${room.id}-left`, 'wall', [x - width / 2, y + height / 2, z], [t, height, length]),
    part(`${room.id}-right`, 'wall', [x + width / 2, y + height / 2, z], [t, height, length]),
  ]
  for (const end of ['back', 'front'] as const) {
    const wallZ = z + (end === 'front' ? length / 2 : -length / 2)
    const door = layout.passages.find((passage) =>
      end === 'front' ? passage.fromRoomId === room.id : passage.toRoomId === room.id,
    )
    if (!door) {
      parts.push(part(`${room.id}-${end}`, 'wall', [x, y + height / 2, wallZ], [width, height, t]))
      continue
    }
    const sideWidth = (width - door.width) / 2
    const sideOffset = (width + door.width) / 4
    parts.push(
      part(
        `${room.id}-${end}-left`,
        'wall',
        [x - sideOffset, y + height / 2, wallZ],
        [sideWidth, height, t],
      ),
      part(
        `${room.id}-${end}-right`,
        'wall',
        [x + sideOffset, y + height / 2, wallZ],
        [sideWidth, height, t],
      ),
      part(
        `${room.id}-${end}-lintel`,
        'lintel',
        [x, y + (height + door.height) / 2, wallZ],
        [door.width, height - door.height, t],
      ),
    )
  }
  return parts
}

export function buildPassageParts(
  layout: GalleryDefinition,
  passage: PassageDefinition,
): GeometryPart[] {
  const { x, y, endY, rise, steps, startZ, centerZ, length } = passageBounds(layout, passage)
  const { width, height } = passage
  const t = WALL_THICKNESS
  const sideHeight = rise + height
  // The staircase is made of solid treads/riser boxes from their base to the walkable surface,
  // with small overlaps at the thresholds. Visual geometry and the fixed colliders are identical.
  const floors =
    steps > 0
      ? Array.from({ length: steps }, (_, index) => {
          const tread = length / steps
          const stepTop = y + rise * ((index + 1) / steps)
          const stepHeight = stepTop - (y - t)
          return part(
            `${passage.id}-step-${index + 1}`,
            'floor',
            [x, y - t + stepHeight / 2, startZ + tread * (index + 0.5)],
            [width + 2 * t, stepHeight, tread + 0.02],
          )
        })
      : [
          part(
            `${passage.id}-floor`,
            'floor',
            [x, y - t / 2, centerZ],
            [width + 2 * t, t, length + t],
          ),
        ]
  return [
    ...floors,
    part(
      `${passage.id}-ceiling`,
      'ceiling',
      [x, endY + height + t / 2, centerZ],
      [width + 2 * t, t, length + t],
    ),
    part(
      `${passage.id}-left`,
      'wall',
      [x - (width + t) / 2, y + sideHeight / 2, centerZ],
      [t, sideHeight, length + t],
    ),
    part(
      `${passage.id}-right`,
      'wall',
      [x + (width + t) / 2, y + sideHeight / 2, centerZ],
      [t, sideHeight, length + t],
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
    if (
      y >= bounds.y - 0.05 &&
      y <= bounds.endY + passage.height &&
      Math.abs(x - bounds.x) <= passage.width / 2 &&
      z >= bounds.startZ &&
      z <= bounds.endZ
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
