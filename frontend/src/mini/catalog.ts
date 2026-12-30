import { galleryFor } from './layout.ts'
import { definition, validateSlots, type MiniDefinition } from './definition.ts'
import type { Artwork } from '../features/artworks/types/artwork.types.ts'
import type { MiniId } from './samples.ts'
import type { GalleryCatalog } from '../services/catalog/types'
const works = [
  ['solstice', 'Red Solstice', 'A rust sun above overlapping ridges of slate and clay.'],
  ['amber', 'Fields of Ochre', 'Harvest light crossing the folded hills.'],
  ['mist', 'Blue Distance', 'Successive ridges dissolve into the morning mist.'],
  ['tide', 'Breakwater', 'Foam interrupts the deep blue of a rocky coast.'],
  ['olive', 'Olive Valley', 'A ribbon of gold threads through the green foothills.'],
]
export const demoWorks = works.map(([id, title, description]) => ({
  id,
  title,
  description,
  artistName: 'Noora Studies',
  medium: 'Generative digital painting',
  imageUrl: new URL(`./paintings/${id}.webp`, import.meta.url).href,
}))
export type Assignment = { slotId: string; artworkId: string }
export const demoAssignments: Assignment[] = [
  { slotId: 'front-center', artworkId: 'solstice' },
  { slotId: 'left-near', artworkId: 'amber' },
  { slotId: 'left-far', artworkId: 'mist' },
  { slotId: 'right-near', artworkId: 'tide' },
  { slotId: 'right-far', artworkId: 'olive' },
]

export function composeMini(
  layout: MiniDefinition,
  mini: MiniId,
  works: readonly Omit<Artwork, 'placement'>[],
  assignments: readonly Assignment[],
): GalleryCatalog {
  if (
    layout.template !== definition.template ||
    layout.version !== definition.version ||
    !definition.styles.includes(mini) ||
    !layout.styles.includes(mini)
  )
    throw new Error('Unknown template version or style')
  const capacity = validateSlots(layout)
  if (assignments.length > capacity) throw new Error('Mini slot capacity exceeded')
  const index = new Map(works.map((w) => [w.id, w]))
  if (index.size !== works.length || works.some((w) => !w.id.trim()))
    throw new Error('Invalid or duplicate artwork ID')
  const bound = new Map<string, string>()
  const used = new Set<string>()
  for (const { slotId, artworkId } of assignments) {
    if (!layout.slots.some((s) => s.id === slotId) || !index.has(artworkId))
      throw new Error('Unknown slot or artwork: ' + slotId)
    if (bound.has(slotId) || used.has(artworkId))
      throw new Error('Duplicate slot or artwork assignment')
    bound.set(slotId, artworkId)
    used.add(artworkId)
  }
  const artworks: Artwork[] = []
  for (const s of [...layout.slots].sort((a, b) => a.order - b.order)) {
    const key = bound.get(s.id)
    if (key)
      artworks.push({
        ...index.get(key)!,
        placement: {
          slotId: s.id,
          roomId: s.roomId,
          scale: 1,
          position: [...s.position],
          rotation: [...s.rotation],
          mount: [s.width, s.height],
        },
      })
  }
  const names = [...new Set(artworks.map((a) => a.artistName))]
  return {
    mini,
    gallery: galleryFor(mini, layout),
    artists: names.map((name) => ({
      id: name === 'Noora Studies' ? 'studio' : 'artist-' + encodeURIComponent(name),
      name,
    })),
    artworks,
  }
}
export function miniCatalog(mini: MiniId) {
  return composeMini(definition, mini, demoWorks, demoAssignments)
}
