import { memo } from 'react'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import type { GeometryPart, Position3 } from '../../features/gallery/gallery.types'

function GalleryRoomColliders({ parts }: { parts: GeometryPart[] }) {
  return (
    <RigidBody type="fixed" colliders={false}>
      {parts.map((part) => (
        <CuboidCollider
          key={part.id}
          position={part.center}
          args={part.size.map((side) => side / 2) as Position3}
        />
      ))}
    </RigidBody>
  )
}

export default memo(GalleryRoomColliders)
