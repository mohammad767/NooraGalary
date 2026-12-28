import type {
  GeometryPart,
  Position3,
  GalleryDefinition,
} from '../features/gallery/gallery.types.ts'

import { titles, type MiniId } from './samples.ts'
const room = {
  number: '1',
  center: [0, 0, 0] as Position3,
  width: 6,
  length: 8,
  height: 3.7,
  theme: { wall: '#f6efe8', floor: '#dfd1c5', ceiling: '#eee6db', light: '#fff7ed' },
}
export function galleryFor(id: MiniId): GalleryDefinition {
  const title = titles[id]
  return {
    id,
    title,
    spawnRoomId: id,
    spawnLocalXZ: [0, 3.98],
    spawnYaw: 0,
    rooms: [{ ...room, center: [...room.center], theme: { ...room.theme }, id, title }],
    passages: [],
  }
}
export const bench = { width: 2.1, depth: 0.48, height: 0.45, top: 0.095, eye: 1.2 }
export const door = { width: 1.86, height: 2.55, depth: 1.55 }
export const X = room.width / 2,
  Z = room.length / 2,
  H = room.height
const side = (sign: number, z: number) => ({
  position: [sign * (X - 0.02), 1.72, z] as Position3,
  rotation: [0, (-sign * Math.PI) / 2, 0] as Position3,
  width: 2.01,
  height: 1.34,
})
export const slots = [
  {
    position: [0, 1.75, -Z + 0.02] as Position3,
    rotation: [0, 0, 0] as Position3,
    width: 4.22,
    height: 2.11,
  },
  side(-1, 0.08),
  side(-1, -2.42),
  side(1, 0.08),
  side(1, -2.42),
]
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
  ...slots.map(({ position: [x, y, z], width, height }, i) =>
    part(
      'frame-' + i,
      x ? [x - Math.sign(x) * 0.035, y, z] : [x, y, z + 0.035],
      x ? [0.11, height + 0.064, width + 0.064] : [width + 0.064, height + 0.064, 0.11],
    ),
  ),
  ...shell,
  part('roof', [0, H + 0.06, 0], [X * 2, 0.12, Z * 2], 'ceiling'),
  part('bench', [0, bench.height / 2, 0], [bench.width, bench.height, bench.depth]),
]
