import { useEffect, useLayoutEffect, useMemo, type ReactNode, useRef } from 'react'
import { useFrame, extend } from '@react-three/fiber'
import { type PerspectiveCamera, type BoxGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { X, Z, H, bench, door, shell, colliders } from './layout'
import { fittings, FrameContext, type Interior } from './finishes'
import InstancedBoxes from '../scenes/objects/InstancedBoxes'
import type { BoxTransform } from '../scenes/utils/boxBatches'
import type { Position3 } from '../features/gallery/gallery.types'

import GalleryRoomColliders from '../scenes/objects/GalleryRoomColliders'
import { lighting } from './lighting'

const RoundedBox = extend(RoundedBoxGeometry)
const box = (center: Position3, size: Position3): BoxTransform => ({ center, size })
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
const poses: Record<string, [Position3, Position3, number]> = {
  side: [[1.96, 1.58, -1.17], [-3, 1.78, -1.17], 47],
  detail: [[2.26, 1.65, -0.63], [-0.09, 1.71, -4], 57],
  low: [[-0.78, 0.61, 3.88], [0.08, 1.54, -2], 76],
  reverse: [[0, 1.58, -3.76], [0, 1.62, 4], 87],
}
function StudyCamera({ view }: { view: string }) {
  useFrame(({ camera }) => {
    const cam = camera as PerspectiveCamera
    if (view === 'plan') {
      cam.fov = 48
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

// Align the cut panels on the entry wall and the floor across the threshold.
function ShellBox({ part }: { part: (typeof shell)[number] }) {
  const ref = useRef<BoxGeometry>(null)
  useLayoutEffect(() => {
    const {
      attributes: { position, uv },
    } = ref.current!
    if (part.id.startsWith('side')) return
    const floor = part.kind === 'floor' || part.kind === 'ceiling'
    const reveal = part.id.startsWith('reveal')
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i) + part.center[0]
      const y = position.getY(i) + part.center[1]
      const z = position.getZ(i) + part.center[2]
      uv.setXY(i, reveal ? (z - Z) / (2 * X) : x / (2 * X) + 0.5, floor ? 0.5 - z / (2 * Z) : y / H)
    }
    uv.needsUpdate = true
  }, [part])
  return <boxGeometry ref={ref} args={part.size} />
}
export function InteriorRoom({
  create,
  occupied,
  ceiling: Ceiling,
  children,
  adaptive,
  trimDetails: TrimDetails,
}: {
  trimDetails?: React.ComponentType<{ interior: Interior }>
  occupied: string[]
  create: () => Interior
  ceiling: React.ComponentType<{ interior: Interior }>
  children: ReactNode
  adaptive: boolean
}) {
  const view = import.meta.env.DEV ? (new URLSearchParams(location.search).get('study') ?? '') : ''
  const plan = view === 'plan'
  const interior = useMemo(() => create(), [create])
  const { maps, light, cushion = 0 } = interior
  const top = bench.top + cushion * 0.72
  const shared = useMemo(() => fittings(interior), [interior])
  const parts = useMemo(
    () => [
      ...colliders.filter((p) => !p.id.startsWith('frame-') || occupied.includes(p.id.slice(6))),
      ...(interior.details ?? []),
    ],
    [interior, occupied],
  )
  const floorShader = useMemo(() => lighting(light, true, top, occupied), [light, top, occupied])
  const wallShader = useMemo(() => lighting(light, false), [light])
  useEffect(
    () => () => {
      Object.values(maps).forEach((t) => t.dispose())
      Object.values(shared).forEach((t) => t.dispose())
    },
    [maps, shared],
  )
  return (
    <FrameContext.Provider value={shared}>
      <GalleryRoomColliders parts={parts} />
      {children}
      {adaptive && <TouchResolution />}
      {view && <StudyCamera view={view} />}
      <ambientLight intensity={interior.ambient} />
      <directionalLight position={[1, 6, 2]} intensity={interior.sun} />
      {interior.center > 0 && (
        <pointLight position={[0, H - 0.17, 0]} intensity={interior.center} distance={7} />
      )}
      {shell
        .filter((p) => !plan || !['ceiling', 'lintel'].includes(p.kind))
        .map((p) => {
          const floor = p.kind === 'floor'
          const wall = p.id.startsWith('side') && maps.side ? maps.side : maps.wall
          return (
            <mesh key={p.id} position={p.center} renderOrder={1}>
              <ShellBox part={p} />
              <meshStandardMaterial
                map={floor ? maps.floor : wall}
                normalMap={p.id.startsWith('side') ? maps.relief : undefined}
                roughness={floor ? interior.roughness : 0.92}
                onBeforeCompile={floor ? floorShader : wallShader}
                customProgramCacheKey={() =>
                  create.name + (floor ? 'mini-floor' + occupied.join(',') : 'mini-wall')
                }
              />
            </mesh>
          )
        })}
      {!plan && <InstancedBoxes roughness={0.95} boxes={reveal} color={interior.jamb} />}
      <InstancedBoxes
        roughness={0.87}
        boxes={plan ? trim.filter((t) => t.center[1] < 1) : trim}
        color={interior.trim}
      />
      {TrimDetails && <TrimDetails interior={interior} />}
      {!plan && <Ceiling interior={interior} />}
      <mesh position={[0, bench.height - top / 2 - cushion * 0.5, 0]}>
        <RoundedBox args={[bench.width, top - cushion, bench.depth, 2, 0.009]} />
        <meshStandardMaterial map={shared.timber} roughness={0.54} />
      </mesh>
      {cushion > 0 && (
        <mesh position={[0, bench.height - cushion / 2, 0]}>
          <RoundedBox args={[bench.width, cushion, bench.depth, 4, 0.034]} />
          <meshStandardMaterial map={maps.fabric} roughness={0.94} />
        </mesh>
      )}
      {sides.map((s) => (
        <mesh
          key={s}
          position={[s * (bench.width / 2 - 0.078), (bench.height - top) / 2, 0]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <RoundedBox args={[bench.height - top, 0.094, bench.depth - 0.028, 2, 0.006]} />
          <meshStandardMaterial map={shared.timber} color="#d5bfa7" roughness={0.63} />
        </mesh>
      ))}
    </FrameContext.Provider>
  )
}
