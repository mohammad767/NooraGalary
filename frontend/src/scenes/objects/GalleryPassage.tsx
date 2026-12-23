import { memo } from 'react'
import { GalleryPart } from './GalleryRoom'
import type {
  GalleryDefinition,
  GeometryPart,
  PassageDefinition,
} from '../../features/gallery/gallery.types'
import { passageBounds } from '../../features/gallery/galleryLayout'

function GalleryPassage({
  layout,
  passage,
  parts,
}: {
  layout: GalleryDefinition
  passage: PassageDefinition
  parts: GeometryPart[]
}) {
  const { x, y, rise, centerZ, length } = passageBounds(layout, passage)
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
      {rise > 0 && (
        <pointLight
          position={[x, y + rise + passage.height - 0.3, centerZ + length / 4]}
          color="#ffdeb1"
          intensity={4}
          distance={8}
        />
      )}
      <pointLight
        position={[x, y + rise / 2 + passage.height - 0.2, centerZ]}
        color="#ffdeb1"
        intensity={5}
        distance={7}
      />
    </group>
  )
}

export default memo(GalleryPassage)
