import { studioOrigin } from '../../services/catalog/provider'
import { ArrowLeft, CalendarDays, Images, Sparkle } from 'lucide-react'
import PublicImage from './PublicImage'
import { useState } from 'react'
import type { Directory } from '../../hooks/useExhibitions'
import { date, fa, visitPath } from '../../studio/types'
import './exhibitions.css'

export function ArtistLink() {
  // Match the local launcher's separate artist and administrator sessions.
  const href =
    studioOrigin(import.meta.env, location.origin) ||
    (location.hostname === '127.0.0.1' ? `${location.protocol}//localhost:${location.port}` : '')
  return (
    <a className="artist-entry" lang="fa" dir="rtl" href={href + '/dashboard/artist'}>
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
        {directory.offline ? 'اتصال اینترنت قطع است.' : 'فهرست نمایشگاه‌ها دریافت نشد.'}{' '}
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

type Show = NonNullable<Directory['program']>['current'][number]

function Closing({ show }: { show: Show }) {
  return (
    show.closes && (
      <time dateTime={show.closes}>
        <CalendarDays aria-hidden="true" size={17} /> تا {date(show.closes, true)} به وقت تهران
      </time>
    )
  )
}

function collectionLink(show?: Show) {
  return show
    ? '/?exhibition=' + encodeURIComponent(show.gallery.id) + '&collection=1'
    : '/?collection=1'
}

export function Featured({ directory }: { directory?: Directory }) {
  const program = directory?.program
  const show = program?.current.find((row) => row.gallery.id === program.featuredId)
  const waiting = directory && !program
  const work = show?.artworks[0]
  return (
    <section className="home-hero" aria-labelledby="featured-title">
      <div className="hero-text">
        <div className="kicker">
          <Sparkle size={19} aria-hidden="true" fill="currentColor" />
          {waiting ? 'گالری مجازی نورا' : show ? 'نمایشگاه منتخب' : 'نمونه'}
        </div>
        <h1 id="featured-title">
          <bdi>
            {waiting ? 'بازدید از گالری‌های نورا' : (show?.gallery.title ?? 'گالری اصلی نورا')}
          </bdi>
        </h1>
        {waiting ? (
          <>
            <p>بازدید از نمونه‌ها رایگان است. برای دیدن فضاها، یکی از چهار گالری را انتخاب کنید.</p>
            <a className="home-primary" href="#galleries">
              دیدن نمونه گالری‌ها <ArrowLeft aria-hidden="true" size={20} />
            </a>
          </>
        ) : (
          <>
            <div className="hero-meta">
              <span>{show ? fa(show.count) + ' اثر' : '۶ اتاق و ۲۴ اثر'}</span>بازدید رایگان
            </div>
            {show && <Closing show={show} />}
            <div className="hero-actions">
              <a
                data-enter
                className="home-primary"
                href={show ? visitPath(show.gallery.id) : '/?visit=1'}
              >
                {show ? 'مشاهده نمایشگاه' : 'بازدید از نمونه'}{' '}
                <ArrowLeft aria-hidden="true" size={20} />
              </a>
              <a href={collectionLink(show)}>
                <Images aria-hidden="true" size={18} />
                {show ? 'مجموعهٔ دوبعدی' : 'گزیدهٔ آثار'}
              </a>
            </div>
          </>
        )}
      </div>
      <figure>
        <div className="hero-image">
          <PublicImage
            priority
            src={!waiting && !show ? '/previews/main.jpg' : work?.imageUrl}
            alt={work?.title ?? 'نمای گالری اصلی'}
          />
        </div>
        {work && (
          <figcaption>
            <bdi>{work.title}</bdi>
            {work.artistName && <bdi>{work.artistName}</bdi>}
          </figcaption>
        )}
      </figure>
    </section>
  )
}

function ActiveCard({ show, featured }: { show: Show; featured: boolean }) {
  const { gallery, artworks, count } = show
  const art = artworks[featured && artworks.length > 1 ? 1 : 0]
  return (
    <article className="program-item">
      <a href={visitPath(gallery.id)} className="show-card">
        <div className="show-image">
          <PublicImage src={art?.imageUrl} alt={art?.title ?? ''} />
        </div>
        <div className="show-info">
          <div>
            <span className="show-status">در حال برگزاری</span>
            {fa(count)} اثر
          </div>
          <h3>
            <bdi>{gallery.title}</bdi>
          </h3>
          {art?.artistName && (
            <p>
              اثر از <bdi>{art.artistName}</bdi>
            </p>
          )}
          <Closing show={show} />
          <strong>
            ورود به سالن <ArrowLeft size={17} aria-hidden="true" />
          </strong>
        </div>
      </a>
      <a
        href={collectionLink(show)}
        className="card-collection"
        aria-label={'مجموعهٔ دوبعدی ' + gallery.title}
      >
        مجموعهٔ دوبعدی
      </a>
    </article>
  )
}

const filterKey = 'noora.program.filter'
function initialFilter() {
  try {
    const key = sessionStorage.getItem(filterKey)
    if (key === 'future' || key === 'open') return key
  } catch {
    /* Storage is optional. */
  }
  return 'all'
}
export function Exhibitions({ directory }: { directory?: Directory }) {
  const [filter, choose] = useState(initialFilter)
  const current =
    directory?.program?.current.filter((show) => show.gallery.id !== 'noora-gallery') ?? []
  const upcoming = directory?.program?.upcoming ?? []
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
        <h2 id="program-title">نمایشگاه‌های نورا</h2>
        {directory?.program && (
          <div className="program-tabs" role="group" aria-label="زمان نمایشگاه">
            {tabs.map(([key, label, count]) => (
              <button
                type="button"
                key={key}
                aria-pressed={key === filter}
                onClick={() => {
                  choose(key)
                  try {
                    sessionStorage.setItem(filterKey, key)
                  } catch {
                    /* Private browsing. */
                  }
                }}
              >
                {label} <span>{fa(count)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      {directory && <ProgramStatus directory={directory} />}
      {(!directory || directory.program) && (
        <div className="program-grid">
          {filter !== 'future' &&
            current.map((show) => (
              <ActiveCard
                key={show.gallery.id}
                show={show}
                featured={show.gallery.id === directory?.program?.featuredId}
              />
            ))}
          {filter !== 'open' &&
            upcoming.map(({ title, opens }, i) => (
              <article className="program-item show-card future-card" key={title + opens + i}>
                <div className="show-image">
                  <PublicImage alt="" />
                </div>
                <div className="show-info">
                  <div>
                    <span className="show-status">به‌زودی</span>
                  </div>
                  <h3>
                    <bdi>{title}</bdi>
                  </h3>
                  <time dateTime={opens}>
                    <CalendarDays aria-hidden="true" size={17} /> افتتاح {date(opens, true)} به وقت
                    تهران
                  </time>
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
