import { getJson } from './apiClient.ts'
import { decodeGallerySnapshot } from './galleryService.ts'
import { CatalogError, type CatalogProvider } from './types.ts'

export type CatalogConfig =
  { source: 'mock' } | { source: 'api'; baseUrl: string; galleryId: string; timeoutMs?: number }

export interface GalleryEnv {
  VITE_GALLERY_DATA_SOURCE?: string
  VITE_GALLERY_API_BASE_URL?: string
  VITE_GALLERY_ID?: string
  VITE_GALLERY_API_TIMEOUT_MS?: string
}

export function readCatalogConfig(
  env: GalleryEnv,
  browserOrigin = typeof window !== 'undefined' ? window.location.origin : undefined,
): CatalogConfig {
  const source = env.VITE_GALLERY_DATA_SOURCE?.trim() || 'mock'
  if (source === 'mock') return { source }
  if (source !== 'api')
    throw new CatalogError('configuration', 'VITE_GALLERY_DATA_SOURCE must be mock or api.')
  const base = env.VITE_GALLERY_API_BASE_URL?.trim()
  let url: URL
  try {
    if (base?.startsWith('/') && !base.startsWith('//') && !base.includes('\\')) {
      if (!browserOrigin) throw new Error()
      url = new URL(base, browserOrigin)
      if (url.origin !== new URL(browserOrigin).origin) throw new Error()
    } else {
      url = new URL(base ?? '')
    }
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.search ||
      url.hash ||
      url.username ||
      url.password
    )
      throw new Error()
  } catch {
    throw new CatalogError(
      'configuration',
      'Set VITE_GALLERY_API_BASE_URL to an HTTP(S) URL or a same-origin path.',
    )
  }
  const galleryId = env.VITE_GALLERY_ID?.trim() || 'noora-gallery'
  if (!/^[a-z0-9][a-z0-9-]{0,119}$/.test(galleryId)) {
    throw new CatalogError('configuration', 'VITE_GALLERY_ID must be a lowercase slug or UUID.')
  }
  if (!url.pathname.endsWith('/')) url.pathname += '/'
  const timeout = env.VITE_GALLERY_API_TIMEOUT_MS?.trim()
  const timeoutMs = timeout ? Number(timeout) : undefined
  if (
    timeoutMs !== undefined &&
    (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 120000)
  ) {
    throw new CatalogError(
      'configuration',
      'VITE_GALLERY_API_TIMEOUT_MS must be between 1000 and 120000.',
    )
  }
  return { source, baseUrl: url.href, galleryId, ...(timeoutMs === undefined ? {} : { timeoutMs }) }
}

// The static site has no authenticated API. Open forms on the combined
// HTTPS service, keeping session cookies and CSRF requests same-origin.
export function studioOrigin(env: GalleryEnv, origin: string) {
  try {
    const config = readCatalogConfig(env, origin)
    if (config.source === 'api') {
      const api = new URL(config.baseUrl)
      if (api.protocol === 'https:' && api.origin !== origin) return api.origin
    }
  } catch {
    // Configuration errors are shown by the catalog gate.
  }
  return ''
}

export function createCatalogProvider(
  config: CatalogConfig,
  fetcher?: typeof fetch,
): CatalogProvider {
  if (config.source === 'mock') {
    return {
      async load(signal) {
        signal?.throwIfAborted()
        const [{ gallery }, { mockArtworks }] = await Promise.all([
          import('../../features/gallery/galleryData.ts'),
          import('../../features/artworks/data/mockArtworks.ts'),
        ])
        signal?.throwIfAborted()
        const names = [...new Set(mockArtworks.map((artwork) => artwork.artistName))]
        return structuredClone({
          gallery,
          artworks: mockArtworks,
          artists: names.map((name, index) => ({ id: `mock-artist-${index + 1}`, name })),
        })
      },
    }
  }
  const url = new URL(`galleries/${config.galleryId}/snapshot/`, config.baseUrl)
  return {
    async load(signal) {
      const payload = await getJson(url.href, { signal, fetcher, timeoutMs: config.timeoutMs })
      return decodeGallerySnapshot(payload, url.origin, config.galleryId)
    },
  }
}
