import { CatalogError } from './types.ts'

export const DEFAULT_API_TIMEOUT_MS = 10000
const MAX_RETRY_DELAY_MS = 8000
const TEMPORARY_HTTP_STATUSES = new Set([502, 503, 504])

interface RequestOptions {
  signal?: AbortSignal
  timeoutMs?: number
  fetcher?: typeof fetch
  retryDelayMs?: number
}

function waitForRetry(delay: number, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted()
  return new Promise((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer)
      reject(signal.reason)
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort)
      resolve()
    }, delay)
    signal.addEventListener('abort', abort, { once: true })
  })
}

/** One total deadline, including retries, for a read-only public snapshot. */
export async function getJson(
  url: string,
  {
    signal,
    timeoutMs = DEFAULT_API_TIMEOUT_MS,
    fetcher = fetch,
    retryDelayMs = 1000,
  }: RequestOptions = {},
): Promise<unknown> {
  signal?.throwIfAborted()
  const controller = new AbortController()
  let timedOut = false
  let delay = retryDelayMs
  const abort = () => controller.abort(signal?.reason)
  signal?.addEventListener('abort', abort, { once: true })
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  try {
    for (;;) {
      controller.signal.throwIfAborted()
      let response: Response | undefined
      try {
        response = await fetcher(url, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          credentials: 'omit',
          signal: controller.signal,
        })
      } catch {
        // A sleeping backend may return a gateway page without CORS headers.
        // Browsers report that as a network error, not an HTTP status.
        controller.signal.throwIfAborted()
      }
      controller.signal.throwIfAborted()
      if (response) {
        if (!response.ok) {
          void response.body?.cancel().catch(() => undefined)
          if (!TEMPORARY_HTTP_STATUSES.has(response.status)) {
            throw new CatalogError('http', `Gallery server returned HTTP ${response.status}.`)
          }
        } else {
          try {
            const value: unknown = await response.json()
            controller.signal.throwIfAborted()
            return value
          } catch (error) {
            controller.signal.throwIfAborted()
            if (!(error instanceof TypeError)) {
              throw new CatalogError('invalid-data', 'Gallery server returned invalid JSON.', {
                cause: error,
              })
            }
            // A transfer can also fail while consuming the response body.
          }
        }
      }
      await waitForRetry(delay, controller.signal)
      delay = Math.min(delay * 2, MAX_RETRY_DELAY_MS)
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
