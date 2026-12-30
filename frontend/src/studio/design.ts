export interface Room {
  id: string
  number: string
  title: string
  x: number
  y: number
  z: number
  width: number
  length: number
  height: number
  floor: string
  wall: string
  ceiling: string
  light: string
  wall_color: string
  floor_color: string
  ceiling_color: string
  light_color: string
}
export interface Passage {
  id: string
  a: string
  b: string
  width: number
  height: number
  steps: number
}
export interface Slot {
  id: string
  room: string
  wall: string
  offset: number
  y: number
  width: number
  height: number
  frame: string
  tint: string
  lamp: boolean
}
export interface Work {
  id: string
  asset: string
  title: string
  artist_name: string
  year: number | null
  medium: string
  material: string
  pixels?: [number, number]
  dimensions: string
  description: string
  slot: string
  visible: boolean
}
export interface Doc {
  title: string
  description: string
  slug: string
  style: string
  entry: string
  x: number
  z: number
  yaw: number
  rooms: Room[]
  slots: Slot[]
  works: Work[]
  passages: Passage[]
  poster: string
  cover: string
}
export type Change = (d: Partial<Doc>) => void
export const uid = (type: string) => type + '-' + crypto.randomUUID()
export const sides = { front: 'روبه‌رو', left: 'چپ', back: 'پشت', right: 'راست' }
export const slot = (room: string, wall: string, offset: number): Slot => ({
  id: uid('slot'),
  room,
  wall,
  offset,
  y: 1.75,
  width: 1.7,
  height: 1.6,
  frame: 'classic',
  lamp: true,
  tint: '#946138',
})
export const link = (a: string, b: string): Passage => ({
  id: uid('passage'),
  a,
  b,
  width: 2,
  height: 2.4,
  steps: 0,
})
export function assign(works: Work[], id: string, target: string) {
  const source = works.find((w) => w.id === id)
  if (!source) return works
  return works.map((w) =>
    w.id === id
      ? { ...w, slot: target }
      : target && w.slot === target
        ? { ...w, slot: source.slot }
        : w,
  )
}
export function adjacent(d: Doc, r: Room, copy: boolean) {
  const n = Math.max(...d.rooms.map((x) => +x.number)) + 1
  const next = {
    ...r,
    id: uid('room'),
    number: String(n),
    title: 'تالار ' + n.toLocaleString('fa-IR'),
    z: r.z - r.length - 3,
  }
  return {
    rooms: [...d.rooms, next],
    passages: [...d.passages, link(r.id, next.id)],
    slots: copy
      ? [
          ...d.slots,
          ...d.slots
            .filter((s) => s.room === r.id)
            .map((s) => ({ ...s, room: next.id, id: uid('slot') })),
        ]
      : d.slots,
  }
}
export const asset = (id: number, key: string) => '/api/v1/studio/image/' + id + '/' + key + '/'
