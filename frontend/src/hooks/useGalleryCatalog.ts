import { getJson } from '../services/catalog/apiClient'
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
    let poll: number | undefined
    let deadline: number | undefined
    let pending: AbortController | undefined
    let channel: BroadcastChannel | undefined
    let check: ((signal: AbortSignal) => Promise<number | null>) | undefined

    function schedule() {
      if (controller.signal.aborted) return
      poll = window.setTimeout(() => {
        if (!document.hidden) void validate().catch(close)
      }, 30000)
    }

    async function validate() {
      if (!check || controller.signal.aborted) return
      window.clearTimeout(poll)
      pending?.abort()
      pending = new AbortController()
      const { signal } = pending
      const start = performance.now()
      try {
        const remaining = await check(signal)
        if (signal.aborted) return
        window.clearTimeout(deadline)
        if (remaining !== null) {
          const delay = remaining - (performance.now() - start)
          if (!Number.isFinite(delay) || delay <= 0) return close()
          if (delay <= 2147483647) deadline = window.setTimeout(close, delay)
        }
        if (!document.hidden) document.documentElement.hidden = false
        schedule()
      } catch (error) {
        if (!signal.aborted) throw error
      }
    }
    function close() {
      if (controller.signal.aborted) return
      controller.abort()
      window.clearTimeout(poll)
      window.clearTimeout(deadline)
      pending?.abort()
      setState({
        status: 'error',
        error: new CatalogError('http', 'Exhibition unavailable.'),
        preview,
      })
      document.documentElement.hidden = false
    }
    function visible() {
      if (!check || controller.signal.aborted) return
      document.documentElement.hidden = true
      if (!document.hidden) void validate().catch(close)
    }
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
            if (typeof BroadcastChannel !== 'undefined') {
              channel = new BroadcastChannel('noora-session')
              channel.onmessage = close
            }
            const url = '/api/v1/studio/preview/' + pk + '/'
            const res = await fetch(url, {
              cache: 'no-store',
              signal: controller.signal,
            })
            if (!res.ok) throw new CatalogError('http', 'Private preview unavailable.')
            const payload = await res.json()
            const catalog = decodeGallerySnapshot(payload, location.origin, payload.gallery.id)
            controller.signal.throwIfAborted()
            check = async (signal) => {
              const result = await fetch(url, {
                method: 'HEAD',
                cache: 'no-store',
                redirect: 'error',
                signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
              })
              if (!result.ok) throw new CatalogError('http', 'Private preview unavailable.')
              return null
            }
            schedule()
            document.addEventListener('visibilitychange', visible)
            return catalog
          }
          const ids = params.getAll('exhibition')
          if (
            ids.length !== 1 ||
            params.has('sample') ||
            !/^[a-z0-9][a-z0-9-]{0,119}$/.test(ids[0])
          )
            throw new CatalogError('configuration', 'Invalid exhibition link.')
          const config = readCatalogConfig({
            VITE_GALLERY_DATA_SOURCE: 'api',
            VITE_GALLERY_ID: ids[0],
            VITE_GALLERY_API_BASE_URL: import.meta.env.VITE_GALLERY_API_BASE_URL || '/api/v1/',
            VITE_GALLERY_API_TIMEOUT_MS: import.meta.env.VITE_GALLERY_API_TIMEOUT_MS,
          })
          if (config.source !== 'api') throw new CatalogError('configuration', 'Missing API.')
          const catalog = await createCatalogProvider(config).load(controller.signal)
          const url = new URL('galleries/' + ids[0] + '/availability/', config.baseUrl)
          check = async (signal) => {
            const data = (await getJson(url.href, { signal, timeoutMs: config.timeoutMs })) as {
              remaining: number | null
            }
            return data.remaining
          }
          await validate()
          controller.signal.throwIfAborted()
          document.addEventListener('visibilitychange', visible)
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
      window.clearTimeout(poll)
      window.clearTimeout(deadline)
      channel?.close()
      pending?.abort()
      document.removeEventListener('visibilitychange', visible)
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
