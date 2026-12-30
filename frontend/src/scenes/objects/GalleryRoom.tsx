import { memo, useCallback } from 'react'
import GeometryParts from './GeometryParts'
import RoomFinish from './RoomFinish'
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
      {room.finish ? (
        parts.map((part) => {
          const material = room.finish![part.kind === 'lintel' ? 'wall' : part.kind]
          return <RoomFinish key={part.id} part={part} kind={material} color={getColor(part)} />
        })
      ) : (
        <GeometryParts parts={parts} getColor={getColor} strategy={strategy} />
      )}
      {lighting && (
        <>
          <pointLight
            position={[x, y + room.height - 0.7, z]}
            color={
              room.finish?.light === 'warm'
                ? '#ffdab1'
                : room.finish?.light === 'cool'
                  ? '#d3e6ff'
                  : room.theme.light
            }
            intensity={room.finish?.light === 'soft' ? 7 : 12}
            distance={16}
          />
        </>
      )}
    </group>
  )
}

export default memo(GalleryRoom)
