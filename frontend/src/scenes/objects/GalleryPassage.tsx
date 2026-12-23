import { memo } from 'react'
import { GalleryPart } from './GalleryRoom'
import type {
  GalleryDefinition,
  GeometryPart,
  PassageDefinition,
} from '../../features/gallery/gallery.types'
import { passageBounds, passagePoint } from '../../features/gallery/galleryLayout'

function GalleryPassage({
  layout,
  passage,
  parts,
  lighting,
}: {
  layout: GalleryDefinition
  passage: PassageDefinition
  parts: GeometryPart[]
  lighting: boolean
}) {
  const bounds = passageBounds(layout, passage)
  const { y, rise, length, steps } = bounds
  const lightPositions = steps ? [0.25, 0.75] : [0.5]
  return (
    <group name={passage.id}>
      {parts.map((part) => (
        <GalleryPart
          key={part.id}
          part={part}
          color={
            part.kind === 'floor' ? '#6e6250' : part.kind === 'ceiling' ? '#ddcdb3' : '#c5b092'
          }
        />
      ))}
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
