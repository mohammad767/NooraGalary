import { studioOrigin } from '../../services/catalog/provider'
import { useEffect, useState } from 'react'
import type { Directory } from '../../hooks/useExhibitions'
import { date, fa, visitPath } from '../../studio/types'
import './exhibitions.css'

export function ArtistLink() {
  // Match the local launcher's separate artist and administrator sessions.
  const href =
    location.hostname === '127.0.0.1'
      ? `${location.protocol}//localhost:${location.port}/dashboard/artist`
      : studioOrigin(import.meta.env, location.origin) + '/dashboard/artist'
  return (
    <a className="artist-entry" lang="fa" dir="rtl" href={href}>
      <svg
        aria-hidden="true"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      >
        <circle cx="12" cy="7" r="4" />
        <path d="M4 21v-1a8 7 0 0 1 16 0v1" />
      </svg>
      ورود هنرمندان
    </a>
  )
}

export function ProgramStatus({ directory }: { directory: Directory }) {
  if (directory.failed)
    return (
      <div className="program-message" role="alert" dir="rtl">
        فهرست نمایشگاه‌ها دریافت نشد.{' '}
        <button className="text-link" type="button" onClick={directory.reload}>
          تلاش دوباره
        </button>
      </div>
    )
  if (!directory.program)
    return (
      <p className="program-message" dir="rtl" role="status">
        در حال دریافت نمایشگاه‌ها…
      </p>
    )
  return null
}

export function Exhibitions({ directory }: { directory: Directory }) {
  useEffect(() => {
    if (location.hash === '#exhibitions') document.getElementById('exhibitions')?.scrollIntoView()
  }, [])
  const [filter, choose] = useState('all')
  const current = directory.program?.current ?? []
  const upcoming = directory.program?.upcoming ?? []
  const tabs = [
    ['all', 'همه', current.length + upcoming.length],
    ['open', 'در حال برگزاری', current.length],
    ['future', 'به‌زودی', upcoming.length],
  ] as const
  return (
    <section
      className="program"
      id="exhibitions"
      dir="rtl"
      lang="fa"
      aria-labelledby="program-title"
    >
      <div className="program-head">
        <div>
          <span className="eyebrow" dir="ltr">
            NOORA / EXHIBITIONS
          </span>
          <h2 id="program-title">نمایشگاه‌های نورا</h2>
        </div>
        <div className="program-tabs" role="group" aria-label="زمان نمایشگاه">
          {tabs.map(([key, label, count]) => (
            <button
              type="button"
              key={key}
              aria-pressed={key === filter}
              onClick={() => choose(key)}
            >
              {label} <span>{fa(count)}</span>
            </button>
          ))}
        </div>
      </div>
      <ProgramStatus directory={directory} />
      {directory.program && (
        <div className="program-grid">
          {filter !== 'future' &&
            current.map(({ gallery, artworks, count, closes }) => (
              <a key={gallery.id} href={visitPath(gallery.id)} className="show-card">
                <div className="show-image">
                  {artworks[0] && <img loading="lazy" src={artworks[0].imageUrl} alt="" />}
                  <span>در حال برگزاری</span>
                </div>
                <div className="show-info">
                  <h3 dir="auto">{gallery.title}</h3>
                  <p>
                    {fa(count)} اثر · {fa(gallery.rooms.length)} اتاق
                  </p>
                  <div>
                    <span>{closes ? 'تا ' + date(closes, true) : 'نمایشگاه دائمی'}</span>
                    <b>بازدید ↖</b>
                  </div>
                </div>
              </a>
            ))}
          {filter !== 'open' &&
            upcoming.map(({ title, opens }, i) => (
              <article className="show-card future-card" key={title + opens + i}>
                <div className="show-image">
                  <strong aria-hidden="true">N</strong>
                  <span>به‌زودی</span>
                </div>
                <div className="show-info">
                  <h3 dir="auto">{title}</h3>
                  <p>افتتاح به وقت تهران</p>
                  <div>
                    <time dateTime={opens}>{date(opens, true)}</time>
                  </div>
                </div>
              </article>
            ))}
          {tabs.find((t) => t[0] === filter)?.[2] === 0 && (
            <p className="program-message" role="status">
              {filter === 'future'
                ? 'هنوز نمایشگاه آینده‌ای اعلام نشده است.'
                : filter === 'open'
                  ? 'در حال حاضر نمایشگاهی باز نیست.'
                  : 'هنوز نمایشگاهی منتشر نشده است.'}
            </p>
          )}
        </div>
      )}
    </section>
  )
}
