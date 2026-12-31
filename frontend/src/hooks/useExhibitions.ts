import { useEffect, useRef, useState } from 'react'
import { getJson } from '../services/catalog/apiClient'
import { readCatalogConfig } from '../services/catalog/provider'
import { decodeGallerySnapshot } from '../services/catalog/galleryService'
import { identifier, integer, record, string } from '../services/catalog/validation'
import type { GalleryCatalog } from '../services/catalog/types'

type Open = GalleryCatalog & { count: number; closes: string | null }
type Program = {
  featuredId?: string
  current: Open[]
  upcoming: { title: string; opens: string }[]
}

function timestamp(value: unknown) {
  const text = string(value, 'date')
  if (!Number.isFinite(Date.parse(text))) throw Error('Invalid exhibition date')
  return text
}

async function load(signal: AbortSignal) {
  const started = performance.now()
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
  const upcoming: Program['upcoming'] = []
  for (const item of data.upcoming) {
    try {
      const row = record(item, 'announcement')
      const opens = timestamp(row.opens)
      if (Date.parse(opens) > now) upcoming.push({ title: string(row.title, 'title'), opens })
    } catch {
      /* Ignore a malformed announcement without losing valid exhibitions. */
    }
  }
  if (!current.length && !upcoming.length && (data.current.length || data.upcoming.length))
    throw Error('No valid entries')
  const boundaries = [
    ...upcoming.map((x) => Date.parse(x.opens)),
    ...current.flatMap((x) => (x.closes ? [Date.parse(x.closes)] : [])),
  ]
  const delay = boundaries.reduce((ms, t) => Math.min(ms, t - now), 2147483647)
  return {
    program: { current, upcoming },
    delay: Math.max(100, delay - (performance.now() - started)),
  }
}

export function useExhibitions(enabled: boolean) {
  const [program, set] = useState<Program>()
  const [failed, fail] = useState(false)
  const [offline, setOffline] = useState(false)
  const reload = useRef<() => void>(() => {})
  const [busy, wait] = useState(false)
  useEffect(() => {
    if (!enabled) return
    let controller: AbortController
    let timer: number
    let poll: number
    let featuredId: string | undefined
    let previous = ''
    function request(reset = false, background = false) {
      controller?.abort()
      window.clearTimeout(poll)
      if (reset) window.clearTimeout(timer)
      controller = new AbortController()
      const { signal } = controller
      if (reset) set(undefined)
      setOffline(!navigator.onLine)
      if (!navigator.onLine) {
        set(undefined)
        fail(true)
        wait(false)
        return
      }
      if (!background) wait(true)
      fail(false)
      void load(signal)
        .then(({ program, delay }) => {
          if (signal.aborted) return
          // Retain only the featured ID across checks. Always use newly authorised data.
          const clients = program.current.filter((row) => row.gallery.id !== 'noora-gallery')
          featuredId = (clients.find((row) => row.gallery.id === featuredId) ?? clients[0])?.gallery
            .id
          // Keep the current selection and its detail dialog during passive checks.
          const visible = JSON.stringify([
            program.current.map((row) => [
              row.gallery.id,
              row.gallery.title,
              row.count,
              row.closes,
            ]),
            program.upcoming,
          ])
          if (!background || previous !== visible) set({ ...program, featuredId })
          previous = visible
          window.clearTimeout(timer)
          timer = window.setTimeout(() => request(true), delay)
          if (delay > 30000 && program.current.some((row) => row.closes)) {
            poll = window.setTimeout(() => {
              if (!document.hidden) request(false, true)
            }, 30000)
          }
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
    function visible() {
      if (!document.hidden) request(true)
    }
    const connection = () => request(true)
    window.addEventListener('offline', connection)
    window.addEventListener('online', connection)
    document.addEventListener('visibilitychange', visible)
    reload.current = () => request()
    request(true)
    window.addEventListener('pageshow', restored)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
      window.clearTimeout(poll)
      window.removeEventListener('offline', connection)
      window.removeEventListener('online', connection)
      document.removeEventListener('visibilitychange', visible)
      window.removeEventListener('pageshow', restored)
    }
  }, [enabled])
  return enabled ? { program, busy, failed, offline, reload: () => reload.current() } : undefined
}
export type Directory = NonNullable<ReturnType<typeof useExhibitions>>
