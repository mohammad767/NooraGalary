import {
  CanvasTexture,
  RepeatWrapping,
  SRGBColorSpace,
  BoxGeometry,
  MeshStandardMaterial,
} from 'three'
import { createContext } from 'react'
import type { Lighting } from './lighting'
import type { GeometryPart } from '../features/gallery/gallery.types'

export interface Interior {
  maps: {
    floor: CanvasTexture
    wall: CanvasTexture
    side?: CanvasTexture
    relief?: CanvasTexture
    roof?: CanvasTexture
    fabric?: CanvasTexture
  }
  light: Lighting
  ambient: number
  sun: number
  center: number
  trim: string
  jamb: string
  roughness: number
  wood: string
  frame?: string
  cushion?: number
  details?: GeometryPart[]
}

export function fittings({ wood, frame }: Interior) {
  const timber = grain(wood)
  return {
    timber,
    shade: shadow(),
    bar: new BoxGeometry(),
    frame: new MeshStandardMaterial(
      frame ? { color: frame, roughness: 0.43, metalness: 0.48 } : { map: timber, roughness: 0.59 },
    ),
  }
}
export const FrameContext = createContext<ReturnType<typeof fittings> | null>(null)

export function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')!
}
export function texture(ctx: CanvasRenderingContext2D) {
  const t = new CanvasTexture(ctx.canvas)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  t.anisotropy = 2
  return t
}

export function random(seed = 333) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}
export function surface(w: number, h: number, base: string, strength: number, seed = 333) {
  const c = canvas(w, h)
  c.fillStyle = base
  c.fillRect(0, 0, w, h)
  const image = c.getImageData(0, 0, w, h),
    a = image.data,
    r = random(seed)
  for (let i = 0; i < a.length; i += 4) {
    const delta = (r() - 0.5) * strength
    a[i] += delta
    a[i + 1] += delta
    a[i + 2] += delta
  }
  c.putImageData(image, 0, 0)
  return c
}
export function grain(base: string) {
  const c = surface(1024, 512, base, 14)
  const rand = random()
  // Fine, broken fibres following a slower grain with irregular growth rings.
  for (let i = 0; i < 2200; i++) {
    const y = rand() * 548 - 18,
      x = rand() * 1240 - 280
    const length = rand() ** 3 * 880 + 55
    c.strokeStyle = rand() < 0.52 ? '#5c240b25' : '#ffedc42e'
    c.lineWidth = 0.25 + rand() ** 5 * 3
    c.beginPath()
    for (let dx = 0; dx <= length; dx += 9) {
      const u = x + dx
      c.lineTo(
        u,
        y +
          Math.sin(u * 0.007 + y * 0.026) * 6 +
          Math.sin(u * 0.017 - y * 0.008) * 2 +
          rand() * 0.65 +
          16 * Math.exp(-((u - 645) ** 2 / 11000 + (y - 195) ** 2 / 3100)),
      )
    }
    c.stroke()
  }
  return texture(c)
}

export function plaque(title: string, artist: string) {
  const c = canvas(512, 192)
  c.fillStyle = '#efe9dd'
  c.fillRect(0, 0, 512, 192)
  c.fillStyle = '#48382a'
  c.font = 'bold 49px Georgia'
  c.fillText(title, 24, 80, 462)
  c.font = '36px Arial'
  c.fillText(artist, 24, 139, 462)
  return texture(c)
}
export function shadow() {
  const c = canvas(512, 320)
  c.filter = 'blur(9px)'
  c.fillStyle = '#2c160e'
  c.fillRect(38, 38, 436, 244)
  return texture(c)
}
