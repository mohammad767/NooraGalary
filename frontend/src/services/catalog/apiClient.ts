import { CatalogError } from './types.ts'

export const DEFAULT_API_TIMEOUT_MS = 10000

interface RequestOptions {
  signal?: AbortSignal
  timeoutMs?: number
  fetcher?: typeof fetch
}

/** Transport only: HTTP status, JSON, timeout and caller cancellation. */
export async function getJson(
  url: string,
  { signal, timeoutMs = DEFAULT_API_TIMEOUT_MS, fetcher = fetch }: RequestOptions = {},
): Promise<unknown> {
  signal?.throwIfAborted()
  const controller = new AbortController()
  let timedOut = false
  const abort = () => controller.abort(signal?.reason)
  signal?.addEventListener('abort', abort, { once: true })
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  try {
    const response = await fetcher(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      credentials: 'omit',
      signal: controller.signal,
    })
    if (!response.ok)
      throw new CatalogError('http', `Gallery server returned HTTP ${response.status}.`)
    try {
      const value: unknown = await response.json()
      controller.signal.throwIfAborted()
      return value
    } catch (error) {
      if (controller.signal.aborted) throw error
      throw new CatalogError('invalid-data', 'Gallery server returned invalid JSON.', {
        cause: error,
      })
    }
  } catch (error) {
    if (signal?.aborted) throw signal.reason
    if (timedOut) throw new CatalogError('timeout', 'Gallery request timed out.', { cause: error })
    if (error instanceof CatalogError) throw error
    throw new CatalogError('network', 'Could not reach the gallery server.', { cause: error })
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}
