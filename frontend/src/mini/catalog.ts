import { gallery, slots } from './layout'
import type { GalleryCatalog } from '../services/catalog/types'
const works = [
  ['solstice', 'Red Solstice', 'A rust sun above overlapping ridges of slate and clay.'],
  ['amber', 'Fields of Ochre', 'Harvest light crossing the folded hills.'],
  ['mist', 'Blue Distance', 'Successive ridges dissolve into the morning mist.'],
  ['tide', 'Breakwater', 'Foam interrupts the deep blue of a rocky coast.'],
  ['olive', 'Olive Valley', 'A ribbon of gold threads through the green foothills.'],
]
export const catalog: GalleryCatalog = {
  mini: true,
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
      ...slots[i],
      mount: [slots[i].width, slots[i].height],
    },
  })),
}
