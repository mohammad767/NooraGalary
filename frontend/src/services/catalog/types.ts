import type { Artwork } from '../../features/artworks/types/artwork.types'
import type { GalleryDefinition } from '../../features/gallery/gallery.types'

export interface Artist {
  id: string
  name: string
}

export interface GalleryCatalog {
  studio?: boolean
  mini?: import('../../mini/samples').MiniId
  gallery: GalleryDefinition
  artworks: Artwork[]
  artists: Artist[]
}

/** One coherent catalog per provider load. Views and scene do not know the transport. */
export interface CatalogProvider {
  load(signal?: AbortSignal): Promise<GalleryCatalog>
}

export type CatalogErrorCode = 'configuration' | 'network' | 'timeout' | 'http' | 'invalid-data'

export class CatalogError extends Error {
  readonly code: CatalogErrorCode

  constructor(code: CatalogErrorCode, message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'CatalogError'
    this.code = code
  }
}
