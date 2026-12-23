import { useEffect, useRef, type PointerEvent, type SyntheticEvent } from 'react'
import type { MoveDirection, TouchInput } from '../../controllers/touch/touchInput'

const directions: { direction: MoveDirection; label: string; glyph: string }[] = [
  { direction: 'forward', label: 'Move forward', glyph: '↑' },
  { direction: 'left', label: 'Move left', glyph: '←' },
  { direction: 'backward', label: 'Move backward', glyph: '↓' },
  { direction: 'right', label: 'Move right', glyph: '→' },
]

// Only the virtual controls suppress native long-press/drag menus. Links and
// text in the collection and artwork details retain normal browser behavior.
const suppressNativeMenu = (event: SyntheticEvent) => event.preventDefault()

export default function TouchControls({ input }: { input: TouchInput }) {
  const look = useRef<{ id: number; x: number; y: number } | null>(null)

  useEffect(() => () => input.reset(), [input])

  const beginLook = (event: PointerEvent<HTMLDivElement>) => {
    if (look.current || (event.pointerType === 'mouse' && event.button !== 0)) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    look.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
  }
  const moveLook = (event: PointerEvent<HTMLDivElement>) => {
    const last = look.current
    if (!last || last.id !== event.pointerId) return
    input.addLook(event.clientX - last.x, event.clientY - last.y)
    look.current = { id: last.id, x: event.clientX, y: event.clientY }
  }
  const endLook = (event: PointerEvent<HTMLDivElement>) => {
    if (look.current?.id === event.pointerId) look.current = null
  }
  const release = (event: PointerEvent<HTMLButtonElement>) => input.release(event.pointerId)

  return (
    <>
      <div
        className="touch-look"
        data-testid="touch-look"
        aria-hidden="true"
        onContextMenu={suppressNativeMenu}
        onDragStart={suppressNativeMenu}
        onPointerDown={beginLook}
        onPointerMove={moveLook}
        onPointerUp={endLook}
        onPointerCancel={endLook}
        onLostPointerCapture={endLook}
      />
      <div
        className="touch-dpad"
        role="group"
        aria-label="Movement controls"
        onContextMenu={suppressNativeMenu}
        onDragStart={suppressNativeMenu}
      >
        {directions.map(({ direction, label, glyph }) => (
          <button
            type="button"
            key={direction}
            className={`touch-dpad__${direction}`}
            aria-label={label}
            onPointerDown={(event) => {
              if (event.pointerType === 'mouse' && event.button !== 0) return
              event.preventDefault()
              event.currentTarget.setPointerCapture(event.pointerId)
              input.press(event.pointerId, direction)
            }}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
            onKeyDown={(event) => {
              if (event.code !== 'Space' && event.code !== 'Enter') return
              event.preventDefault()
              input.press(
                -1 - directions.findIndex((entry) => entry.direction === direction),
                direction,
              )
            }}
            onKeyUp={(event) => {
              if (event.code !== 'Space' && event.code !== 'Enter') return
              event.preventDefault()
              input.release(-1 - directions.findIndex((entry) => entry.direction === direction))
            }}
            onBlur={() =>
              input.release(-1 - directions.findIndex((entry) => entry.direction === direction))
            }
          >
            <span aria-hidden="true">{glyph}</span>
          </button>
        ))}
      </div>
      <div
        className="touch-actions"
        onContextMenu={suppressNativeMenu}
        onDragStart={suppressNativeMenu}
      >
        <p>Drag to look · aim at art</p>
        <button type="button" className="touch-inspect" onClick={input.inspect}>
          Inspect artwork
        </button>
      </div>
    </>
  )
}
