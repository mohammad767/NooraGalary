import type { Artwork, ArtworkPlacement } from '../types/artwork.types'
import type { GalleryDefinition, RoomDefinition } from '../../gallery/gallery.types'
import { passageBounds } from '../../gallery/galleryLayout.ts'

function automatic(p: ArtworkPlacement) {
  return !p.mount || (p.slotId?.startsWith('place-') && p.mount[0] === 1.4 && p.mount[1] === 1.25)
}

function wall(p: ArtworkPlacement) {
  return ['back', 'right', 'front', 'left'][
    ((Math.round(-p.rotation[1] / (Math.PI / 2)) % 4) + 4) % 4
  ]
}

// Only enlarge the main collection's default frames. Keep authored slots intact.
export function mainFrames(
  gallery: GalleryDefinition,
  room: RoomDefinition,
  works: Artwork[],
): Artwork[] {
  if (gallery.id !== 'noora-gallery') return works
  return works.map((work) => {
    const p = work.placement
    if (!automatic(p)) return work
    const side = wall(p)
    const axis = side === 'right' || side === 'left' ? 2 : 0
    const offset = Math.abs(p.position[axis])
    let width = Math.min(3.4, (axis === 2 ? room.length : room.width) - 2 * offset - 0.35)
    for (const door of gallery.passages) {
      if (door.fromRoomId !== room.id && door.toRoomId !== room.id) continue
      const bounds = passageBounds(gallery, door)
      if ((door.fromRoomId === room.id ? bounds.fromSide : bounds.toSide) === side)
        width = Math.min(width, 2 * offset - door.width - 0.35)
    }
    for (const other of works) {
      const q = other.placement
      if (other === work || wall(q) !== side) continue
      const gap = Math.abs(q.position[axis] - p.position[axis]) - 0.2
      width = Math.min(width, automatic(q) ? gap : 2 * gap - (q.mount?.[0] ?? 0) * q.scale)
    }
    const height = Math.min(2.45, 2 * Math.min(p.position[1], room.height - p.position[1]) - 0.28)
    if (Math.min(width, height) < 0.25) return work
    return {
      ...work,
      placement: {
        ...p,
        mount: [width / p.scale, height / p.scale],
        frame: p.frame ?? 'classic',
        tint: p.tint ?? '#6f5639',
      },
    }
  })
}
