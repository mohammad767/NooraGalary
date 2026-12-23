import { memo } from 'react'
import type { GeometryPart, RoomDefinition } from '../../features/gallery/gallery.types'

export function GalleryPart({ part, color }: { part: GeometryPart; color: string }) {
  return (
    <mesh position={part.center} receiveShadow={part.kind === 'floor'}>
      <boxGeometry args={part.size} />
      <meshStandardMaterial color={color} roughness={0.86} />
    </mesh>
  )
}

function GalleryRoom({
  room,
  parts,
  lighting,
}: {
  room: RoomDefinition
  parts: GeometryPart[]
  lighting: boolean
}) {
  const [x, y, z] = room.center
  return (
    <group name={room.id}>
      {parts.map((part) => (
        <GalleryPart
          key={part.id}
          part={part}
          color={
            part.kind === 'floor'
              ? room.theme.floor
              : part.kind === 'ceiling'
                ? room.theme.ceiling
                : part.kind === 'lintel'
                  ? '#9e8b6d'
                  : room.theme.wall
          }
        />
      ))}
      {lighting && (
        <>
          <pointLight
            position={[x, y + room.height - 0.7, z]}
            color={room.theme.light}
            intensity={12}
            distance={16}
          />
        </>
      )}
    </group>
  )
}

export default memo(GalleryRoom)
