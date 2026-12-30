import { sampleId, galleries, visitLink } from './samples'
import './switcher.css'

export default function GallerySwitcher() {
  const current = new URLSearchParams(location.search).has('exhibition')
    ? undefined
    : (sampleId(location.search) ?? 'main')
  return (
    <nav className="gallery-switcher" aria-label="Switch gallery">
      <strong>Switch gallery</strong>
      <div>
        {Object.entries(galleries).map(([id, title]) =>
          id === current ? (
            <span key={id} aria-current="page">
              {title}
            </span>
          ) : (
            <a key={id} href={visitLink(id)}>
              {title}
            </a>
          ),
        )}
      </div>
    </nav>
  )
}
