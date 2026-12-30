import raw from './mini-v1.json' with { type: 'json' }
import type { Position3 } from '../features/gallery/gallery.types.ts'

export interface Slot {
  id: string
  roomId: string
  wall: 'front' | 'left' | 'right'
  order: number
  position: Position3
  rotation: Position3
  width: number
  height: number
}
export type MiniDefinition = Omit<typeof raw, 'slots'> & { slots: Slot[] }
export const definition = raw as MiniDefinition

export function validateSlots(layout: MiniDefinition) {
  const { room, slots } = layout
  const ids = new Set<string>(),
    orders = new Set<number>()
  if (![room.width, room.height, room.length].every((v) => Number.isFinite(v) && v > 0))
    throw new Error('Invalid Mini room dimensions')
  for (const slot of slots) {
    const { id, roomId, wall, order, position, rotation, width, height } = slot
    if (
      !definition.slots.some((s) => s.id === id && s.wall === wall) ||
      !/^[a-z][a-z0-9-]*$/.test(id) ||
      roomId !== room.id ||
      ids.has(id) ||
      !['front', 'left', 'right'].includes(wall)
    )
      throw new Error('Unknown or duplicate slot, wall or room: ' + id)
    if (!Number.isSafeInteger(order) || order < 1 || orders.has(order))
      throw new Error('Invalid or duplicate display order')
    if (
      position.length !== 3 ||
      rotation.length !== 3 ||
      ![...position, ...rotation, width, height].every(Number.isFinite) ||
      width <= 0 ||
      height <= 0
    )
      throw new Error('Invalid slot dimensions: ' + id)
    const [x, y, z] = position
    const front = wall === 'front'
    const sign = wall === 'left' ? -1 : 1
    const normal = front ? z + room.length / 2 - 0.02 : x - sign * (room.width / 2 - 0.02)
    const along = front ? x : z
    if (
      Math.abs(normal) > 1e-6 ||
      Math.abs(along) + width / 2 + 0.032 > (front ? room.width : room.length) / 2 ||
      y - height / 2 - 0.032 < 0 ||
      y + height / 2 + 0.032 > room.height
    )
      throw new Error('Slot outside wall: ' + id)
    if (
      rotation[0] !== 0 ||
      rotation[2] !== 0 ||
      rotation[1] !== (front ? 0 : (-sign * Math.PI) / 2)
    )
      throw new Error('Invalid wall orientation: ' + id)
    for (const other of slots) {
      if (!ids.has(other.id) || other.wall !== wall) continue
      if (
        Math.abs(other.position[front ? 0 : 2] - along) < (width + other.width) / 2 + 0.064 &&
        Math.abs(other.position[1] - y) < (height + other.height) / 2 + 0.064
      )
        throw new Error('Overlapping slots: ' + id)
    }
    ids.add(id)
    orders.add(order)
  }
  return ids.size
}

export const capacity = validateSlots(definition)
export const bySlot = Object.fromEntries(definition.slots.map((slot) => [slot.id, slot]))
export const nearZ = bySlot['left-near'].position[2]
export const farZ = bySlot['left-far'].position[2]
export function fitMount(width: number, height: number, aspect: number) {
  if (![width, height, aspect].every((v) => Number.isFinite(v) && v > 0))
    throw new Error('Invalid image or mount dimensions')
  const imageHeight = Math.min(height, width / aspect)
  return { imageHeight, imageWidth: imageHeight * aspect }
}
