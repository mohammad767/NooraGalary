import type { Artwork } from '../types/artwork.types'

interface ArtworkInfoPanelProps {
  artwork: Artwork
  onClose: () => void
}

function ArtworkInfoPanel({ artwork, onClose }: ArtworkInfoPanelProps) {
  return (
    <div className="artwork-panel-backdrop">
      <aside
        aria-labelledby="artwork-panel-title"
        aria-modal="true"
        className="artwork-panel"
        role="dialog"
      >
        <button
          aria-label="Close artwork information"
          className="artwork-panel__close"
          onClick={onClose}
          type="button"
        >
          ×
        </button>

        <div className="artwork-panel__image-wrap">
          <img
            alt={artwork.title}
            className="artwork-panel__image"
            src={artwork.imageUrl}
          />
        </div>

        <div className="artwork-panel__content">
          <p className="artwork-panel__eyebrow">ARTWORK DETAILS</p>
          <h2 id="artwork-panel-title">{artwork.title}</h2>
          <p className="artwork-panel__artist">By {artwork.artistName}</p>
          <p className="artwork-panel__description">{artwork.description}</p>

          <dl className="artwork-panel__metadata">
            {artwork.year !== undefined && (
              <div>
                <dt>Year</dt>
                <dd>{artwork.year}</dd>
              </div>
            )}
            {artwork.medium && (
              <div>
                <dt>Medium</dt>
                <dd>{artwork.medium}</dd>
              </div>
            )}
            {artwork.dimensions && (
              <div>
                <dt>Dimensions</dt>
                <dd>{artwork.dimensions}</dd>
              </div>
            )}
          </dl>

          <button className="artwork-panel__continue" onClick={onClose} type="button">
            Close details
          </button>
        </div>
      </aside>
    </div>
  )
}

export default ArtworkInfoPanel
