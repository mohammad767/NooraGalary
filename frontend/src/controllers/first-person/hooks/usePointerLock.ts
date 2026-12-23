import { useCallback, useEffect, useState } from 'react'

export type PointerLockStatus = 'unlocked' | 'locked' | 'error'

interface UsePointerLockReturn {
  status: PointerLockStatus
  isLocked: boolean
  error: string | null
  requestLock: () => Promise<void>
  exitLock: () => void
}

function usePointerLock(target: HTMLElement | null): UsePointerLockReturn {
  const [status, setStatus] = useState<PointerLockStatus>('unlocked')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!target) return

    const handlePointerLockChange = () => {
      const locked = document.pointerLockElement === target

      setStatus(locked ? 'locked' : 'unlocked')

      if (locked) {
        setError(null)
      }
    }

    const handlePointerLockError = () => {
      setStatus('error')
      setError('The browser could not activate Pointer Lock.')
    }

    document.addEventListener('pointerlockchange', handlePointerLockChange)
    document.addEventListener('pointerlockerror', handlePointerLockError)

    handlePointerLockChange()

    return () => {
      document.removeEventListener('pointerlockchange', handlePointerLockChange)
      document.removeEventListener('pointerlockerror', handlePointerLockError)
      if (document.pointerLockElement === target) document.exitPointerLock()
    }
  }, [target])

  const requestLock = useCallback(async () => {
    if (!target) {
      setStatus('error')
      setError('Pointer Lock target is not available.')
      return
    }

    try {
      if (typeof target.requestPointerLock !== 'function') {
        throw new Error('This device does not support mouse capture for 3D visits.')
      }
      setError(null)
      await target.requestPointerLock()
    } catch (cause) {
      setStatus('error')
      setError(
        cause instanceof Error
          ? cause.message
          : 'An unknown error occurred while requesting Pointer Lock.',
      )
    }
  }, [target])

  const exitLock = useCallback(() => {
    if (document.pointerLockElement === target) {
      document.exitPointerLock()
    }
  }, [target])

  return {
    status,
    isLocked: status === 'locked',
    error,
    requestLock,
    exitLock,
  }
}

export default usePointerLock
