import type { Artist } from './types.ts'
import { identifier, list, record, string, unique } from './validation.ts'

export function decodeArtists(value: unknown): Artist[] {
  return unique(
    list(value, 'artists', 2000).map((entry, index) => {
      const path = `artists[${index}]`
      const artist = record(entry, path)
      return { id: identifier(artist.id, path + '.id'), name: string(artist.name, path + '.name') }
    }),
    'artists',
  )
}
