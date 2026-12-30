import { useEffect, useRef, useState } from 'react'
import { getJson } from '../services/catalog/apiClient'
import { readCatalogConfig } from '../services/catalog/provider'
import { decodeGallerySnapshot } from '../services/catalog/galleryService'
import { identifier, integer, record, string } from '../services/catalog/validation'
import type { GalleryCatalog } from '../services/catalog/types'

type Open = GalleryCatalog & { count: number; closes: string | null }
type Program = { current: Open[]; upcoming: { title: string; opens: string }[] }

function timestamp(value: unknown) {
  const text = string(value, 'date')
  if (!Number.isFinite(Date.parse(text))) throw Error('Invalid exhibition date')
  return text
}

async function load(signal: AbortSignal) {
  const config = readCatalogConfig(import.meta.env)
  if (config.source !== 'api') throw Error('Missing API')
  const url = new URL('exhibitions/', config.baseUrl)
  const data = record(await getJson(url.href, { signal, timeoutMs: config.timeoutMs }), 'program')
  if (!Array.isArray(data.current) || !Array.isArray(data.upcoming)) throw Error('Invalid program')
  const now = Date.parse(timestamp(data.now))
  const current: Open[] = []
  for (const item of data.current) {
    try {
      const row = record(item, 'exhibition')
      const id = identifier(row.id, 'id')
      const closes = row.closes === null ? null : timestamp(row.closes)
      if (closes && Date.parse(closes) <= now) continue
      const catalog = decodeGallerySnapshot(row.preview, url.origin, id)
      current.push({
        ...catalog,
        artworks: catalog.artworks.slice(0, 3),
        count: integer(row.count, 'count', 0, 2000),
        closes,
      })
    } catch {
      /* Keep the rest of the directory usable if a single layout cannot be decoded. */
    }
  }
  const upcoming = data.upcoming.map((item) => {
    const row = record(item, 'announcement')
    return { title: string(row.title, 'title'), opens: timestamp(row.opens) }
  })
  const boundaries = [
    ...upcoming.map((x) => Date.parse(x.opens)),
    ...current.flatMap((x) => (x.closes ? [Date.parse(x.closes)] : [])),
  ]
  const delay = boundaries.reduce((ms, t) => Math.min(ms, t - now + 250), 2147483647)
  return { program: { current, upcoming }, delay: Math.max(1000, delay) }
}

export function useExhibitions(enabled: boolean) {
  const [program, set] = useState<Program>()
  const [failed, fail] = useState(false)
  const reload = useRef<() => void>(() => {})
  const [busy, wait] = useState(false)
  useEffect(() => {
    if (!enabled) return
    let controller: AbortController
    let timer: number
    function request(reset = false) {
      controller?.abort()
      window.clearTimeout(timer)
      controller = new AbortController()
      const { signal } = controller
      if (reset) set(undefined)
      wait(true)
      fail(false)
      void load(signal)
        .then(({ program, delay }) => {
          if (signal.aborted) return
          set(program)
          timer = window.setTimeout(() => request(true), delay)
        })
        .catch(() => {
          if (signal.aborted) return
          set(undefined)
          fail(true)
        })
        .finally(() => {
          if (!signal.aborted) wait(false)
        })
    }
    function restored(e: PageTransitionEvent) {
      if (e.persisted) request(true)
    }
    reload.current = () => request()
    request(true)
    window.addEventListener('pageshow', restored)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
      window.removeEventListener('pageshow', restored)
    }
  }, [enabled])
  return enabled ? { program, busy, failed, reload: () => reload.current() } : undefined
}
export type Directory = NonNullable<ReturnType<typeof useExhibitions>>
