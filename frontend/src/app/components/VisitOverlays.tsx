import { useDialogFocus } from '../../hooks/useDialogFocus'
import GalleryMenu from './GalleryMenu'
import { getInitialLoadProgress, type VisitState } from '../../features/visit/visitState'
import type { GalleryDefinition } from '../../features/gallery/gallery.types'
import type { GalleryCatalog } from '../../services/catalog/types'
import { findRoom } from '../../features/gallery/galleryLayout'

export function ControlsGuide({ touchMode = false }: { touchMode?: boolean } = {}) {
  if (touchMode)
    return (
      <dl className="controls-guide">
        <div>
          <dt>Arrows</dt>
          <dd>Hold to walk</dd>
        </div>
        <div>
          <dt>Drag</dt>
          <dd>Look around</dd>
        </div>
        <div>
          <dt>Double-tap</dt>
          <dd>Inspect a work</dd>
        </div>
        <div>
          <dt>Pause</dt>
          <dd>Take a break</dd>
        </div>
      </dl>
    )
  return (
    <dl className="controls-guide">
      <div>
        <dt>
          <kbd>W</kbd>
          <kbd>A</kbd>
          <kbd>S</kbd>
          <kbd>D</kbd>
        </dt>
        <dd>Walk around</dd>
      </div>
      <div>
        <dt>Mouse</dt>
        <dd>Look around</dd>
      </div>
      <div>
        <dt>
          Double-click / <kbd>E</kbd>
        </dt>
        <dd>Inspect a work</dd>
      </div>
      <div>
        <dt>
          <kbd>Esc</kbd> / <kbd>P</kbd>
        </dt>
        <dd>Pause visit</dd>
      </div>
    </dl>
  )
}

interface OverlayProps {
  mini?: boolean
  gallery: GalleryDefinition
  state: VisitState
  touchMode?: boolean
  onResume: () => void
  onHome: () => void
  onBrowse: () => void
  onRetry: () => void
  engineStatus?: string
  engineProgress?: number
  engineReady?: boolean
  downloadPaused?: boolean
  onContinueDownload?: () => void
}

export function VisitOverlay({
  mini,
  gallery,
  state,
  touchMode = false,
  onResume,
  onHome,
  onBrowse,
  onRetry,
  engineStatus,
  engineProgress = 0,
  engineReady = false,
  downloadPaused = false,
  onContinueDownload,
}: OverlayProps) {
  const ref = useDialogFocus<HTMLDivElement>()
  const { loaded, total } = getInitialLoadProgress(state)
  const problemCount = Object.values(state.loadedArtworks).filter(
    (result) => result === 'failed',
  ).length
  const progress = Math.min(
    100,
    Math.round(((loaded + Number(state.controllerReady)) / (total + 1)) * 100),
  )
  const loading = state.mode === 'loading'
  const error = state.mode === 'error'
  const ready = state.mode === 'ready'
  return (
    <div className="visit-overlay">
      <div
        className="visit-dialog"
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="visit-dialog-title"
        tabIndex={-1}
      >
        <p className="eyebrow">
          {loading
            ? 'PREPARING YOUR VISIT'
            : error
              ? 'VISIT UNAVAILABLE'
              : ready
                ? `ROOM ${findRoom(gallery, gallery.spawnRoomId).number} / READY`
                : 'TAKE YOUR TIME'}
        </p>
        <h2 id="visit-dialog-title">
          {loading
            ? 'Opening the gallery.'
            : error
              ? 'We couldn’t open the gallery.'
              : ready
                ? 'Make yourself at home.'
                : 'Visit paused.'}
        </h2>
        {loading ? (
          <>
            <p role="status">
              {state.controllerReady
                ? 'Preparing artworks. You can enter shortly…'
                : 'Downloading and verifying the 3D engine…'}{' '}
              {loaded}/{total} works
            </p>
            {engineStatus && !state.controllerReady && <p role="status">{engineStatus}</p>}
            {!engineReady && (
              <>
                <progress aria-label="Engine download progress" max={100} value={engineProgress} />
                <p className="visit-dialog__subtle">
                  {engineProgress}% of the complete engine verified
                </p>
              </>
            )}
            {downloadPaused && (
              <button className="button button--primary" type="button" onClick={onContinueDownload}>
                Continue download
              </button>
            )}
            {state.controllerReady && (
              <progress aria-label="Gallery loading progress" max={100} value={progress} />
            )}
            <p className="visit-dialog__subtle">
              {state.controllerReady
                ? `${progress}% room preparation complete.`
                : 'The first engine download may take longer on a slow connection.'}{' '}
              Verified parts are saved.
            </p>
          </>
        ) : error ? (
          <p role="alert">
            {state.message ??
              'The gallery couldn’t be loaded. Try again or browse the collection instead.'}
          </p>
        ) : (
          <>
            <p>
              {ready
                ? mini
                  ? touchMode
                    ? 'Walk up to either long side of the bench and face it. Tap Sit down, drag to look around and tap Stand up to walk again.'
                    : 'Face the bench from either long side and press F to sit. Look around with the mouse, double-click to inspect a work and press F to stand.'
                  : touchMode
                    ? 'Use the arrows to walk, drag the gallery to look around, and double-tap a work to inspect it.'
                    : 'Select Start exploring to capture the mouse. Explore the connected rooms, and use the HUD to see adjacent rooms and changes in level. Press Esc or P to take a break.'
                : 'Your place is saved while this visit remains open. Resume when you’re ready.'}
            </p>
            <ControlsGuide touchMode={touchMode} />
            {ready && loaded < total && (
              <p className="visit-dialog__subtle" role="status">
                Remaining artwork images will appear while you explore.
              </p>
            )}
            {problemCount > 0 && (
              <p className="visit-dialog__subtle">
                {problemCount} artwork {problemCount === 1 ? 'image is' : 'images are'} unavailable;
                the gallery is still open.
              </p>
            )}
            {state.message && (
              <p className="visit-dialog__error" role="alert">
                {state.message} Try again, or browse without 3D.
              </p>
            )}
          </>
        )}
        <div className="visit-dialog__actions">
          {error ? (
            <button
              className="button button--primary"
              onClick={state.requiresReload ? () => window.location.reload() : onRetry}
              type="button"
              data-initial-focus
            >
              {state.requiresReload ? 'Reload page' : 'Try again'}
            </button>
          ) : (
            !loading && (
              <button
                className="button button--primary"
                onClick={onResume}
                type="button"
                disabled={!state.controllerReady}
                data-initial-focus
              >
                {ready ? 'Start exploring' : 'Resume visit'} <span aria-hidden="true">↗</span>
              </button>
            )
          )}
          <button className="button button--outline" onClick={onBrowse} type="button">
            Browse collection
          </button>
          {error && !state.requiresReload && (
            <button type="button" className="text-link" onClick={() => window.location.reload()}>
              Reload page
            </button>
          )}
          <button
            className="text-link"
            aria-label={loading ? 'Cancel and return home' : 'Exit to home'}
            onClick={onHome}
            type="button"
          >
            {loading ? 'Cancel and return home' : 'بازگشت به خانه و همهٔ گالری‌ها'}
          </button>
        </div>
        {!loading && (
          <>
            <GalleryMenu />
            <a href="/#galleries" className="text-link" lang="fa" dir="rtl">
              انتخاب گالری و درخواست اجاره
            </a>
          </>
        )}
      </div>
    </div>
  )
}

