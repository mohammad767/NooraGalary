import { useEffect, useRef, useState } from 'react'

export default function PublicImage({
  src,
  alt,
  priority = false,
}: {
  src?: string
  alt: string
  priority?: boolean
}) {
  const box = useRef<HTMLDivElement>(null)
  const [near, show] = useState(priority || !('IntersectionObserver' in window))
  const [failed, fail] = useState('')
  const [retry, setRetry] = useState('')
  useEffect(() => {
    if (!src || failed !== src || retry === src) return
    const timer = window.setTimeout(() => {
      setRetry(src)
      fail('')
    }, 900)
    return () => window.clearTimeout(timer)
  }, [failed, retry, src])
  useEffect(() => {
    // Native lazy loading may fetch several screens of uncached artwork images.
    if (!box.current || near || !src) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) show(true)
      },
      { rootMargin: '200px' },
    )
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [near, src])
  return (
    <div ref={box} className="public-image">
      {!src || failed === src ? (
        <div className="arch" aria-hidden="true">
          <span>N</span>
        </div>
      ) : (
        near && (
          <img
            src={src}
            alt={alt}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : 'auto'}
            width="720"
            height="480"
            onError={() => fail(src)}
          />
        )
      )}
    </div>
  )
}
