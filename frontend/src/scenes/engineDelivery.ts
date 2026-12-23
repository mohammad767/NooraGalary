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
