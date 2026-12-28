import { Quaternion, Vector3, Matrix4 } from 'three'
import { useLayoutEffect, useRef } from 'react'
import type { InstancedMesh } from 'three'
import { H } from './layout'
import InstancedBoxes from '../scenes/objects/InstancedBoxes'
import type { BoxTransform } from '../scenes/utils/boxBatches'
const rail = 1.99,
  sides = [-1, 1]
const box = (center: BoxTransform['center'], size: BoxTransform['size']) => ({ center, size })
const tracks = sides.map((s) => box([s * rail, H - 0.026, 0], [0.024, 0.034, 6.65]))
const fixtures = sides.flatMap((s) =>
  [-2.65, -1.45, 0.65, 2.52].map((z, i) => {
    const direction = new Vector3(i === 0 ? -s : s, -1.7, i === 0 ? -1.35 : -0.45).normalize()
    return {
      pos: new Vector3(s * rail, H - 0.105, z).addScaledVector(direction, 0.094),
      rotation: new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), direction),
    }
  }),
)

export default function Tracks({ dark = false }: { dark?: boolean }) {
  const stems = useRef<InstancedMesh>(null),
    housings = useRef<InstancedMesh>(null),
    lenses = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    for (const [mesh, offset] of [
      [stems.current!, 0.126],
      [housings.current!, 0],
      [lenses.current!, -0.096],
    ] as const) {
      fixtures.forEach(({ rotation, pos }, i) => {
        const m = new Matrix4()
          .makeRotationFromQuaternion(rotation)
          .setPosition(pos)
          .multiply(new Matrix4().makeTranslation(0, offset, 0))
        if (mesh === lenses.current) m.multiply(new Matrix4().makeRotationX(Math.PI / 2))
        mesh.setMatrixAt(i, m)
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }, [])
  const args: [undefined, undefined, number] = [undefined, undefined, fixtures.length]
  return (
    <>
      <InstancedBoxes roughness={0.75} boxes={tracks} color={dark ? '#171619' : '#73695e'} />
      <instancedMesh ref={stems} args={args}>
        <cylinderGeometry args={[0.023, 0.023, 0.18, 10]} />
        <meshStandardMaterial color={dark ? '#181715' : '#695f56'} />
      </instancedMesh>
      <instancedMesh ref={housings} args={args}>
        <cylinderGeometry args={[0.057, 0.057, 0.19, 20]} />
        <meshStandardMaterial color={dark ? '#242226' : '#e0d6ca'} metalness={0.28} />
      </instancedMesh>
      <instancedMesh ref={lenses} args={args}>
        <circleGeometry args={[0.048, 20]} />
        <meshBasicMaterial color="#fff9ee" toneMapped={false} />
      </instancedMesh>
    </>
  )
}
