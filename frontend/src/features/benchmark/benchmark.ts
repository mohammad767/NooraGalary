import type { RenderStrategy } from './renderStrategy.ts'

export interface FrameSample {
  frameMs: number
  drawCalls: number
  triangles: number
  geometries: number
  textures: number
  location: string
  jsHeapMB?: number
}

export interface BenchmarkSummary {
  frames: number
  durationMs: number
  averageFps: number
  medianFrameMs: number
  p95FrameMs: number
  worstFrameMs: number
  averageDrawCalls: number
  peakDrawCalls: number
  averageTriangles: number
  peakGeometries: number
  peakTextures: number
  peakJsHeapMB?: number
}

const rounded = (value: number) => Math.round(value * 100) / 100
const percentile = (sorted: number[], p: number) =>
  sorted[Math.max(0, Math.ceil(sorted.length * p) - 1)]

export function summarizeFrames(samples: FrameSample[]): BenchmarkSummary | null {
  const valid = samples.filter((sample) => Number.isFinite(sample.frameMs) && sample.frameMs > 0)
  if (valid.length === 0) return null
  const sorted = valid.map((sample) => sample.frameMs).sort((a, b) => a - b)
  const durationMs = sorted.reduce((sum, value) => sum + value, 0)
  const peakHeap = valid.flatMap((sample) =>
    sample.jsHeapMB === undefined ? [] : [sample.jsHeapMB],
  )
  return {
    frames: valid.length,
    durationMs: rounded(durationMs),
    averageFps: rounded((valid.length * 1000) / durationMs),
    medianFrameMs: rounded(
      (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) /
        2,
    ),
    p95FrameMs: rounded(percentile(sorted, 0.95)),
    worstFrameMs: rounded(sorted[sorted.length - 1]),
    averageDrawCalls: rounded(
      valid.reduce((sum, sample) => sum + sample.drawCalls, 0) / valid.length,
    ),
    peakDrawCalls: Math.max(...valid.map((sample) => sample.drawCalls)),
    averageTriangles: rounded(
      valid.reduce((sum, sample) => sum + sample.triangles, 0) / valid.length,
    ),
    peakGeometries: Math.max(...valid.map((sample) => sample.geometries)),
    peakTextures: Math.max(...valid.map((sample) => sample.textures)),
    ...(peakHeap.length ? { peakJsHeapMB: rounded(Math.max(...peakHeap)) } : {}),
  }
}

export interface BenchmarkMetadata {
  startedAt: string
  strategy: RenderStrategy
  canvasWidth: number
  canvasHeight: number
  pixelRatio: number
  renderer: string | null
  userAgent: string
  catalogId: string
  roomCount: number
  artworkCount: number
}

export interface BenchmarkReport {
  version: 1
  metadata: BenchmarkMetadata
  reason: 'manual' | 'paused' | 'hidden' | 'limit'
  summary: BenchmarkSummary
  locations: Record<string, BenchmarkSummary>
}

export function createReport(
  metadata: BenchmarkMetadata,
  samples: FrameSample[],
  reason: BenchmarkReport['reason'],
): BenchmarkReport | null {
  const summary = summarizeFrames(samples)
  if (!summary) return null
  const groups = new Map<string, FrameSample[]>()
  for (const sample of samples) {
    const group = groups.get(sample.location) ?? []
    group.push(sample)
    groups.set(sample.location, group)
  }

  return {
    version: 1,
    metadata,
    reason,
    summary,
    locations: Object.fromEntries(
      [...groups].flatMap(([key, group]) => {
        const result = summarizeFrames(group)
        return result ? [[key, result]] : []
      }),
    ),
  }
}

export interface BenchmarkView {
  status: 'ready' | 'recording' | 'finished'
  summary: BenchmarkSummary | null
  report: BenchmarkReport | null
}

/** Throttled debug-only external store: HUD refreshes do not reconcile the Canvas. */
export function createBenchmarkStore() {
  let snapshot: BenchmarkView = { status: 'ready', summary: null, report: null }
  const listeners = new Set<() => void>()
  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    publish(next: BenchmarkView) {
      snapshot = next
      for (const listener of listeners) listener()
    },
  }
}

export type BenchmarkStore = ReturnType<typeof createBenchmarkStore>
