import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { Artwork } from '../types/artwork.types'

const fit = { x: 0, y: 0, scale: 1 }
type Point = { x: number; y: number }

function gesture([a, b]: Point[]) {
  if (!b) return { ...a, distance: 1 }
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
  }
}

export default function ArtworkZoom({ artwork, close }: { artwork: Artwork; close: () => void }) {
  const photo = useRef<HTMLImageElement>(null)
  const pointers = useRef(new Map<number, Point>())
  const [view, setView] = useState(fit)
  useEffect(() => {
    const reset = () => setView(fit)
    window.addEventListener('resize', reset)
    return () => window.removeEventListener('resize', reset)
  }, [])
  // Anchor the image point under the cursor or the midpoint of a pinch.
  function move(factor: number, from?: Point, to = from) {
    const img = photo.current
    if (!img?.naturalWidth) return
    const width = img.clientWidth,
      height = img.clientHeight
    const base = Math.min(width / img.naturalWidth, height / img.naturalHeight)
    setView((old) => {
      const scale = Math.min(8, Math.max(1, old.scale * factor))
      function axis(key: 'x' | 'y', span: number, size: number) {
        const edge = Math.max(0, (size * base * scale - span) / 2)
        const offset =
          (to?.[key] ?? span / 2) -
          span / 2 +
          ((old[key] - (from?.[key] ?? span / 2) + span / 2) * scale) / old.scale
        return Math.max(-edge, Math.min(edge, offset))
      }
      return {
        x: axis('x', width, img.naturalWidth),
        y: axis('y', height, img.naturalHeight),
        scale,
      }
    })
  }
  function drag(e: PointerEvent<HTMLDivElement>) {
    const points = pointers.current
    if (!points.has(e.pointerId)) return
    const before = gesture([...points.values()])
    points.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const after = gesture([...points.values()])
    move(after.distance / before.distance, before, after)
  }
  return (
    <>
      <div
        className="art-zoom"
        data-zoom={view.scale}
        onWheel={(e) => move(Math.exp(-e.deltaY * 0.002), { x: e.clientX, y: e.clientY })}
        onPointerDown={(e) => {
          if (e.button !== 0 || pointers.current.size >= 2) return
          e.currentTarget.setPointerCapture(e.pointerId)
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        }}
        onPointerMove={drag}
        onLostPointerCapture={(e) => pointers.current.delete(e.pointerId)}
        onDoubleClick={() => (view.scale === 1 ? move(2) : setView(fit))}
      >
        <img
          ref={photo}
          src={artwork.imageUrl}
          alt={artwork.title}
          draggable={false}
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
        />
      </div>
      <div className="art-zoom-controls" dir="ltr">
        <button
          type="button"
          aria-label="کوچک‌نمایی"
          disabled={view.scale <= 1}
          onClick={() => move(1 / 1.5)}
        >
          −
        </button>
        <button type="button" aria-label="اندازهٔ اولیه" onClick={() => setView(fit)}>
          {Math.round(view.scale * 100)}%
        </button>
        <button
          type="button"
          aria-label="بزرگ‌نمایی"
          disabled={view.scale >= 8}
          onClick={() => move(1.5)}
        >
          +
        </button>
        <button type="button" aria-label="بازگشت به مشخصات اثر" autoFocus onClick={close}>
          ×
        </button>
      </div>
    </>
  )
}
