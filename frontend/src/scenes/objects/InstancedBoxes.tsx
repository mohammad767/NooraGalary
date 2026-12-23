import { memo, useLayoutEffect, useRef } from 'react'
import { InstancedMesh, Matrix4 } from 'three'
import type { BoxTransform } from '../utils/boxBatches'

interface Props {
  boxes: BoxTransform[]
  color: string
  roughness: number
  metalness?: number
  receiveShadow?: boolean
}

/** A unit cube transformed to each authored box. The mesh remains frustum-culled as a batch. */
function InstancedBoxes({ boxes, color, roughness, metalness = 0, receiveShadow = false }: Props) {
  const ref = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const matrix = new Matrix4()
    boxes.forEach(({ center, size }, index) => {
      matrix.makeScale(...size)
      matrix.setPosition(...center)
      mesh.setMatrixAt(index, matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    // Recompute only when authored transforms change, not every frame.
    mesh.computeBoundingBox()
    mesh.computeBoundingSphere()
  }, [boxes])

  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, boxes.length]}
      receiveShadow={receiveShadow}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
    </instancedMesh>
  )
}

export default memo(InstancedBoxes)
