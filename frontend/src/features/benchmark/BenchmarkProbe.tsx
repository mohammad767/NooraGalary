import { useCallback, useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { locationKey, locateGalleryPosition } from '../gallery/galleryLayout'
import type { GalleryCatalog } from '../../services/catalog/types'
import {
  createReport,
  summarizeFrames,
  type BenchmarkStore,
  type BenchmarkReport,
  type BenchmarkMetadata,
  type FrameSample,
} from './benchmark'
import type { RenderStrategy } from './renderStrategy'

const MAX_MS = 90000
const MAX_FRAMES = 20000

interface Session {
  metadata: BenchmarkMetadata
  samples: FrameSample[]
  start: number
  previous: number | null
  lastPublish: number
}

export default function BenchmarkProbe({
  catalog,
  strategy,
  store,
  controllerEnabled,
}: {
  catalog: GalleryCatalog
  strategy: RenderStrategy
  store: BenchmarkStore
  controllerEnabled: boolean
}) {
  const gl = useThree((state) => state.gl)
  const active = useRef<Session | null>(null)

  const finish = useCallback(
    (reason: BenchmarkReport['reason']) => {
      const session = active.current
      if (!session) return
      active.current = null
      const report = createReport(session.metadata, session.samples, reason)
      store.publish({
        status: report ? 'finished' : 'ready',
        summary: report?.summary ?? null,
        report,
      })
    },
    [store],
  )

  useEffect(() => {
    if (!controllerEnabled) finish('paused')
    const onKey = (event: KeyboardEvent) => {
      if (
        event.code !== 'KeyB' ||
        event.repeat ||
        !controllerEnabled ||
        document.pointerLockElement !== gl.domElement
      )
        return
      event.preventDefault()
      if (active.current) {
        finish('manual')
        return
      }
      const context = gl.getContext()
      const debug = context.getExtension('WEBGL_debug_renderer_info')
      const renderer = debug ? String(context.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : null
      const now = performance.now()
      active.current = {
        metadata: {
          startedAt: new Date().toISOString(),
          strategy,
          canvasWidth: gl.domElement.width,
          canvasHeight: gl.domElement.height,
          pixelRatio: gl.getPixelRatio(),
          renderer,
          userAgent: navigator.userAgent,
          catalogId: catalog.gallery.id,
          roomCount: catalog.gallery.rooms.length,
          artworkCount: catalog.artworks.length,
        },
        start: now,
        lastPublish: now,
        previous: null,
        samples: [],
      }
      store.publish({ status: 'recording', summary: null, report: null })
    }
    const onVisibility = () => {
      if (document.hidden) finish('hidden')
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [catalog, controllerEnabled, finish, gl, store, strategy])

  useFrame(({ camera }) => {
    const session = active.current
    if (!session || !controllerEnabled) return
    const now = performance.now()
    const previous = session.previous
    session.previous = now
    if (previous === null || now <= previous) return
    // renderer.info is from the preceding completed frame, before R3F renders again.
    const { render, memory } = gl.info
    const { x, y, z } = camera.position
    const location = locateGalleryPosition(catalog.gallery, [x, y, z])
    const heapBytes = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
      ?.usedJSHeapSize
    session.samples.push({
      frameMs: now - previous,
      drawCalls: render.calls,
      triangles: render.triangles,
      geometries: memory.geometries,
      textures: memory.textures,
      location: location ? locationKey(location) : 'untracked',
      ...(typeof heapBytes === 'number' && Number.isFinite(heapBytes)
        ? { jsHeapMB: heapBytes / 1024 ** 2 }
        : {}),
    })
    if (now - session.start >= MAX_MS || session.samples.length >= MAX_FRAMES) {
      finish('limit')
      return
    }
    if (now - session.lastPublish >= 1000) {
      session.lastPublish = now
      store.publish({
        status: 'recording',
        summary: summarizeFrames(session.samples),
        report: null,
      })
    }
  })
  return null
}
