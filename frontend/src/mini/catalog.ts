import { galleryFor, slots } from './layout.ts'
import type { MiniId } from './samples.ts'
import type { GalleryCatalog } from '../services/catalog/types'
const works = [
  ['solstice', 'Red Solstice', 'A rust sun above overlapping ridges of slate and clay.'],
  ['amber', 'Fields of Ochre', 'Harvest light crossing the folded hills.'],
  ['mist', 'Blue Distance', 'Successive ridges dissolve into the morning mist.'],
  ['tide', 'Breakwater', 'Foam interrupts the deep blue of a rocky coast.'],
  ['olive', 'Olive Valley', 'A ribbon of gold threads through the green foothills.'],
]
export function miniCatalog(mini: MiniId): GalleryCatalog {
  const gallery = galleryFor(mini)
  return {
    mini,
    gallery,
    artists: [{ id: 'studio', name: 'Noora Studies' }],
    artworks: works.map(([id, title, description], i) => ({
      id,
      title,
      description,
      artistName: 'Noora Studies',
      medium: 'Generative digital painting',
      imageUrl: new URL(`./paintings/${id}.webp`, import.meta.url).href,
      placement: {
        roomId: gallery.spawnRoomId,
        scale: 1,
        position: [...slots[i].position],
        rotation: [...slots[i].rotation],
        mount: [slots[i].width, slots[i].height],
      },
    })),
  }
}
