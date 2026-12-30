import { galleryLinkActive, homeUrl } from '../../mini/samples'
import type { CatalogError } from '../../services/catalog/types'
import GalleryMenu from './GalleryMenu'
import { ArtistLink } from './Exhibitions'
import LandingPage, { Brand } from './LandingPage'

export default function CatalogGate({
  error,
  onRetry,
  onPreview,
  onLive,
  loadingPreview = false,
}: {
  error?: CatalogError
  onRetry: () => void
  onPreview?: () => void
  onLive?: () => void
  loadingPreview?: boolean
}) {
  if (!error) {
    return (
      <LandingPage
        artworks={[]}
        onEnter={() => undefined}
        onBrowse={() => undefined}
        onSelect={() => undefined}
        onPreview={onPreview}
        loadingPreview={loadingPreview}
      />
    )
  }

  const exhibition = new URLSearchParams(location.search).has('exhibition')
  const message = exhibition
    ? 'This exhibition is unavailable. Check the link or try again later.'
    : error?.code === 'invalid-data'
      ? 'The server returned gallery information that could not be used. Please try again later.'
      : error?.code === 'configuration'
        ? 'The gallery API address or data source is not configured correctly.'
        : error?.code === 'timeout'
          ? 'The gallery server took too long to respond. Please try again.'
          : 'We could not load gallery information from the server. Check your connection and try again.'

  return (
    <main className="catalog-gate" id="main-content" aria-labelledby="catalog-gate-title">
      <div className="catalog-gate__brand">
        <Brand />
        <ArtistLink />
        <GalleryMenu />
      </div>
      <section className="visit-dialog catalog-gate__panel">
        <p className="eyebrow">NOORAGALARY / THE COLLECTION</p>
        <h1 id="catalog-gate-title">Gallery unavailable.</h1>
        <>
          <p role="alert">{message}</p>
          {galleryLinkActive() && (
            <a className="button button--outline" href={homeUrl()}>
              بازگشت به خانه و همهٔ گالری‌ها
            </a>
          )}
          {!exhibition && <p className="visit-dialog__subtle">{error.message}</p>}
          <button type="button" className="button button--primary" onClick={onRetry}>
            Try again
          </button>
          {onPreview && (error.code === 'timeout' || error.code === 'network') && (
            <div className="catalog-preview-choice">
              <button type="button" className="button button--outline" onClick={onPreview}>
                Explore the sample exhibition now
              </button>
              <p>This is the bundled sample, not the live catalog.</p>
            </div>
          )}
          {onLive && (
            <button type="button" className="button button--outline" onClick={onLive}>
              Return to live gallery
            </button>
          )}
        </>
      </section>
    </main>
  )
}
