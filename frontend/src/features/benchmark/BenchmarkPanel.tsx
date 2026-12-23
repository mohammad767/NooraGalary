import { useSyncExternalStore } from 'react'
import type { BenchmarkStore } from './benchmark'
import type { RenderStrategy } from './renderStrategy'

export default function BenchmarkPanel({
  store,
  strategy,
}: {
  store: BenchmarkStore
  strategy: RenderStrategy
}) {
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
  const { summary, report } = state
  const download = () => {
    if (!report) return
    const blob = new Blob([JSON.stringify(report, null, 2) + '\n'], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `nooragalary-benchmark-${strategy}-${Date.now()}.json`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <aside className="benchmark-panel" aria-label="3D rendering benchmark">
      <strong>Benchmark · {strategy}</strong>
      <span>
        {state.status === 'ready'
          ? 'Press B while exploring to start'
          : state.status === 'recording'
            ? 'Recording · B to stop'
            : 'Finished · B to restart'}
      </span>
      {summary && (
        <dl>
          <div>
            <dt>FPS (avg)</dt>
            <dd>{summary.averageFps}</dd>
          </div>
          <div>
            <dt>Frame p95 (ms)</dt>
            <dd>{summary.p95FrameMs}</dd>
          </div>
          <div>
            <dt>Draw calls (avg / peak)</dt>
            <dd>
              {summary.averageDrawCalls} / {summary.peakDrawCalls}
            </dd>
          </div>
          <div>
            <dt>Geometry / texture peak</dt>
            <dd>
              {summary.peakGeometries} / {summary.peakTextures}
            </dd>
          </div>
          <div>
            <dt>Sample (s)</dt>
            <dd>{(summary.durationMs / 1000).toFixed(1)}</dd>
          </div>
        </dl>
      )}
      {report && (
        <button type="button" onClick={download}>
          Download benchmark JSON
        </button>
      )}
      {report && <span>Pause with Esc/P to click Download.</span>}
    </aside>
  )
}
