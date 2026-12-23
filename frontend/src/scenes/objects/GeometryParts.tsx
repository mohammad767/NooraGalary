import { memo, useMemo } from 'react'
import type { GeometryPart } from '../../features/gallery/gallery.types'
import type { RenderStrategy } from '../../features/benchmark/renderStrategy'
import { groupGeometryParts } from '../utils/boxBatches'
import InstancedBoxes from './InstancedBoxes'

function GeometryParts({
  parts,
  getColor,
  strategy,
}: {
  parts: GeometryPart[]
  getColor: (part: GeometryPart) => string
  strategy: RenderStrategy
}) {
  const batches = useMemo(
    () => (strategy === 'optimized' ? groupGeometryParts(parts, getColor) : []),
    [parts, getColor, strategy],
  )

  if (strategy === 'baseline') {
    return parts.map((part) => (
      <mesh key={part.id} position={part.center} receiveShadow={part.kind === 'floor'}>
        <boxGeometry args={part.size} />
        <meshStandardMaterial color={getColor(part)} roughness={0.86} />
      </mesh>
    ))
  }
  return batches.map((batch) => (
    <InstancedBoxes
      key={JSON.stringify([batch.color, batch.receiveShadow])}
      boxes={batch.boxes}
      color={batch.color}
      receiveShadow={batch.receiveShadow}
      roughness={0.86}
    />
  ))
}

export default memo(GeometryParts)
