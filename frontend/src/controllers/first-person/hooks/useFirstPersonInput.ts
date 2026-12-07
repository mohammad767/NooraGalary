import { useCallback, useEffect, useRef } from 'react'

export interface MovementInput {
  forward: boolean
  backward: boolean
  left: boolean
  right: boolean
}

const INITIAL_INPUT: MovementInput = {
  forward: false,
  backward: false,
  left: false,
  right: false,
}

function useFirstPersonInput(isLocked: boolean) {
  const inputRef = useRef<MovementInput>({ ...INITIAL_INPUT })

  const resetInput = useCallback(() => {
    inputRef.current = { ...INITIAL_INPUT }
  }, [])

  useEffect(() => {
    if (!isLocked) {
      resetInput()
      return
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      switch (event.code) {
        case 'KeyW':
          inputRef.current.forward = true
          break
        case 'KeyS':
          inputRef.current.backward = true
          break
        case 'KeyA':
          inputRef.current.left = true
          break
        case 'KeyD':
          inputRef.current.right = true
          break
        default:
          return
      }

      event.preventDefault()
    }

    const handleKeyUp = (event: KeyboardEvent) => {
      switch (event.code) {
        case 'KeyW':
          inputRef.current.forward = false
          break
        case 'KeyS':
          inputRef.current.backward = false
          break
        case 'KeyA':
          inputRef.current.left = false
          break
        case 'KeyD':
          inputRef.current.right = false
          break
        default:
          return
      }

      event.preventDefault()
    }

    const handleBlur = () => {
      resetInput()
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') {
        resetInput()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', handleBlur)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', handleBlur)
      document.removeEventListener('visibilitychange', handleVisibilityChange)

      resetInput()
    }
  }, [isLocked, resetInput])

  return inputRef
}

export default useFirstPersonInput
