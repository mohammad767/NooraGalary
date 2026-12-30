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
  type Tap = { x: number; y: number; time: number }
  const previous = useRef<Tap | null>(null)
  const start = useRef<Tap | null>(null)
  const look = useRef<{ id: number; x: number; y: number } | null>(null)

  useEffect(() => () => input.reset(), [input])

  const beginLook = (event: PointerEvent<HTMLDivElement>) => {
    if (look.current || !event.isPrimary) {
      previous.current = start.current = null
      return
    }
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    start.current = { x: event.clientX, y: event.clientY, time: event.timeStamp }
    look.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
  }
  const moveLook = (event: PointerEvent<HTMLDivElement>) => {
    const last = look.current
    if (!last || last.id !== event.pointerId) return
    const first = start.current
    if (first) {
      if (Math.hypot(event.clientX - first.x, event.clientY - first.y) < 9) return
      start.current = previous.current = null
    }
    input.addLook(event.clientX - last.x, event.clientY - last.y)
    look.current = { id: last.id, x: event.clientX, y: event.clientY }
  }
  const endLook = (event: PointerEvent<HTMLDivElement>) => {
    if (look.current?.id !== event.pointerId) return
    look.current = null
    const down = start.current
    const last = previous.current
    start.current = previous.current = null
    const { clientX: x, clientY: y, timeStamp: time } = event
    if (
      event.type !== 'pointerup' ||
      !down ||
      time - down.time > 300 ||
      Math.hypot(x - down.x, y - down.y) > 10
    )
      return
    if (last && time - last.time <= 420 && Math.hypot(x - last.x, y - last.y) < 28)
      input.inspect({ x, y })
    else previous.current = { x, y, time }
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
        <p>Drag to look · double-tap art</p>
        <button type="button" className="touch-inspect" onClick={() => input.inspect()}>
          Inspect artwork
        </button>
      </div>
    </>
  )
}
