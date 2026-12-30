import type { ReactNode } from 'react'
import Fittings from './Fittings'
import { CanvasTexture, Matrix4 } from 'three'
import { InteriorRoom } from './InteriorRoom'
import { canvas, random, surface, texture, type Interior } from './finishes'
import { X, Z, H } from './layout'
import type { BoxTransform } from '../scenes/utils/boxBatches'
import InstancedBoxes from '../scenes/objects/InstancedBoxes'
import { nearZ, farZ } from './definition'
import Tracks from './Tracks'

const box = (center: BoxTransform['center'], size: BoxTransform['size']) => ({ center, size })
const sides = [-1, 1]
const rows = (n: number, step: number) =>
  Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step)
const bands = rows(8, 0.99).map((y) => new Matrix4().makeTranslation(0, y, 0))
const steel = [
  ...sides.flatMap((s) => [
    box([s * 1.52, H - 0.026, 0], [0.12, 0.24, 8]),
    box([s * 2.88, H - 0.024, 0], [0.18, 0.19, 8]),
    ...rows(23, 0.35).map((z) => box([s * 2.25, H - 0.008, z], [1.44, 0.09, 0.052])),
  ]),
  ...rows(5, 1.94).map((z) => box([0, H - 0.145, z], [6, 0.16, 0.069])),
  ...rows(5, 1.94).map((z) => box([0, H - 0.225, z], [6, 0.025, 0.165])),
  ...rows(5, 0.61).map((x) => box([x, H + 0.113, 0], [0.038, 0.052, 8])),
  ...rows(11, 0.78).map((z) => box([0, H + 0.101, z], [3, 0.044, 0.035])),
]
const panels = sides.map((s) => box([s * 2.25, H + 0.08, 0], [1.5, 0.1, 8]))

