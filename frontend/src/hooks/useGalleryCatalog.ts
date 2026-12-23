import { useCallback, useEffect, useState } from 'react'
import { createCatalogProvider, readCatalogConfig } from '../services/catalog/provider'
import { CatalogError, type GalleryCatalog } from '../services/catalog/types'

type CatalogState =
  | { status: 'loading' }
  | { status: 'ready'; catalog: GalleryCatalog }
  | { status: 'error'; error: CatalogError }

/** Own the request lifecycle. A retry or unmount cancels obsolete work. */
export function useGalleryCatalog() {
  const [state, setState] = useState<CatalogState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    void Promise.resolve()
      .then(() => createCatalogProvider(readCatalogConfig(import.meta.env)).load(controller.signal))
      .then((catalog) => {
        if (!controller.signal.aborted) setState({ status: 'ready', catalog })
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return
        const error =
          cause instanceof CatalogError
            ? cause
            : new CatalogError('network', 'Unable to load gallery data.', { cause })
        setState({ status: 'error', error })
      })
    return () => controller.abort()
  }, [attempt])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((value) => value + 1)
  }, [])

  return { state, retry }
}
