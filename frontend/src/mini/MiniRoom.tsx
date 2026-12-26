import { useEffect, useMemo, useContext, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  Quaternion,
  Vector3,
  CylinderGeometry,
  CircleGeometry,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type PerspectiveCamera,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { X, Z, H, bench, door, shell } from './layout'
import { finish, shade, OakContext } from './finishes'
import InstancedBoxes from '../scenes/objects/InstancedBoxes'
import type { BoxTransform } from '../scenes/utils/boxBatches'
import type { Position3 } from '../features/gallery/gallery.types'

const box = (center: Position3, size: Position3): BoxTransform => ({ center, size })
const rail = 1.99,
  sw = 1.62,
  sl = 2.95
const sides = [-1, 1]
const trim = sides
  .flatMap((s) => [
    box([s * (X - 0.012), 0.04, 0], [0.024, 0.08, 2 * Z]),
    box([s * (X - 0.022), H - 0.036, 0], [0.044, 0.072, 2 * Z]),
    box([0, H - 0.036, s * (Z - 0.022)], [2 * X, 0.072, 0.044]),
    box([(s * (X + door.width / 2)) / 2, 0.04, Z - 0.012], [X - door.width / 2, 0.08, 0.024]),
  ])
  .concat(box([0, 0.04, -Z + 0.012], [2 * X, 0.08, 0.024]))
const reveal = sides
  .map((s) =>
    box([s * (door.width / 2 + 0.026), door.height / 2, Z - 0.014], [0.052, door.height, 0.028]),
  )
  .concat(box([0, door.height + 0.026, Z - 0.014], [door.width + 0.104, 0.052, 0.028]))
const ceiling = sides.flatMap((s) => [
  box([(s * (X + sw)) / 2, H + 0.105, 0], [X - sw, 0.21, Z * 2]),
  box([0, H + 0.105, (s * (Z + sl)) / 2], [2 * sw, 0.21, Z - sl]),
])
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
const poses: Record<string, [Position3, Position3, number]> = {
  side: [[2.83, 1.58, -1.08], [-3, 1.78, -1.08], 54],
  detail: [[2.26, 1.65, -0.63], [-0.09, 1.71, -4], 57],
  low: [[-0.65, 0.69, 3.8], [0.08, 1.54, -2], 83],
  reverse: [[0, 1.58, -3.76], [0, 1.62, 4], 96],
}
function StudyCamera({ view }: { view: string }) {
  useFrame(({ camera }) => {
    const cam = camera as PerspectiveCamera
    if (view === 'plan') {
      cam.fov = 52
      cam.updateProjectionMatrix()
      cam.position.set(0, 14.7, 0.54)
      cam.rotation.set(-Math.PI / 2, 0, 0)
    } else if (Object.hasOwn(poses, view)) {
      const [position, target, fov] = poses[view]
      cam.position.set(...position)
      cam.lookAt(...target)
      cam.fov = fov
      cam.updateProjectionMatrix()
    }
    cam.updateMatrixWorld()
  }, -0.75)
  return null
}
// Use separate thresholds to avoid toggling resolution around a single frame rate.
function TouchResolution() {
  const sample = useRef({ elapsed: 0, frames: 0 })
  useFrame(({ viewport, setDpr }, dt) => {
    if (document.hidden || dt > 0.5) return
    const interval = sample.current
    interval.elapsed += dt
    interval.frames++
    if (interval.elapsed < 3) return
    const fps = interval.frames / interval.elapsed
    if (fps < 22 && viewport.dpr === 1) setDpr(0.8)
    else if (fps > 36 && viewport.dpr < 1) setDpr(1)
    sample.current = { elapsed: 0, frames: 0 }
  })
  return null
}
export default function MiniRoom({ adaptive }: { adaptive: boolean }) {
  const view = new URLSearchParams(location.search).get('study') ?? ''
  const plan = view === 'plan'
  const shared = useContext(OakContext)!
  const maps = useMemo(
    () => ({
      stone: finish('stone'),
      plaster: finish('plaster'),
      diffuser: finish('diffuser'),
    }),
    [],
  )
  const lamps = useMemo(
    () => ({
      stem: new CylinderGeometry(0.023, 0.023, 0.18, 10),
      housing: new CylinderGeometry(0.062, 0.062, 0.19, 20),
      lens: new CircleGeometry(0.051, 20),
      metal: new MeshStandardMaterial({ color: '#695f56' }),
      casing: new MeshStandardMaterial({ color: '#c7b9aa', metalness: 0.3 }),
      light: new MeshBasicMaterial({ color: '#fff9ee', toneMapped: false }),
    }),
    [],
  )
  const seat = useMemo(
    () => new RoundedBoxGeometry(bench.width, bench.top, bench.depth, 2, 0.009),
    [],
  )
  const leg = useMemo(
    () => new RoundedBoxGeometry(bench.height - bench.top, 0.085, bench.depth - 0.032, 1, 0.005),
    [],
  )
  useEffect(
    () => () => {
      Object.values(maps).forEach((t) => t.dispose())
      Object.values(lamps).forEach((resource) => resource.dispose())
      seat.dispose()
      leg.dispose()
    },
    [maps, seat, leg, lamps],
  )
  return (
    <>
      {adaptive && <TouchResolution />}
      {view && <StudyCamera view={view} />}
      <ambientLight intensity={2.43} />
      <directionalLight position={[1, 6, 2]} intensity={0.5} />
      <pointLight position={[0, H - 0.17, 0]} intensity={3.6} distance={7} />
      {shell
        .filter((p) => !plan || !['ceiling', 'lintel'].includes(p.kind))
        .map((p) => (
          <mesh key={p.id} position={p.center}>
            <boxGeometry args={p.size} />
            <meshStandardMaterial
              map={p.kind === 'floor' ? maps.stone : maps.plaster}
              roughness={p.kind === 'floor' ? 0.52 : 0.94}
              onBeforeCompile={shade}
            />
          </mesh>
        ))}
      {!plan && <InstancedBoxes roughness={0.95} boxes={reveal} color="#c7b9aa" />}
      <InstancedBoxes
        roughness={0.87}
        boxes={plan ? trim.filter((t) => t.center[1] < 1) : trim}
        color="#ded0bf"
      />
      {!plan && (
        <>
          <InstancedBoxes roughness={0.87} boxes={ceiling} color="#e5d8ca" />
          <mesh position={[0, H + 0.175, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <boxGeometry args={[sw * 2 + 0.01, sl * 2 + 0.01, 0.018]} />
            <meshBasicMaterial map={maps.diffuser} toneMapped={false} />
          </mesh>
          <InstancedBoxes roughness={0.87} boxes={tracks} color="#73695e" />
          {fixtures.map(({ pos, rotation }, i) => (
            <group position={pos} quaternion={rotation} key={i}>
              <mesh position={[0, 0.126, 0]} geometry={lamps.stem} material={lamps.metal} />
              <mesh geometry={lamps.housing} material={lamps.casing} />
              <mesh
                position={[0, -0.096, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                geometry={lamps.lens}
                material={lamps.light}
              />
            </group>
          ))}
        </>
      )}
      <mesh geometry={seat} position={[0, bench.height - bench.top / 2, 0]}>
        <meshStandardMaterial map={shared.wood} roughness={0.54} />
      </mesh>
      {sides.map((s) => (
        <mesh
          key={s}
          geometry={leg}
          position={[s * (bench.width / 2 - 0.078), (bench.height - bench.top) / 2, 0]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <meshStandardMaterial map={shared.wood} color="#ccae90" roughness={0.63} />
        </mesh>
      ))}
    </>
  )
}
