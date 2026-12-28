import { sampleId } from '../mini/samples'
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
  const previewEnabled =
    import.meta.env.VITE_GALLERY_DATA_SOURCE === 'api' &&
    import.meta.env.VITE_GALLERY_ID === 'noora-gallery' &&
    import.meta.env.VITE_GALLERY_DEMO_PREVIEW === 'true'

  useEffect(() => {
    const controller = new AbortController()
    void Promise.resolve()
      .then(async () => {
        if (import.meta.env.DEV) {
          const mini = sampleId(location.search)
          if (mini) return (await import('../mini/catalog')).miniCatalog(mini)
        }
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
    return () => controller.abort()
  }, [attempt, preview])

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
