import { memo, useCallback } from 'react'
import GeometryParts from './GeometryParts'
import type { RenderStrategy } from '../../features/benchmark/renderStrategy'
import type { GeometryPart, RoomDefinition } from '../../features/gallery/gallery.types'

function GalleryRoom({
  room,
  parts,
  lighting,
  strategy,
}: {
  room: RoomDefinition
  parts: GeometryPart[]
  lighting: boolean
  strategy: RenderStrategy
}) {
  const [x, y, z] = room.center
  const getColor = useCallback(
    (part: GeometryPart) =>
      part.kind === 'floor'
        ? room.theme.floor
        : part.kind === 'ceiling'
          ? room.theme.ceiling
          : part.kind === 'lintel'
            ? '#9e8b6d'
            : room.theme.wall,
    [room.theme],
  )
  return (
    <group name={room.id}>
      <GeometryParts parts={parts} getColor={getColor} strategy={strategy} />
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
