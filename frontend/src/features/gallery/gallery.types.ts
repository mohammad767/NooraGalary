export type Position3 = [number, number, number]

export interface RoomDefinition {
  finish?: { floor: string; wall: string; ceiling: string; light: string }
  id: string
  number: string
  title: string
  center: Position3
  width: number
  length: number
  height: number
  theme: { floor: string; wall: string; ceiling: string; light: string }
}

/** Phase 6 uses straight axis-aligned passages in either direction. The domain keeps explicit endpoints. */
export interface PassageDefinition {
  id: string
  fromRoomId: string
  toRoomId: string
  width: number
  height: number
  steps?: number
}

export interface GalleryDefinition {
  id: string
  title: string
  spawnRoomId: string
  spawnLocalXZ: [number, number]
  spawnYaw: number
  rooms: RoomDefinition[]
  passages: PassageDefinition[]
}

export type GalleryLocation =
  { kind: 'room'; roomId: string } | { kind: 'passage'; passageId: string }

export interface GeometryPart {
  id: string
  center: Position3
  size: Position3
  kind: 'floor' | 'ceiling' | 'wall' | 'lintel'
}
