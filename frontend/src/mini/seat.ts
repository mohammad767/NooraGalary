import { bench } from './layout.ts'
export type Point = { x: number; y: number; z: number }
export type Phase = 'standing' | 'sitting' | 'seated' | 'rising'
export type SeatUI = Phase | 'available' | 'blocked'
export function canSit(p: Point, yaw: number, pitch: number, clear: boolean) {
  const gap = Math.abs(p.z) - bench.depth / 2
  return (
    clear &&
    gap > 0 &&
    gap <= 1.5 &&
    Math.abs(p.x) <= bench.width / 2 &&
    Math.sign(p.z) * Math.cos(yaw) > 0.68 &&
    // The horizontal sightline must actually cross the near edge.
    Math.abs(p.x - Math.sign(p.z) * gap * Math.tan(yaw)) <= bench.width / 2 &&
    pitch < 0.35 &&
    pitch > -1.52
  )
}
export function safeReturn(origin: Point, free: (point: Point) => boolean) {
  const side = Math.sign(origin.z)
  const options = [
    origin,
    ...[side, -side].flatMap((s) =>
      [0, -bench.width * 0.38, bench.width * 0.38].map((x) => ({
        x,
        y: origin.y,
        z: s * (bench.depth / 2 + 0.62),
      })),
    ),
  ]
  return options
    .sort(
      (a, b) =>
        Math.hypot(a.x - origin.x, a.z - origin.z) - Math.hypot(b.x - origin.x, b.z - origin.z),
    )
    .find(free)
}
export function createSeat() {
  let phase: Phase = 'standing',
    progress = 0
  let origin: Point | null = null
  return {
    get phase() {
      return phase
    },
    get movingAllowed() {
      return phase === 'standing'
    },
    get blend() {
      return progress * progress * (3 - 2 * progress)
    },
    get origin() {
      return origin
    },
    sit(at: Point) {
      if (phase !== 'standing') return false
      origin = { ...at }
      phase = 'sitting'
      return true
    },
    rise(free: (point: Point) => boolean) {
      if (phase !== 'seated' || !origin) return
      const dest = safeReturn(origin, free)
      if (dest) phase = 'rising'
      return dest
    },
    tick(dt: number, active: boolean, reduced: boolean) {
      if (!active) return
      const step = reduced ? 1 : dt / 0.4
      if (phase === 'sitting') {
        progress = Math.min(1, progress + step)
        if (progress === 1) phase = 'seated'
      } else if (phase === 'rising') {
        progress = Math.max(0, progress - step)
        if (progress === 0) {
          phase = 'standing'
          origin = null
        }
      }
    },
    reset() {
      phase = 'standing'
      origin = null
      progress = 0
    },
  }
}
export type SeatBridge = {
  report: (ui: SeatUI) => void
  request: () => void
  subscribe: (action: () => void) => () => void
}
export function seatBridge(report: SeatBridge['report']): SeatBridge {
  let action = () => {}
  return {
    report,
    request: () => action(),
    subscribe(fn) {
      action = fn
      return () => {
        action = () => {}
      }
    },
  }
}
