import { useState } from 'react'
import GalleryMenu from './GalleryMenu'
import type { GalleryDefinition } from '../../features/gallery/gallery.types'
import type { Artwork } from '../../features/artworks/types/artwork.types'

interface LandingPageProps {
  gallery?: GalleryDefinition
  artworks: Artwork[]
  onEnter: () => void
  onPrepareVisit?: () => void
  onBrowse: () => void
  onSelect: (id: string) => void
  onPreview?: () => void
  onLive?: () => void
  loadingPreview?: boolean
}

function Brand({ onHome }: { onHome?: () => void }) {
  const contents = (
    <>
      <span className="brand__mark" aria-hidden="true">
        N
      </span>
      <span>
        Noora<span className="brand__accent">Galary</span>
      </span>
    </>
  )
  return onHome ? (
    <button className="brand" onClick={onHome} type="button" aria-label="NooraGalary home">
      {contents}
    </button>
  ) : (
    <span className="brand">{contents}</span>
  )
}

export { Brand }

export function PreviewNotice({ onLive }: { onLive: () => void }) {
  return (
    <aside className="catalog-preview-notice" aria-label="Sample exhibition">
      <span>Sample exhibition · not live gallery content</span>
      <button className="text-link" type="button" onClick={onLive}>
        Return to live gallery
      </button>
    </aside>
  )
}

export function ArtworkThumbnail({
  artwork,
  className = '',
  eager = false,
}: {
  artwork: Artwork
  className?: string
  eager?: boolean
}) {
  const [failed, setFailed] = useState(false)
  return (
    <div className={`artwork-thumb ${className}`}>
      {failed ? (
        <span className="artwork-thumb__placeholder">Image unavailable</span>
      ) : (
        <img
          src={artwork.imageUrl}
          alt={artwork.title}
          onError={() => setFailed(true)}
          loading={eager ? 'eager' : 'lazy'}
        />
      )}
    </div>
  )
}

function LandingPage({
  gallery,
  artworks,
  onEnter,
  onPrepareVisit,
  onBrowse,
  onSelect,
  onPreview,
  onLive,
  loadingPreview = false,
}: LandingPageProps) {
  const loading = !gallery
  const featured = artworks[0]
  return (
    <div className="site-page landing">
      <header className="site-nav">
        <Brand />
        <nav aria-label="Main navigation">
          <button className="text-link" onClick={onBrowse} type="button" disabled={loading}>
            Collection
          </button>
          <button
            className="nav-visit"
            onClick={onEnter}
            onPointerEnter={onPrepareVisit}
            onFocus={onPrepareVisit}
            disabled={loading}
            type="button"
          >
            Visit the gallery <span aria-hidden="true">↗</span>
          </button>
        </nav>
      </header>
      <GalleryMenu />
      {onLive && <PreviewNotice onLive={onLive} />}
      <main id="main-content">
        <section className="landing__hero" aria-labelledby="landing-title">
          <div className="landing__copy">
            <p className="eyebrow">
              <span className="eyebrow__line" /> {gallery?.title.toUpperCase() ?? 'NOORAGALARY'} / A
              VIRTUAL ART EXPERIENCE
            </p>
            <h1 id="landing-title">
              Art, at your
              <br />
              <em>own pace.</em>
            </h1>
            <p className="landing__intro">
              Step into a quiet space for looking closer. Discover remarkable works, wander through
              the gallery, and make each visit your own.
            </p>
            <div className="landing__actions">
              <button
                className="button button--primary"
                onClick={onEnter}
                onPointerEnter={onPrepareVisit}
                onFocus={onPrepareVisit}
                disabled={loading}
                type="button"
              >
                Enter gallery <span aria-hidden="true">↗</span>
              </button>
              <button
                className="button button--outline"
                onClick={onBrowse}
                disabled={loading}
                type="button"
              >
                Browse collection <span aria-hidden="true">→</span>
              </button>
            </div>
            {loading && (
              <p className="landing__note" role="status">
                {loadingPreview
                  ? 'Opening the bundled sample exhibition…'
                  : 'Connecting to the gallery server. The first visit after inactivity may take a minute.'}
              </p>
            )}
            {loading && onPreview && (
              <div className="catalog-preview-choice">
                <button className="button button--outline" type="button" onClick={onPreview}>
                  Explore the sample exhibition now
                </button>
                <p className="landing__note">
                  Includes 24 sample works and 6 rooms. It uses bundled images and does not require
                  the live catalog server.
                </p>
              </div>
            )}
            <p className="landing__note">
              3D visits support mouse and keyboard or touch controls. The collection is available on
              every device.
            </p>
            <div className="landing__facts" aria-label="Gallery information">
              <div>
                <strong>{gallery ? String(gallery.rooms.length).padStart(2, '0') : '—'}</strong>
                <span>GALLERY ROOMS</span>
              </div>
              <div>
                <strong>{loading ? '—' : String(artworks.length).padStart(2, '0')}</strong>
                <span>WORKS TO EXPLORE</span>
              </div>
              <div>
                <strong>∞</strong>
                <span>TIME TO LOOK</span>
              </div>
            </div>
          </div>
          <figure className="landing__feature">
            <div className="landing__frame">
              {featured ? (
                <ArtworkThumbnail artwork={featured} eager />
              ) : (
                <div className="landing__empty">
                  {loading ? 'Preparing the collection…' : 'No artworks on display'}
                </div>
              )}
              <span className="landing__frame-tag">01 / THE COLLECTION</span>
            </div>
            {featured && (
              <figcaption>
                <span>{featured.title}</span>
                <span>
                  {[featured.artistName, featured.dateDisplay ?? featured.year]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </figcaption>
            )}
          </figure>
        </section>
        {!loading && (
          <section className="landing__collection" aria-labelledby="collection-preview">
            <div>
              <p className="eyebrow">A MOMENT OF DISCOVERY</p>
              <h2 id="collection-preview">From the collection.</h2>
            </div>
            <button className="text-link" onClick={onBrowse} type="button" disabled={loading}>
              View all works <span aria-hidden="true">→</span>
            </button>
            <div className="landing__artworks">
              {artworks.slice(1, 4).map((artwork) => (
                <button
                  className="preview-card"
                  type="button"
                  key={artwork.id}
                  onClick={() => onSelect(artwork.id)}
                >
                  <ArtworkThumbnail artwork={artwork} />
                  <span>{artwork.title}</span>
                  <small>{artwork.artistName}</small>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>
      <footer className="site-footer">
        <span>
          NOORAGALARY <span aria-hidden="true">·</span> VIRTUAL ART GALLERY
        </span>
        <span>Artwork credits appear in the individual artwork details.</span>
      </footer>
    </div>
  )
}

export default LandingPage
