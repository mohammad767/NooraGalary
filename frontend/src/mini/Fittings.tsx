import { useLayoutEffect, useRef, type ReactNode } from 'react'
import type { InstancedMesh, Matrix4 } from 'three'

/** One shared geometry and material per set of fixed fittings. */
export default function Fittings({
  transforms,
  children,
}: {
  transforms: Matrix4[]
  children: ReactNode
}) {
  const ref = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current!
    transforms.forEach((transform, i) => mesh.setMatrixAt(i, transform))
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [transforms])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, transforms.length]}>
      {children}
    </instancedMesh>
  )
}
