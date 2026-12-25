import { useState } from 'react'
import type { GalleryDefinition } from '../../features/gallery/gallery.types'
import { findRoom } from '../../features/gallery/galleryLayout'
import type { Artwork } from '../../features/artworks/types/artwork.types'
import { ArtworkThumbnail, Brand, PreviewNotice } from './LandingPage'

interface CollectionPageProps {
  gallery: GalleryDefinition
  artworks: Artwork[]
  onHome: () => void
  onEnter: () => void
  onSelect: (id: string) => void
  onLive?: () => void
}

function CollectionPage({
  gallery,
  artworks,
  onHome,
  onEnter,
  onSelect,
  onLive,
}: CollectionPageProps) {
  const [query, setQuery] = useState('')
  const [roomId, setRoomId] = useState('all')
  const search = query.trim().toLocaleLowerCase()
  const matches = artworks.filter(
    (artwork) =>
      (roomId === 'all' || artwork.placement.roomId === roomId) &&
      [
        artwork.title,
        artwork.artistName,
        artwork.medium,
        artwork.dateDisplay,
        artwork.year,
        findRoom(gallery, artwork.placement.roomId).title,
      ]
        .join(' ')
        .toLocaleLowerCase()
        .includes(search),
  )

  return (
    <div className="site-page collection">
      <header className="site-nav">
        <Brand onHome={onHome} />
        <nav aria-label="Main navigation">
          <button className="text-link" onClick={onHome} type="button">
            Home
          </button>
          <button className="nav-visit" onClick={onEnter} type="button">
            Enter gallery <span aria-hidden="true">↗</span>
          </button>
        </nav>
      </header>
      {onLive && <PreviewNotice onLive={onLive} />}
      <main className="collection__main" id="main-content">
        <p className="eyebrow">
          <span className="eyebrow__line" /> {gallery.rooms.length} ROOMS / THE COLLECTION
        </p>
        <h1>The collection.</h1>
        <p className="collection__intro">
          Discover works from the gallery. Explore the artwork at your own pace, without a 3D visit.
        </p>
        <div className="collection__toolbar">
          <label className="collection__search">
            Search artworks
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              type="search"
              placeholder="Title, artist or room…"
            />
          </label>
          <label className="collection__search">
            Filter by room
            <select value={roomId} onChange={(event) => setRoomId(event.target.value)}>
              <option value="all">All rooms</option>
              {gallery.rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  Room {room.number} · {room.title}
                </option>
              ))}
            </select>
          </label>
          <p role="status">
            {matches.length} {matches.length === 1 ? 'work' : 'works'}
          </p>
        </div>
        {matches.length ? (
          <div className="collection__grid">
            {matches.map((artwork) => (
              <button
                className="collection-card"
                key={artwork.id}
                type="button"
                onClick={() => onSelect(artwork.id)}
              >
                <ArtworkThumbnail artwork={artwork} />
                <span className="collection-card__room">
                  Room {findRoom(gallery, artwork.placement.roomId).number} ·{' '}
                  {findRoom(gallery, artwork.placement.roomId).title}
                </span>
                <span className="collection-card__title">{artwork.title}</span>
                <span className="collection-card__artist">
                  {artwork.artistName} · {artwork.dateDisplay ?? artwork.year ?? 'Undated'}
                </span>
                <span className="collection-card__more">
                  View details <span aria-hidden="true">↗</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="empty-state" role="status">
            <h2>{artworks.length ? 'No matching artworks' : 'The collection is empty'}</h2>
            <p>
              {artworks.length
                ? 'Try a different search or room.'
                : 'There are no works on display yet.'}
            </p>
            {search || roomId !== 'all' ? (
              <button
                className="button button--outline"
                type="button"
                onClick={() => {
                  setQuery('')
                  setRoomId('all')
                }}
              >
                Clear filters
              </button>
            ) : (
              <button className="button button--outline" type="button" onClick={onHome}>
                Back home
              </button>
            )}
          </div>
        )}
      </main>
      <footer className="site-footer">
        <span>NOORAGALARY · VIRTUAL ART GALLERY</span>
        <span>Artwork credits in the individual details.</span>
      </footer>
    </div>
  )
}

export default CollectionPage
