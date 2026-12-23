export interface FirstPersonControllerProps {
  enabled?: boolean
  spawnPosition: [number, number, number]
  onPointerLockError?: (message: string) => void
  onPointerLockChange?: (isLocked: boolean) => void
  onResumeRequestReady?: (request: (() => Promise<void>) | null) => void
}
