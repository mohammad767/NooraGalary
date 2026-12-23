import { useDialogFocus } from '../../hooks/useDialogFocus'
import type { VisitState } from '../../features/visit/visitState'

export function ControlsGuide() {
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
          <kbd>E</kbd>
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
  state: VisitState
  onResume: () => void
  onHome: () => void
  onBrowse: () => void
  onRetry: () => void
}

export function VisitOverlay({ state, onResume, onHome, onBrowse, onRetry }: OverlayProps) {
  const ref = useDialogFocus<HTMLDivElement>()
  const loaded = Object.keys(state.loadedArtworks).length
  const problemCount = Object.values(state.loadedArtworks).filter(
    (result) => result === 'failed',
  ).length
  const progress = Math.min(
    100,
    Math.round(((loaded + Number(state.controllerReady)) / (state.totalArtworks + 1)) * 100),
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
                ? 'ROOM 01 / READY'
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
              Preparing the room and artworks… {loaded}/{state.totalArtworks} works
            </p>
            <progress aria-label="Gallery loading progress" max={100} value={progress} />
            <p className="visit-dialog__subtle">{progress}% complete</p>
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
                ? 'Select Start exploring to capture the mouse. Press Esc or P whenever you want to take a break.'
                : 'Your place is saved while this visit remains open. Resume when you’re ready.'}
            </p>
            <ControlsGuide />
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
              onClick={onRetry}
              type="button"
              data-initial-focus
            >
              Try again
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
          {error && (
            <button type="button" className="text-link" onClick={() => window.location.reload()}>
              Reload page
            </button>
          )}
          <button className="text-link" onClick={onHome} type="button">
            {loading ? 'Cancel and return home' : 'Exit to home'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function VisitHUD({ state, onPause }: { state: VisitState; onPause: () => void }) {
  return (
    <>
      <header className="visit-hud">
        <div>
          <p className="eyebrow">NOORAGALARY</p>
          <strong>Room 01</strong>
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
          <span aria-hidden="true">Ⅱ</span> Pause <kbd>P</kbd>
        </button>
      </header>
      {state.mode === 'exploring' && (
        <>
          <div className="gallery-crosshair" aria-hidden="true" />
          <div className="visit-hint">
            {state.totalArtworks > 0 ? (
              <>
                Aim at a work · press <kbd>E</kbd> to inspect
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
  )
}
