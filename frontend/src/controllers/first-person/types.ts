export interface FirstPersonControllerProps {
  enabled?: boolean
  onPointerLockChange?: (isLocked: boolean) => void
  onResumeRequestReady?: (request: (() => Promise<void>) | null) => void
}
