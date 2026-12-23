import type { GeometryPart, Position3 } from '../../features/gallery/gallery.types'

export interface BoxTransform {
  center: Position3
  size: Position3
}

export interface BoxBatch {
  color: string
  receiveShadow: boolean
  boxes: BoxTransform[]
}

/** One draw call per material/shadow group within a room or passage, not one global mesh. */
export function groupGeometryParts(
  parts: GeometryPart[],
  getColor: (part: GeometryPart) => string,
): BoxBatch[] {
  const batches = new Map<string, BoxBatch>()
  for (const part of parts) {
    const color = getColor(part)
    const receiveShadow = part.kind === 'floor'
    const key = JSON.stringify([color, receiveShadow])
    const batch = batches.get(key) ?? { color, receiveShadow, boxes: [] }
    batch.boxes.push({ center: part.center, size: part.size })
    batches.set(key, batch)
  }
  return [...batches.values()]
}

/** Exact legacy frame bar dimensions and positions; both render paths use these. */
export function createFrameBars(imageWidth: number, imageHeight: number): BoxTransform[] {
  const border = 0.075
  const depth = 0.07
  const z = 0.025
  const outerWidth = imageWidth + border * 2
  return [
    { center: [0, imageHeight / 2 + border / 2, z], size: [outerWidth, border, depth] },
    { center: [0, -imageHeight / 2 - border / 2, z], size: [outerWidth, border, depth] },
    { center: [-imageWidth / 2 - border / 2, 0, z], size: [border, imageHeight, depth] },
    { center: [imageWidth / 2 + border / 2, 0, z], size: [border, imageHeight, depth] },
  ]
}
