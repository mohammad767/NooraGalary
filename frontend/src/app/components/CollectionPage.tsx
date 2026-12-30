import { useState } from 'react'
import type { GalleryDefinition } from '../../features/gallery/gallery.types'
import { findRoom } from '../../features/gallery/galleryLayout'
import type { Artwork } from '../../features/artworks/types/artwork.types'
import { ArtworkThumbnail, Brand, PreviewNotice } from './LandingPage'
import { ProgramStatus, ArtistLink } from './Exhibitions'
import { visitPath } from '../../studio/types'
import type { Directory } from '../../hooks/useExhibitions'

interface CollectionPageProps {
  directory?: Directory
  gallery: GalleryDefinition
  artworks: Artwork[]
  onHome: () => void
  onEnter: () => void
  onSelect: (id: string) => void
  onLive?: () => void
}

function CollectionPage({
  directory,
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
  const galleries = directory ? (directory.program?.current ?? []) : [{ gallery, artworks }]
  const groups = galleries
    .map(({ gallery, artworks }) => ({
      gallery,
      matches: artworks.filter(
        (artwork) =>
          (roomId === 'all' || (directory ? gallery.id : artwork.placement.roomId) === roomId) &&
          [
            gallery.title,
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
      ),
    }))
    .filter((group) => group.matches.length)
  const count = groups.reduce((n, g) => n + g.matches.length, 0)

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
          <ArtistLink />
        </nav>
      </header>
      {onLive && <PreviewNotice onLive={onLive} />}
      <main className="collection__main" id="main-content">
        <p className="eyebrow">
          <span className="eyebrow__line" />{' '}
          {directory
            ? `${galleries.length} ${galleries.length === 1 ? 'GALLERY' : 'GALLERIES'}`
            : `${gallery.rooms.length} ROOMS`}{' '}
          / THE COLLECTION
        </p>
        <h1>The collection.</h1>
        <p className="collection__intro">
          {directory
            ? 'A rotating selection of up to three works from each open gallery.'
            : 'Discover works from the gallery. Explore the artwork at your own pace, without a 3D visit.'}
        </p>
        <div className="collection__toolbar">
          <label className="collection__search">
            Search artworks
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              type="search"
              placeholder={directory ? 'Title, artist or gallery…' : 'Title, artist or room…'}
            />
          </label>
          <label className="collection__search">
            {directory ? 'Filter by gallery' : 'Filter by room'}
            <select value={roomId} onChange={(event) => setRoomId(event.target.value)}>
              <option value="all">{directory ? 'All galleries' : 'All rooms'}</option>
              {directory
                ? galleries.map(({ gallery: g }) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))
                : gallery.rooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      Room {room.number} · {room.title}
                    </option>
                  ))}
            </select>
          </label>
          {directory && (
            <button
              className="button button--outline shuffle-works"
              disabled={directory.busy}
              type="button"
              onClick={directory.reload}
              lang="fa"
              dir="rtl"
            >
              انتخاب تصادفی تازه ↻
            </button>
          )}
          <p role="status">
            {count} {count === 1 ? 'work' : 'works'}
          </p>
        </div>
        {directory && <ProgramStatus directory={directory} />}
        {count
          ? groups.map(({ gallery, matches }) => (
              <section className="selection-group" key={gallery.id}>
                {directory && (
                  <div className="selection-title" lang="fa" dir="rtl">
                    <h2 dir="auto">{gallery.title}</h2>
                    <a href={visitPath(gallery.id)}>بازدید از گالری ↖</a>
                  </div>
                )}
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
              </section>
            ))
          : (!directory || directory.program) && (
              <div className="empty-state" role="status">
                <h2>
                  {search || roomId !== 'all' ? 'No matching artworks' : 'The collection is empty'}
                </h2>
                <p>
                  {search || roomId !== 'all'
                    ? 'Try a different search or selection.'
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
