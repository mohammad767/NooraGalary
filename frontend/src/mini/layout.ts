import type {
  GeometryPart,
  Position3,
  GalleryDefinition,
} from '../features/gallery/gallery.types.ts'

import { titles, type MiniId } from './samples.ts'
import { definition } from './definition.ts'
const { room } = definition
export function galleryFor(id: MiniId, layout = definition): GalleryDefinition {
  const title = titles[id]
  const hall = layout.room
  return {
    id,
    title,
    spawnRoomId: hall.id,
    spawnLocalXZ: [layout.spawn[0], layout.spawn[1]],
    spawnYaw: layout.yaw,
    rooms: [{ ...hall, center: [...hall.center] as Position3, theme: { ...hall.theme }, title }],
    passages: [],
  }
}
export const { bench, door, slots } = definition
export const X = room.width / 2,
  Z = room.length / 2,
  H = room.height
export const part = (
  id: string,
  center: Position3,
  size: Position3,
  kind: GeometryPart['kind'] = 'wall',
): GeometryPart => ({ id, center, size, kind })
const d = door.width / 2
export const shell = [
  part('ground', [0, -0.06, 0], [2 * X, 0.12, 2 * Z], 'floor'),
  part('end', [0, H / 2, -Z - 0.06], [2 * X, H, 0.12]),
  part('threshold', [0, -0.06, Z + door.depth / 2], [2 * d, 0.12, door.depth], 'floor'),
  part('recess', [0, door.height / 2, Z + door.depth + 0.06], [2 * d, door.height, 0.12]),
  part('soffit', [0, door.height + 0.06, Z + door.depth / 2], [2 * d, 0.12, door.depth], 'ceiling'),
  part('header', [0, (H + door.height) / 2, Z + 0.06], [2 * d, H - door.height, 0.12], 'lintel'),
  ...[-1, 1].flatMap((s) => [
    part('side' + s, [s * (X + 0.06), H / 2, 0], [0.12, H, 2 * Z]),
    part('entry' + s, [(s * (X + d)) / 2, H / 2, Z + 0.06], [X - d, H, 0.12]),
    part(
      'reveal' + s,
      [s * (d + 0.06), door.height / 2, Z + (door.depth + 0.12) / 2],
      [0.12, door.height, door.depth - 0.12],
    ),
  ]),
]
export const colliders = [
  ...slots.map(({ id, position: [x, y, z], width, height }) =>
    part(
      'frame-' + id,
      x ? [x - Math.sign(x) * 0.035, y, z] : [x, y, z + 0.035],
      x ? [0.11, height + 0.064, width + 0.064] : [width + 0.064, height + 0.064, 0.11],
    ),
  ),
  ...shell,
  part('roof', [0, H + 0.06, 0], [X * 2, 0.12, Z * 2], 'ceiling'),
  part('bench', [0, bench.height / 2, 0], [bench.width, bench.height, bench.depth]),
]
