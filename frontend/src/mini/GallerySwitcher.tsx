import { sampleId, titles } from './samples'
import './switcher.css'

const galleries = { main: 'Main Gallery', ...titles }

export default function GallerySwitcher() {
  const current = sampleId(location.search) ?? 'main'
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
            <a key={id} href={id === 'main' ? '?visit=1' : `?sample=${id}&visit=1`}>
              {title}
            </a>
          ),
        )}
      </div>
    </nav>
  )
}
