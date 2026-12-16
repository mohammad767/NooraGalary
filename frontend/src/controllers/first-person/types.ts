export interface FirstPersonControllerProps {
  enabled?: boolean
  onPointerLockChange?: (isLocked: boolean) => void
  onPointerLockError?: (error: string | null) => void
  onResumeRequestReady?: (request: (() => Promise<void>) | null) => void
}
