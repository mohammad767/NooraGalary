import type { CatalogError } from '../../services/catalog/types'
import LandingPage, { Brand } from './LandingPage'

export default function CatalogGate({
  error,
  onRetry,
}: {
  error?: CatalogError
  onRetry: () => void
}) {
  if (!error) {
    return (
      <LandingPage
        artworks={[]}
        onEnter={() => undefined}
        onBrowse={() => undefined}
        onSelect={() => undefined}
      />
    )
  }

  const message =
    error?.code === 'invalid-data'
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
      </div>
      <section className="visit-dialog catalog-gate__panel">
        <p className="eyebrow">NOORAGALARY / THE COLLECTION</p>
        <h1 id="catalog-gate-title">Gallery unavailable.</h1>
        <>
          <p role="alert">{message}</p>
          <p className="visit-dialog__subtle">{error.message}</p>
          <button type="button" className="button button--primary" onClick={onRetry}>
            Try again
          </button>
        </>
      </section>
    </main>
  )
}
