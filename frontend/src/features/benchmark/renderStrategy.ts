export type RenderStrategy = 'baseline' | 'optimized'

export interface BenchmarkOptions {
  enabled: boolean
  strategy: RenderStrategy
}

/** Baseline is only available in explicit benchmark mode, never the default. */
export function readBenchmarkOptions(search: string): BenchmarkOptions {
  const params = new URLSearchParams(search)
  const enabled = params.get('benchmark') === '1'
  return {
    enabled,
    strategy: enabled && params.get('renderer') === 'baseline' ? 'baseline' : 'optimized',
  }
}
