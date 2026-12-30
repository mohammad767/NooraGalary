import { useMemo, useEffect } from 'react'
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import type { GeometryPart } from '../../features/gallery/gallery.types'

// Neutral tile maps are multiplied by the chosen colour. Dimensions are in metres.
function surface(kind: string, width: number, height: number) {
  if (kind === 'matte' || kind === 'metal') return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#eeeae5'
  ctx.fillRect(0, 0, 256, 256)
  if (kind === 'brick') {
    for (let j = 0; j < 8; j++)
      for (let i = -1; i < 4; i++) {
        const light = 82 + Math.round(9 * Math.cos(i * 13 + j * 2))
        ctx.fillStyle = 'hsl(32 18% ' + light + '%)'
        ctx.fillRect(i * 64 + (j % 2) * 32 + 1, j * 32 + 1, 62, 30)
      }
  } else if (kind === 'wood') {
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = 'rgba(68,43,20,.26)'
      ctx.fillRect(0, y, 256, 1)
      ctx.fillRect((y * 3) % 256, y, 1, 32)
      for (let row = 1; row < 32; row += 2) {
        ctx.strokeStyle = 'rgba(90,47,19,.085)'
        ctx.beginPath()
        for (let x = 0; x <= 256; x += 4)
          ctx.lineTo(x, y + row + 1.4 * Math.sin((x * Math.PI) / 64 + y + row * 0.16))
        ctx.stroke()
      }
    }
  } else {
    ctx.fillStyle = '#faf9f5'
    ctx.fillRect(0, 0, 256, 256)
    ctx.strokeStyle = 'rgba(94,90,81,.26)'
    ctx.strokeRect(0, 0, 256, 256)
    for (let row = -256; row < 256; row += 96) {
      ctx.beginPath()
      ctx.strokeStyle = 'rgba(140,130,110,.15)'
      for (let x = 0; x < 256; x++)
        ctx.lineTo(x, row + x * 0.9 + 9 * Math.sin(x * 0.05 + row) + 2 * Math.cos(x * 0.17))
      ctx.stroke()
    }
  }
  const map = new CanvasTexture(canvas)
  map.wrapS = map.wrapT = RepeatWrapping
  map.repeat.set(width / 1.6, height / 1.6)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return map
}
export default function RoomFinish({
  kind,
  part,
  color,
}: {
  kind: string
  part: GeometryPart
  color: string
}) {
  const [x, y, z] = part.size
  const span = Math.max(x, z)
  const rise = part.kind === 'floor' || part.kind === 'ceiling' ? Math.min(x, z) : y
  const map = useMemo(() => surface(kind, span, rise), [kind, span, rise])
  useEffect(() => () => map?.dispose(), [map])
  return (
    <mesh position={part.center} receiveShadow={part.kind === 'floor'}>
      <boxGeometry args={part.size} />
      <meshStandardMaterial
        map={map}
        roughness={
          kind === 'metal' ? 0.32 : kind === 'stone' ? 0.45 : kind === 'wood' ? 0.65 : 0.94
        }
        metalness={kind === 'metal' ? 0.65 : 0}
        color={color}
      />
    </mesh>
  )
}
