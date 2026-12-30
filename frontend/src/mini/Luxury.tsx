import { nearZ, farZ } from './definition'
import Fittings from './Fittings'
import { Matrix4, Vector3 } from 'three'
import { useContext, useEffect, useMemo, type ReactNode } from 'react'
import { InteriorRoom } from './InteriorRoom'
import { FrameContext, random, surface, texture, type Interior } from './finishes'
import { X, Z, H, door, part } from './layout'
import type { BoxTransform } from '../scenes/utils/boxBatches'
import InstancedBoxes from '../scenes/objects/InstancedBoxes'
const sides = [-1, 1]
const box = (center: BoxTransform['center'], size: BoxTransform['size']) => ({ center, size })
const posts = sides.flatMap((s) => [
  ...[-Z + 0.15, -1.17 + s * 0.064, Z - 0.15].map((z) =>
    part('walnut-' + s + '-' + z, [s * (X - 0.04), H / 2, z], [0.08, H, 0.145]),
  ),
  ...sides.map((t) =>
    part('corner-' + s + '-' + t, [s * (X - 0.145), H / 2, t * (Z - 0.035)], [0.18, H, 0.07]),
  ),
  part(
    'jamb-' + s,
    [s * (door.width / 2 + 0.088), door.height / 2, Z - 0.058],
    [0.176, door.height, 0.116],
  ),
])
const lintel = part(
  'walnut-header',
  [0, door.height + 0.09, Z - 0.058],
  [door.width + 0.352, 0.18, 0.116],
  'lintel',
)
const brass = posts.flatMap(({ center: [x, y, z], size: [w, h, d] }) =>
  sides.map((s) =>
    w < d
      ? box([x - Math.sign(x) * 0.042, y, z + s * 0.061], [0.006, h, 0.009])
      : box([x + s * 0.073, y, z - Math.sign(z) * (d / 2 + 0.002)], [0.009, h, 0.006]),
  ),
)
const bezel = sides.flatMap((s) => [
  box([s * (X - 0.17), H - 0.11, 0], [0.34, 0.22, Z * 2]),
  box([0, H - 0.11, s * (Z - 0.17)], [X * 2 - 0.68, 0.22, 0.34]),
])
const coffers = (w: number, y: number) => [
  ...Array.from({ length: 6 }, (_, i) => box([(i - 2.5) * 1.064, y, 0], [w, 0.078, 7.36])),
  ...Array.from({ length: 8 }, (_, i) => box([0, y + 0.004, (i - 3.5) * 1.046], [5.34, 0.078, w])),
]
const rails = coffers(0.092, H - 0.105)
const molding = coffers(0.16, H - 0.048)
function travertine() {
  const c = surface(1536, 768, '#d3b798', 22)
  const rand = random()
  for (let n = 0; n < 5500; n++) {
    const x = rand() * 1800 - 360,
      y = rand() * 768
    c.fillStyle = rand() < 0.52 ? '#69391013' : '#fff3cf1c'
    c.fillRect(x, y, rand() ** 3 * 525 + 5, rand() ** 3 * 3 + 0.4)
  }
  for (let y = 0; y < 768; y += 192) {
    for (let x = 0; x < 1536; x += 384) {
      c.fillStyle = 'rgba(62,34,11,' + rand() * 0.05 + ')'
      c.fillRect(x, y, 384, 192)
      c.strokeStyle = '#764d353b'
      c.lineWidth = 1.4
      c.strokeRect(x, y, 384, 192)
      c.strokeStyle = '#ffefd37a'
      c.strokeRect(x + 1.6, y + 1.6, 381, 189)
    }
  }
  return texture(c)
}
function marble() {
  const c = surface(1024, 1024, '#b99b80', 20)
  const rand = random()
  for (let n = 0; n < 165; n++) {
    let x = rand() * 1150 - 90,
      y = rand() * 1024
    const angle = (rand() - 0.5) * Math.PI * 2
    c.beginPath()
    c.moveTo(x, y)
    for (let i = 0; i < 60; i++) {
      const a = angle + (rand() - 0.5) * 2.12
      x += Math.cos(a) * 5
      y += Math.sin(a) * 5
      c.lineTo(x, y)
    }
    c.strokeStyle = '#f9d7ac18'
    c.lineWidth = 4
    c.stroke()
    c.strokeStyle = n % 4 ? '#fff5d75a' : '#64340940'
    c.lineWidth = rand() + 0.35
    c.stroke()
  }
  for (let i = 0; i < 1024; i += 256) {
    c.fillStyle = '#5e382955'
    c.fillRect(i, 0, 1.3, 1024)
    c.fillRect(0, i, 1024, 1.3)
    c.fillStyle = '#fff3d56b'
    c.fillRect(i + 1, 0, 1, 1024)
    c.fillRect(0, i + 1, 1024, 1)
  }
  const floor = texture(c)
  floor.repeat.set(1.5, 2)
  return floor
}
function luxury(): Interior {
  const fabric = texture(surface(1024, 256, '#a18368', 74))
  return {
    maps: { wall: travertine(), floor: marble(), fabric },
    details: [...posts, lintel],
    light: {
      warmth: '1.,.69,.41',
      wash: 1.46,
      polish: 1.47,
      sky: 0,
      wallLight: `
 pool*=(.30+.77*smoothstep(2.,3.45,p.y))*exp(-u*u*5.);
 pool+=.28*exp(-abs(h-.29)*8.);
 if(p.z>5.54)pool=.46*exp(-9.6*(abs(p.x)-.48)*(abs(p.x)-.48)-abs(p.y-1.6));
 `,
      floorLight: `
 float lampOffset=mix(abs(hit.x)-1.24,min(nearWork,farWork),onSide);
 reflection+=vec3(.66,.38,.16)*exp(-lampOffset*lampOffset*9.-(dist-2.91)*(dist-2.91)*1.7)*front;
 float border=min(2.7-sky.x,3.7-sky.y);
 reflection+=vec3(.72,.39,.14)*exp(-abs(border)*6.);
 reflection*=1.-.54*exp(-abs(hit.y+1.17)*8.)*onSide;
 `,
    },
    ambient: 2.14,
    sun: 0.61,
    center: 0,
    trim: '#987258',
    jamb: '#5e341e',
    wood: '#874b29',
    frame: '#e5b467',
    roughness: 0.31,
    cushion: 0.104,
  }
}
const columns = posts.map(({ center, size: [w, h, d] }) =>
  new Matrix4()
    .makeRotationZ(Math.PI / 2)
    .scale(new Vector3(h, w, d))
    .setPosition(...center),
)
const sockets = sides.flatMap((s) =>
  [
    [s * 2.8, farZ],
    [s * 2.8, nearZ],
    [s * 1.24, -3.81],
    [s * 1.24, 3.81],
    [s * 2.8, 2.38],
  ].map(([x, z]) => new Matrix4().makeTranslation(x, H - 0.228, z)),
)
const lenses = sockets.map((m) =>
  m
    .clone()
    .multiply(new Matrix4().makeTranslation(0, -0.013, 0))
    .multiply(new Matrix4().makeRotationX(Math.PI / 2)),
)
function Accents() {
  const { timber } = useContext(FrameContext)!
  return (
    <>
      <Fittings transforms={columns}>
        <boxGeometry />
        <meshStandardMaterial map={timber} color="#caac91" roughness={0.59} />
      </Fittings>
      <InstancedBoxes boxes={brass} color="#e1ae65" metalness={0.38} roughness={0.43} />
    </>
  )
}
function Ceiling() {
  const { timber } = useContext(FrameContext)!
  // Share the walnut pixel source and GPU upload, varying only the UV transform.
  const roof = useMemo(() => {
    const map = timber.clone()
    map.repeat.set(3, 5)
    return map
  }, [timber])
  useEffect(() => () => roof.dispose(), [roof])
  return (
    <>
      <Fittings transforms={sockets}>
        <cylinderGeometry args={[0.068, 0.068, 0.025, 20]} />
        <meshStandardMaterial color="#d5aa64" metalness={0.46} />
      </Fittings>
      <Fittings transforms={lenses}>
        <circleGeometry args={[0.048, 20]} />
        <meshBasicMaterial color="#fff4d0" toneMapped={false} />
      </Fittings>
      <mesh renderOrder={2} position={[0, H + 0.05, 0]}>
        <boxGeometry args={[6, 0.1, 8]} />
        <meshStandardMaterial map={roof} color="#a59196" />
      </mesh>
      <InstancedBoxes boxes={bezel} roughness={0.6} color="#92542c" />
      <InstancedBoxes boxes={rails} roughness={0.62} color="#945d36" />
      <InstancedBoxes boxes={molding} roughness={0.68} color="#5e3017" />
      <InstancedBoxes boxes={[lintel]} roughness={0.63} color="#65341c" />
      {sides.map((s) => (
        <group key={s}>
          <mesh position={[s * 2.7, H - 0.221, 0]}>
            <boxGeometry args={[0.046, 0.012, 7.44]} />
            <meshBasicMaterial color="#ffca79" toneMapped={false} />
          </mesh>
          <mesh position={[0, H - 0.222, s * 3.7]}>
            <boxGeometry args={[5.4, 0.012, 0.046]} />
            <meshBasicMaterial color="#ffca79" toneMapped={false} />
          </mesh>
        </group>
      ))}
    </>
  )
}
export default function Luxury(props: {
  children: ReactNode
  occupied: string[]
  adaptive: boolean
}) {
  return <InteriorRoom {...props} create={luxury} ceiling={Ceiling} trimDetails={Accents} />
}
