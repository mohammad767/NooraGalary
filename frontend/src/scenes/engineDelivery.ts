// This registration is delayed until the visitor wants 3D. A failed
// registration must never break the landing page or the 2D collection.
let preparation: Promise<void> | undefined

function workerURL() {
  const path = document.querySelector<HTMLMetaElement>('meta[name="noora-engine-worker"]')?.content
  if (!path) return undefined
  const url = new URL(path, window.location.origin)
  return url.origin === window.location.origin &&
    /^\/engine-worker-[a-f0-9]{16}\.js$/.test(url.pathname)
    ? url.href
    : undefined
}

async function registerEngineWorker() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  const url = workerURL()
  if (!url) return
  const serviceWorker = navigator.serviceWorker
  if (serviceWorker.controller?.scriptURL === url) return
  await new Promise<void>((resolve, reject) => {
    const check = () => {
      if (serviceWorker.controller?.scriptURL === url) {
        cleanup()
        resolve()
      }
    }
    const cleanup = () => {
      window.clearTimeout(timer)
      serviceWorker.removeEventListener('controllerchange', check)
    }
    const timer = window.setTimeout(() => {
      cleanup()
      reject(new Error('Engine downloader could not initialize'))
    }, 20000)
    serviceWorker.addEventListener('controllerchange', check)
    void serviceWorker
      .register(url, { scope: '/', updateViaCache: 'none' })
      .then(check)
      .catch((cause: unknown) => {
        cleanup()
        reject(cause)
      })
    check()
  })
}

export function prepareEngineDelivery(): Promise<void> {
  if (!preparation) {
    preparation = registerEngineWorker().catch((error: unknown) => {
      // Browsers without service workers retain ordinary module downloads.
      console.warn('Resilient engine downloader unavailable; using direct loading', error)
      preparation = undefined
    })
  }
  return preparation
}

export function subscribeEngineDelivery(listener: (message: string) => void): () => void {
  if (!('serviceWorker' in navigator)) return () => undefined
  const url = workerURL()
  const onMessage = (event: MessageEvent) => {
    if (!url || !(event.source instanceof ServiceWorker) || event.source.scriptURL !== url) return
    const data = event.data as {
      type?: string
      file?: string
      attempt?: number
      attempts?: number
      loaded?: number
      total?: number
      failed?: boolean
    }
    if (data.type !== 'noora-engine' || typeof data.file !== 'string') return
    if (data.failed)
      listener('The connection interrupted an engine file. Verified parts are saved.')
    else if (data.attempt)
      listener(`Reconnecting: ${data.file} (attempt ${data.attempt}/${data.attempts})…`)
    else if (data.total && typeof data.loaded === 'number')
      listener(`Downloading ${data.file}: ${Math.round((data.loaded / data.total) * 100)}%`)
  }
  navigator.serviceWorker.addEventListener('message', onMessage)
  return () => navigator.serviceWorker.removeEventListener('message', onMessage)
}

export type EngineDownloadStatus =
  | {
      type: 'progress'
      verifiedBytes: number
      totalBytes: number
      verifiedParts: number
      totalParts: number
    }
  | { type: 'retry'; attempt: number; attempts: number; mirror?: boolean }

export async function downloadEngineAssets(
  onStatus: (status: EngineDownloadStatus) => void,
): Promise<'ready' | 'paused' | 'direct'> {
  await prepareEngineDelivery()
  if (
    !('serviceWorker' in navigator) ||
    !navigator.serviceWorker.controller ||
    navigator.serviceWorker.controller.scriptURL !== workerURL()
  )
    return 'direct'
  const controller = navigator.serviceWorker.controller
  return new Promise((resolve) => {
    const channel = new MessageChannel()
    let timer: ReturnType<typeof setTimeout>
    const finish = (result: 'ready' | 'paused' | 'direct') => {
      clearTimeout(timer)
      channel.port1.close()
      resolve(result)
    }
    const resetWatchdog = () => {
      clearTimeout(timer)
      // No fixed download deadline. Only pause if the worker has been silent
      // for two minutes; active/retrying transfers continually reset this.
      timer = setTimeout(() => finish('paused'), 120000)
    }
    channel.port1.onmessage = (event: MessageEvent) => {
      const data = event.data
      if (data?.type === 'result') {
        finish(data.ready ? 'ready' : 'paused')
      } else if (data?.type === 'progress' || data?.type === 'retry') {
        resetWatchdog()
        onStatus(data as EngineDownloadStatus)
      }
    }
    resetWatchdog()
    try {
      controller.postMessage({ type: 'prepare-noora-engine' }, [channel.port2])
    } catch {
      finish('direct')
    }
  })
}