function brickwork() {
  // One full 8 m elevation. Approximately 22 x 7 cm stretcher bonds.
  const c = surface(2048, 960, '#b1a395', 48)
  const relief = canvas(2048, 960)
  relief.fillStyle = '#8080ff'
  relief.fillRect(0, 0, 2048, 960)
  const rand = random()
  const tones = [
    '#9c5034',
    '#b66a44',
    '#9b5130',
    '#954629',
    '#80422d',
    '#97513a',
    '#ae6145',
    '#c1825a',
  ]
  for (let y = 0; y < 48; y++) {
    for (let x = -1; x < 37; x++) {
      const u = (x + (y % 2) * 0.5) * 57 + rand() * 1.25
      const v = y * 20 + rand() * 0.9
      const w = 53 + rand() * 2,
        h = 16.5 + rand()
      c.fillStyle = tones[Math.floor(rand() * tones.length)]
      c.fillRect(u, v, w, h)
      c.fillStyle = '#4c231986'
      c.fillRect(u, v, w, 1.3)
      c.fillStyle = '#fad3a26b'
      c.fillRect(u, v + h - 1.25, w, 1.25)
      for (let i = 0; i < 8; i++) {
        c.fillStyle = rand() < 0.52 ? '#39181030' : '#f9d5a530'
        c.fillRect(u + rand() * (w - 11), v + rand() * (h - 5), rand() * 11, rand() * 4)
      }
      // Encode the four sloping edges directly as tangent-space normals.
      // This avoids computing derivatives from three height samples per fragment.
      relief.fillStyle = '#80b6f3'
      relief.fillRect(u, v, w, 1.5)
      relief.fillStyle = '#804af3'
      relief.fillRect(u, v + h - 1.5, w, 1.5)
      relief.fillStyle = '#4a80f3'
      relief.fillRect(u, v, 1.5, h)
      relief.fillStyle = '#b680f3'
      relief.fillRect(u + w - 1.5, v, 1.5, h)
    }
  }
  const pixels = c.getImageData(0, 0, 2048, 960)
  const a = pixels.data
  for (let k = 0; k < a.length; k += 4) {
    const d = (rand() - 0.5) * 68
    a[k] += d
    a[k + 1] += d
    a[k + 2] += d
  }
  c.putImageData(pixels, 0, 0)
  return { side: texture(c), relief: new CanvasTexture(relief.canvas) }
}
function formwork() {
  const c = surface(1536, 960, '#b1a9a0', 36, 218)
  const r = random(71)
  for (let y = 0; y < 960; y += 120) {
    for (let x = 0; x < 1536; x += 384) {
      c.fillStyle = 'rgba(62,48,31,' + r() * 0.085 + ')'
      c.fillRect(x, y, 384, 120)
      c.strokeStyle = '#49392b57'
      c.strokeRect(x, y, 384, 120)
      c.strokeStyle = '#fef1d83b'
      c.strokeRect(x + 1.5, y + 1.5, 381, 117)
      for (const dx of [56, 328]) {
        c.fillStyle = '#e7dacc'
        c.beginPath()
        c.arc(x + dx, y + 61, 4, 0, 7)
        c.fill()
        c.fillStyle = '#64574c'
        c.beginPath()
        c.arc(x + dx, y + 60, 3.8, 0, 7)
        c.fill()
      }
    }
  }
  return texture(c)
}
function industrial(): Interior {
  const rand = random(75)
  const floor = surface(1024, 1024, '#99918a', 36)
  for (let i = 0; i < 1600; i++) {
    const x = rand() * 1024,
      y = rand() * 1024
    floor.strokeStyle = i % 2 ? '#31281b22' : '#efeae026'
    floor.lineWidth = rand() * 0.8
    floor.beginPath()
    floor.moveTo(x, y)
    floor.lineTo(x + rand() * 92, y + rand() * 14 - 7)
    floor.stroke()
  }
  const concrete = texture(floor)
  concrete.repeat.set(2, 2.67)
  const roof = surface(256, 512, '#e1e6e8', 46)
  for (let i = 0; i < 540; i++) {
    roof.fillStyle = i % 2 ? '#59657324' : '#ffffff65'
    roof.beginPath()
    roof.arc(rand() * 256, rand() * 512, rand() * 11, 0, 7)
    roof.fill()
  }
  return {
    maps: { floor: concrete, roof: texture(roof), wall: formwork(), ...brickwork() },
    light: {
      warmth: '1.,.601,.303',
      wash: 0.81,
      polish: 0.81,
      sky: 0.57,
      wallLight: `
 pool*=.78+.22*smoothstep(1.,3.,p.y);
 if(side>.5){
 pool+=.45*exp(-u*u*1.8-p.y*1.26);
 pool*=(.52+.48*exp(-u*u*3.))*(.33+diffuseColor.r);
 }
 `,
      floorLight: `
 vec2 lattice=p.xz+vec2(.34,.23);
 vec2 grid=abs(cos(lattice*vec2(4.7,3.8)));
 float sun=(1.-smoothstep(1.05,1.92,abs(lattice.x)))*(1.-smoothstep(2.5,3.83,abs(lattice.y)));
 outgoingLight+=vec3(.065,.062,.054)*sun*smoothstep(.04,.81,grid.x)*smoothstep(.06,.84,grid.y);
 outgoingLight+=vec3(.12,.068,.035)*exp(-edge.x*2.6-min(abs(p.z-${nearZ}),abs(p.z+${-farZ}))*2.);
 reflection+=vec3(.42,.27,.15)*exp(-min(nearWork,farWork)*3.-abs(dist-2.27))*onSide;
 `,
    },
    ambient: 2.08,
    sun: 0.52,
    center: 0.65,
    trim: '#73675e',
    jamb: '#81776e',
    wood: '#ce9058',
    frame: '#bd844e',
    roughness: 0.48,
  }
}
function Ceiling({ interior }: { interior: Interior }) {
  return (
    <>
      <InstancedBoxes boxes={panels} roughness={0.85} color="#252325" />
      <InstancedBoxes boxes={steel} roughness={0.68} color="#474548" metalness={0.36} />
      <mesh renderOrder={2} position={[0, H + 0.158, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <boxGeometry args={[X + 0.04, 2 * Z, 0.02]} />
        <meshBasicMaterial map={interior.maps.roof} toneMapped={false} />
      </mesh>
      <group position={[2.45, H - 0.352, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh>
          <cylinderGeometry args={[0.105, 0.105, Z * 2, 24]} />
          <meshStandardMaterial color="#b4a899" metalness={0.5} roughness={0.43} />
        </mesh>
        <Fittings transforms={bands}>
          <cylinderGeometry args={[0.116, 0.116, 0.048, 24]} />
          <meshStandardMaterial color="#635f5c" metalness={0.45} />
        </Fittings>
      </group>
      <group position={[0, -0.254, 0]}>
        <Tracks dark />
      </group>
    </>
  )
}
export default function Industrial(props: {
  children: ReactNode
  occupied: string[]
  adaptive: boolean
}) {
  return <InteriorRoom {...props} create={industrial} ceiling={Ceiling} />
}
