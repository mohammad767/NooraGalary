import ArtworkZoom from './ArtworkZoom'
import { useState, useRef } from 'react'
import type { GalleryDefinition } from '../../gallery/gallery.types'
import { findRoom } from '../../gallery/galleryLayout'
import { useDialogFocus } from '../../../hooks/useDialogFocus'
import type { Artwork } from '../types/artwork.types'

interface ArtworkInfoPanelProps {
  gallery: GalleryDefinition
  artwork: Artwork
  onClose: () => void
  onDismiss: () => void
  closeLabel: string
}

function ArtworkInfoPanel({
  gallery,
  artwork,
  onClose,
  onDismiss,
  closeLabel,
}: ArtworkInfoPanelProps) {
  const [expanded, expand] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  function closeZoom() {
    expand(false)
    requestAnimationFrame(() => trigger.current?.focus())
  }
  const dialogRef = useDialogFocus<HTMLElement>(expanded ? closeZoom : onDismiss)
  const [imageFailed, setImageFailed] = useState(false)

  return (
    <div className="artwork-panel-backdrop">
      <aside
        aria-label={expanded ? artwork.title : undefined}
        aria-labelledby={expanded ? undefined : 'artwork-panel-title'}
        aria-modal="true"
        className={expanded ? 'artwork-panel artwork-panel--zoom' : 'artwork-panel'}
        role="dialog"
        ref={dialogRef}
        tabIndex={-1}
      >
        {expanded ? (
          <ArtworkZoom artwork={artwork} close={closeZoom} />
        ) : (
          <>
            <button
              aria-label="Close artwork information"
              data-initial-focus
              className="artwork-panel__close"
              onClick={onClose}
              type="button"
            >
              ×
            </button>

            <div className="artwork-panel__image-wrap">
              {imageFailed ? (
                <p className="artwork-panel__image-error">Artwork image is unavailable.</p>
              ) : (
                <button
                  type="button"
                  ref={trigger}
                  className="art-expand"
                  onClick={() => expand(true)}
                  aria-label="نمایش تمام‌صفحه"
                >
                  <img
                    alt={artwork.title}
                    className="artwork-panel__image"
                    onError={() => setImageFailed(true)}
                    src={artwork.imageUrl}
                  />
                  <span dir="rtl">⛶ نمایش تمام‌صفحه</span>
                </button>
              )}
            </div>

            <div className="artwork-panel__content">
              <p className="artwork-panel__eyebrow">ARTWORK DETAILS</p>
              <h2 id="artwork-panel-title">{artwork.title}</h2>
              <p className="artwork-panel__artist">By {artwork.artistName}</p>
              <p className="artwork-panel__description">{artwork.description}</p>

              <dl className="artwork-panel__metadata">
                <div>
                  <dt>Room</dt>
                  <dd>
                    {findRoom(gallery, artwork.placement.roomId).number} ·{' '}
                    {findRoom(gallery, artwork.placement.roomId).title}
                  </dd>
                </div>
                {(artwork.dateDisplay || artwork.year !== undefined) && (
                  <div>
                    <dt>Year</dt>
                    <dd>{artwork.dateDisplay ?? artwork.year}</dd>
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

              {(artwork.sourceCredit || artwork.sourceUrl) && (
                <p className="artwork-panel__credit">
                  {artwork.sourceCredit}
                  {artwork.sourceUrl && (
                    <>
                      {' '}
                      ·{' '}
                      <a href={artwork.sourceUrl} target="_blank" rel="noreferrer">
                        View source <span aria-hidden="true">↗</span>
                      </a>
                    </>
                  )}
                </p>
              )}

              <button className="artwork-panel__continue" onClick={onClose} type="button">
                {closeLabel}
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  )
}

export default ArtworkInfoPanel
