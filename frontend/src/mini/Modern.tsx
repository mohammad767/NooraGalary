import type { ReactNode } from 'react'
import { InteriorRoom } from './InteriorRoom'
import { random, surface, texture, type Interior } from './finishes'
import { X, Z, H } from './layout'
import type { BoxTransform } from '../scenes/utils/boxBatches'
import InstancedBoxes from '../scenes/objects/InstancedBoxes'
import Tracks from './Tracks'
const sw = 1.62,
  sl = 2.95,
  sides = [-1, 1]
const box = (center: BoxTransform['center'], size: BoxTransform['size']) => ({ center, size })
const ceiling = sides.flatMap((s) => [
  box([(s * (X + sw)) / 2, H + 0.105, 0], [X - sw, 0.21, Z * 2]),
  box([0, H + 0.105, (s * (Z + sl)) / 2], [2 * sw, 0.21, Z - sl]),
])

const blades = Array.from({ length: 11 }, (_, i) =>
  box([0, H + 0.16, (sl * (i - 5)) / 6], [sw * 2, 0.014, 0.006]),
)
function modern(): Interior {
  const rand = random()
  const c = surface(1024, 1024, '#c7b5a5', 32)
  // Deposit mineral chips in one pixel buffer instead of thousands of canvas draw calls.
  const chips = c.getImageData(0, 0, 1024, 1024)
  for (let i = 0; i < 46000; i++) {
    const x = 4 + Math.floor(rand() * 1016),
      y = 4 + Math.floor(rand() * 1016)
    const r = 1 + Math.floor(rand() ** 3 * 3),
      tone = (rand() - 0.56) * 145
    for (let u = -r; u <= r; u++)
      for (let v = -r; v <= r; v++) {
        if (u * u + v * v * 1.6 > r * r + rand() * 2) continue
        const k = ((y + v) * 1024 + x + u) * 4
        for (let j = 0; j < 3; j++) chips.data[k + j] += tone
      }
  }
  c.putImageData(chips, 0, 0)
  const floor = texture(c)
  floor.repeat.set(3, 4)
  const roof = surface(128, 600, '#f4f8ff', 3)
  for (let i = 0; i < 600; i++) {
    roof.fillStyle =
      'rgba(70,91,122,' + 0.074 * (0.5 + 0.5 * Math.cos((i * Math.PI) / 25)) ** 4 + ')'
    roof.fillRect(0, i, 128, 1)
  }
  return {
    maps: { floor, wall: texture(surface(512, 512, '#f4e7df', 10)), roof: texture(roof) },
    light: { warmth: '1.,.79,.65', wash: 1.42, polish: 1, sky: 1 },
    ambient: 2.17,
    sun: 0.45,
    center: 3.1,
    trim: '#d7c8bb',
    jamb: '#b7a89c',
    wood: '#d89c62',
    roughness: 0.47,
  }
}
function Ceiling({ interior }: { interior: Interior }) {
  return (
    <>
      <InstancedBoxes roughness={0.87} boxes={ceiling} color="#e5d8ca" />
      <mesh position={[0, H + 0.175, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <boxGeometry args={[sw * 2 + 0.01, sl * 2 + 0.01, 0.018]} />
        <meshBasicMaterial map={interior.maps.roof} toneMapped={false} />
      </mesh>
      <InstancedBoxes boxes={blades} roughness={0.9} color="#ffffff" />
      <Tracks />
    </>
  )
}
export default function Modern(props: {
  children: ReactNode
  occupied: string[]
  adaptive: boolean
}) {
  return <InteriorRoom {...props} create={modern} ceiling={Ceiling} />
}
