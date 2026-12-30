import { sampleId } from '../mini/samples'
import { decodeGallerySnapshot } from '../services/catalog/galleryService'
import { useCallback, useEffect, useState } from 'react'
import { createCatalogProvider, readCatalogConfig } from '../services/catalog/provider'
import { CatalogError, type GalleryCatalog } from '../services/catalog/types'

type CatalogState =
  | { status: 'loading' }
  | { status: 'ready'; catalog: GalleryCatalog; preview: boolean }
  | { status: 'error'; error: CatalogError; preview: boolean }

/** Own the request lifecycle. A retry or unmount cancels obsolete work. */
export function useGalleryCatalog() {
  const [state, setState] = useState<CatalogState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [preview, setPreview] = useState(false)
  const order =
    new URLSearchParams(location.search).has('exhibition') ||
    new URLSearchParams(location.search).has('preview')
  const previewEnabled =
    !order &&
    import.meta.env.VITE_GALLERY_DATA_SOURCE === 'api' &&
    import.meta.env.VITE_GALLERY_ID === 'noora-gallery' &&
    import.meta.env.VITE_GALLERY_DEMO_PREVIEW === 'true'

  useEffect(() => {
    const controller = new AbortController()
    const hide = () => {
      document.documentElement.hidden = true
    }
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload()
    }
    if (order) {
      window.addEventListener('pagehide', hide)
      window.addEventListener('pageshow', restore)
    }
    void Promise.resolve()
      .then(async () => {
        if (order) {
          const params = new URLSearchParams(location.search)
          if (params.has('preview')) {
            const pk = params.get('preview')
            if (!pk || !/^\d+$/.test(pk) || params.has('sample') || params.has('exhibition'))
              throw new CatalogError('configuration', 'Invalid preview.')
            const res = await fetch('/api/v1/studio/preview/' + pk + '/', {
              cache: 'no-store',
              signal: controller.signal,
            })
            if (!res.ok) throw new CatalogError('http', 'Private preview unavailable.')
            const payload = await res.json()
            return decodeGallerySnapshot(payload, location.origin, payload.gallery.id)
          }
          const ids = params.getAll('exhibition')
          if (
            ids.length !== 1 ||
            params.has('sample') ||
            !/^[a-z0-9][a-z0-9-]{0,119}$/.test(ids[0])
          )
            throw new CatalogError('configuration', 'Invalid exhibition link.')
          const catalog = await createCatalogProvider(
            readCatalogConfig({
              VITE_GALLERY_DATA_SOURCE: 'api',
              VITE_GALLERY_ID: ids[0],
              VITE_GALLERY_API_BASE_URL: import.meta.env.VITE_GALLERY_API_BASE_URL || '/api/v1/',
              VITE_GALLERY_API_TIMEOUT_MS: import.meta.env.VITE_GALLERY_API_TIMEOUT_MS,
            }),
          ).load(controller.signal)
          // The directory also links published, pre-studio galleries. The provider
          // checks the returned ID and layout, and never falls back to a sample.
          return catalog
        }
        const mini = sampleId(location.search)
        if (mini) return (await import('../mini/catalog')).miniCatalog(mini)
        return createCatalogProvider(
          preview ? { source: 'mock' } : readCatalogConfig(import.meta.env),
        ).load(controller.signal)
      })
      .then((catalog) => {
        if (!controller.signal.aborted) setState({ status: 'ready', catalog, preview })
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return
        const error =
          cause instanceof CatalogError
            ? cause
            : new CatalogError('network', 'Unable to load gallery data.', { cause })
        setState({ status: 'error', error, preview })
      })
    return () => {
      controller.abort()
      window.removeEventListener('pagehide', hide)
      window.removeEventListener('pageshow', restore)
    }
  }, [attempt, preview, order])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((value) => value + 1)
  }, [])

  const openPreview = useCallback(() => {
    setState({ status: 'loading' })
    setPreview(true)
  }, [])

  const returnToLive = useCallback(() => {
    setState({ status: 'loading' })
    setPreview(false)
  }, [])

  // A response racing a mode change must never be shown with the other mode's label.
  const visibleState: CatalogState =
    state.status !== 'loading' && state.preview !== preview ? { status: 'loading' } : state
  return { state: visibleState, retry, preview, previewEnabled, openPreview, returnToLive }
}
