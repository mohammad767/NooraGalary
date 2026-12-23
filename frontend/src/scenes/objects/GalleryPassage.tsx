import { memo } from 'react'
import GeometryParts from './GeometryParts'
import type { RenderStrategy } from '../../features/benchmark/renderStrategy'
import type {
  GalleryDefinition,
  GeometryPart,
  PassageDefinition,
} from '../../features/gallery/gallery.types'
import { passageBounds, passagePoint } from '../../features/gallery/galleryLayout'

const getColor = (part: GeometryPart) =>
  part.kind === 'floor' ? '#6e6250' : part.kind === 'ceiling' ? '#ddcdb3' : '#c5b092'

function GalleryPassage({
  layout,
  passage,
  parts,
  lighting,
  strategy,
}: {
  layout: GalleryDefinition
  passage: PassageDefinition
  parts: GeometryPart[]
  lighting: boolean
  strategy: RenderStrategy
}) {
  const bounds = passageBounds(layout, passage)
  const { y, rise, length, steps } = bounds
  const lightPositions = steps ? [0.25, 0.75] : [0.5]
  return (
    <group name={passage.id}>
      <GeometryParts parts={parts} getColor={getColor} strategy={strategy} />
      {lighting &&
        lightPositions.map((fraction) => (
          <pointLight
            key={fraction}
            position={passagePoint(
              bounds,
              length * fraction,
              y + rise * fraction + passage.height - 0.35,
            )}
            color={rise < 0 ? '#ffc990' : '#ffdeb1'}
            intensity={5}
            distance={8}
          />
        ))}
    </group>
  )
}

export default memo(GalleryPassage)
