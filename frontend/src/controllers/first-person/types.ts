export interface FirstPersonControllerProps {
  enabled?: boolean
  onPointerLockError?: (message: string) => void
  onPointerLockChange?: (isLocked: boolean) => void
  onResumeRequestReady?: (request: (() => Promise<void>) | null) => void
}