export function VisitHUD({
  catalog,
  state,
  onPause,
  touchMode = false,
}: {
  catalog: GalleryCatalog
  state: VisitState
  onPause: () => void
  touchMode?: boolean
}) {
  const { gallery, artworks } = catalog
  const location = state.location
  const currentRoom = location?.kind === 'room' ? findRoom(gallery, location.roomId) : null
  const passage =
    location?.kind === 'passage'
      ? gallery.passages.find((entry) => entry.id === location.passageId)
      : null
  const roomArtworks = currentRoom
    ? artworks.filter((artwork) => artwork.placement.roomId === currentRoom.id)
    : []
  const pending = roomArtworks.filter((artwork) => !(artwork.id in state.loadedArtworks)).length
  const failed = roomArtworks.filter(
    (artwork) => state.loadedArtworks[artwork.id] === 'failed',
  ).length
  const connectedRooms = currentRoom
    ? gallery.passages
        .filter((entry) => entry.fromRoomId === currentRoom.id || entry.toRoomId === currentRoom.id)
        .map((entry) =>
          findRoom(
            gallery,
            entry.fromRoomId === currentRoom.id ? entry.toRoomId : entry.fromRoomId,
          ),
        )
    : []
  const roomLabel = currentRoom
    ? `Room ${currentRoom.number} · ${currentRoom.title}`
    : passage
      ? `${passage.steps ? 'Stairs' : 'Passage'} ${findRoom(gallery, passage.fromRoomId).number} ↔ ${findRoom(gallery, passage.toRoomId).number}`
      : 'Gallery'
  return (
    <>
      <header className="visit-hud">
        <div>
          <p className="eyebrow">{gallery.title.toUpperCase()}</p>
          <strong data-testid="gallery-location" role="status">
            {roomLabel}
          </strong>
          {currentRoom && (
            <>
              <span className="visit-hud__count">
                {currentRoom.center[1] > 0
                  ? 'Upper level'
                  : currentRoom.center[1] < 0
                    ? 'Basement'
                    : 'Ground level'}
              </span>
              {connectedRooms.length > 0 && (
                <span className="visit-hud__count">
                  Connections:{' '}
                  {connectedRooms
                    .map(
                      (room) =>
                        `Room ${room.number}${currentRoom.center[1] < room.center[1] ? ' ↑' : currentRoom.center[1] > room.center[1] ? ' ↓' : ''}`,
                    )
                    .join(' · ')}
                </span>
              )}
            </>
          )}
          {pending > 0 && (
            <span className="visit-hud__count" role="status">
              Loading room artworks…
            </span>
          )}
          {failed > 0 && (
            <span className="visit-hud__count">
              {failed} image{failed === 1 ? '' : 's'} unavailable
            </span>
          )}
          <span className="visit-hud__count">
            {state.viewedIds.length} / {state.totalArtworks} viewed
          </span>
        </div>
        <button
          className="visit-hud__pause"
          onClick={onPause}
          type="button"
          aria-label="Pause visit"
        >
          <span aria-hidden="true">Ⅱ</span> Pause {!touchMode && <kbd>P</kbd>}
        </button>
      </header>
      {state.mode === 'exploring' && (
        <>
          <div className="gallery-crosshair" aria-hidden="true" />
          {!touchMode && (
            <>
              <div className="visit-hint">
                {passage ? (
                  passage.steps ? (
                    'Walk up or down the stairs to change levels'
                  ) : (
                    'Walk through the passage to the next room'
                  )
                ) : roomArtworks.length > 0 ? (
                  <>
                    Double-click a work or press <kbd>E</kbd> to inspect
                  </>
                ) : (
                  'There are no works on display.'
                )}
              </div>
              <div className="visit-controls-strip">
                <span>
                  <kbd>WASD</kbd> Move
                </span>
                <span>Mouse look</span>
                <span>
                  <kbd>Esc</kbd> Pause
                </span>
              </div>
            </>
          )}
        </>
      )}
    </>
  )
}
