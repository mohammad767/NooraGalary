import type { TouchInput } from '../touch/touchInput'

export interface FirstPersonControllerProps {
  enabled?: boolean
  touchInput?: TouchInput
  onTouchResume?: () => void
  spawnPosition: [number, number, number]
  onPointerLockError?: (message: string) => void
  onPointerLockChange?: (isLocked: boolean) => void
  onResumeRequestReady?: (request: (() => Promise<void>) | null) => void
}
