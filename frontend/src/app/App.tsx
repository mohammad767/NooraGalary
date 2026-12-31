import { studioOrigin } from '../services/catalog/provider'
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react'
import ArtworkInfoPanel from '../features/artworks/components/ArtworkInfoPanel'
import { useGalleryCatalog } from '../hooks/useGalleryCatalog'
import { useExhibitions } from '../hooks/useExhibitions'
import { directVisit, galleryLinkActive, homeUrl } from '../mini/samples'
import type { GalleryCatalog } from '../services/catalog/types'
import CatalogGate from './components/CatalogGate'
import { getMountedRoomIds } from '../features/gallery/galleryLayout'
import type { GalleryLocation } from '../features/gallery/gallery.types'
import {
  canControl,
  initialVisitState,
  isSceneMounted,
  visitReducer,
} from '../features/visit/visitState'
import LandingPage, { PublicHome } from './components/LandingPage'
import CollectionPage from './components/CollectionPage'
import { VisitHUD, VisitOverlay } from './components/VisitOverlays'
import TouchControls from './components/TouchControls'
import { createTouchInput, prefersTouchControls } from '../controllers/touch/touchInput'
import GalleryErrorBoundary from '../scenes/GalleryErrorBoundary'
import { loadGalleryEngine } from '../scenes/galleryEngineLoad'
import { prepareEngineDelivery, downloadEngineAssets } from '../scenes/engineDelivery'
import './App.css'

// Only a requested visit may start downloading the engine.
const RentalPage = lazy(() => import('../mini/RentalPage'))
function loadGalleryCanvas() {
  return loadGalleryEngine(async () => {
    await prepareEngineDelivery()
    return import('../scenes/GalleryCanvas')
  })
}

const GalleryCanvas = lazy(loadGalleryCanvas)
const Studio = lazy(() => import('../studio/Studio'))
function RentalEntry({ style }: { style: string }) {
  const origin = studioOrigin(import.meta.env, location.origin)
  useEffect(() => {
    if (origin) location.replace(origin + '/?rent=' + encodeURIComponent(style))
  }, [origin, style])
  return origin ? <p role="status">در حال باز کردن فرم اجاره…</p> : <RentalPage initial={style} />
}
function App() {
  if (/^\/dashboard\/(admin|artist)\/?$/.test(location.pathname))
    return (
      <Suspense fallback={<p role="status">در حال دریافت پنل…</p>}>
        <Studio />
      </Suspense>
    )
  const params = new URLSearchParams(location.search)
  if (params.has('rent') && !params.has('exhibition'))
    return (
      <Suspense fallback={null}>
        <RentalEntry style={params.get('rent') ?? ''} />
      </Suspense>
    )
  return galleryLinkActive() ? <CatalogApp /> : <PublicHome />
}
function CatalogApp() {
  const { state, retry, preview, previewEnabled, openPreview, returnToLive } = useGalleryCatalog()
  if (state.status === 'loading' && new URLSearchParams(location.search).has('exhibition')) {
    return (
      <main className="catalog-gate">
        <p role="status">Checking exhibition availability…</p>
      </main>
    )
  }
  if (state.status !== 'ready') {
    return (
      <CatalogGate
        error={state.status === 'error' ? state.error : undefined}
        onRetry={retry}
        onPreview={previewEnabled && !preview ? openPreview : undefined}
        onLive={preview ? returnToLive : undefined}
        loadingPreview={preview}
      />
    )
  }
  const catalog = preview
    ? {
        ...state.catalog,
        gallery: { ...state.catalog.gallery, title: 'NooraGalary · Sample exhibition' },
      }
    : state.catalog
  return <GalleryApplication catalog={catalog} onLive={preview ? returnToLive : undefined} />
}

function GalleryApplication({ catalog, onLive }: { catalog: GalleryCatalog; onLive?: () => void }) {
  const { gallery, artworks } = catalog
  const spawnLocation = useMemo<GalleryLocation>(
    () => ({ kind: 'room', roomId: gallery.spawnRoomId }),
    [gallery],
  )
  const initialArtworkIds = useMemo(() => {
    const initialRooms = getMountedRoomIds(gallery, spawnLocation)
    return artworks
      .filter((artwork) => initialRooms.includes(artwork.placement.roomId))
      .map((artwork) => artwork.id)
  }, [gallery, artworks, spawnLocation])
  const [state, dispatch] = useReducer(visitReducer, initialVisitState, (initial) => {
    // A direct visit link skips the landing page. Pointer lock still needs a click.
    if (new URLSearchParams(location.search).get('collection') === '1')
      return visitReducer(initial, { type: 'collection' })
    if (directVisit(location.search)) {
      return visitReducer(initial, {
        type: 'start',
        totalArtworks: artworks.length,
        initialArtworkIds,
        location: spawnLocation,
      })
    }
    return initial
  })
  const [touchMode] = useState(() =>
    prefersTouchControls(
      window.matchMedia('(pointer: coarse)').matches,
      window.matchMedia('(any-pointer: fine)').matches,
      navigator.maxTouchPoints,
    ),
  )
  const [touchInput] = useState(createTouchInput)
  const handleTouchResume = useCallback(() => dispatch({ type: 'touch-resume' }), [])
  const [engineStatus, setEngineStatus] = useState('')
  const [engineProgress, setEngineProgress] = useState(0)
  const [engineReady, setEngineReady] = useState(false)
  const [downloadPaused, setDownloadPaused] = useState(false)
  const [downloadAttempt, setDownloadAttempt] = useState(0)
  const counted = useRef(false)
  useEffect(() => {
    const p = new URLSearchParams(location.search)
    if (
      state.mode !== 'exploring' ||
      counted.current ||
      onLive ||
      p.has('preview') ||
      (!p.has('exhibition') && import.meta.env.VITE_GALLERY_DATA_SOURCE !== 'api')
    )
      return
    counted.current = true
    void fetch('/api/v1/rental-requests/token/', { cache: 'no-store' })
      .then((r) => r.json())
      .then(({ token }) =>
        fetch(
          '/api/v1/studio/visit/' +
            (p.has('sample') ? 'sample-' + catalog.mini + '/?demo=1' : gallery.id + '/'),
          {
            method: 'POST',
            headers: { 'X-CSRFToken': token },
          },
        ),
      )
      .catch(() => {})
  }, [state.mode, gallery.id, onLive, catalog.mini])

  useEffect(() => {
    if (state.mode !== 'loading' || engineReady) return
    let active = true
    void downloadEngineAssets((status) => {
      if (!active) return
      if (status.type === 'progress') {
        setEngineProgress((previous) =>
          Math.max(
            previous,
            Math.floor((100 * status.verifiedBytes) / Math.max(status.totalBytes, 1)),
          ),
        )
        setEngineStatus(`Verified ${status.verifiedParts}/${status.totalParts} engine pieces`)
      } else {
        setEngineStatus(
          status.mirror
            ? 'Reconnecting through backup server…'
            : `Reconnecting (attempt ${status.attempt}/${status.attempts})…`,
        )
      }
    })
      .then((result) => {
        if (!active) return
        if (result === 'paused') {
          setDownloadPaused(true)
          setEngineStatus(
            'Connection interrupted. Verified pieces are saved. Continue downloading when ready.',
          )
        } else {
          setEngineReady(true)
          if (result === 'ready') setEngineProgress(100)
          setEngineStatus('Initializing the 3D engine…')
        }
      })
      .catch(() => {
        if (active) setDownloadPaused(true)
      })
    return () => {
      active = false
    }
  }, [state.mode, state.attempt, engineReady, downloadAttempt])

  const continueDownload = useCallback(() => {
    setDownloadPaused(false)
    setEngineStatus('Continuing from verified pieces…')
    setDownloadAttempt((value) => value + 1)
  }, [])

  useEffect(() => {
    if (!downloadPaused || state.mode !== 'loading' || engineReady) return
    // Reconnect automatically up to three rounds, or immediately when the
    // browser reports that connectivity returned. The button always works.
    const reconnect = () => continueDownload()
    window.addEventListener('online', reconnect)
    const timer = downloadAttempt < 3 ? window.setTimeout(reconnect, 10000) : undefined
    return () => {
      window.removeEventListener('online', reconnect)
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [downloadPaused, state.mode, engineReady, downloadAttempt, continueDownload])
  const requestLockRef = useRef<(() => Promise<void>) | null>(null)
  const showingCollection = state.mode === 'collection' || state.mode === 'collection-details'
  const directory = useExhibitions(
    (state.mode === 'landing' || showingCollection) &&
      !onLive &&
      import.meta.env.VITE_GALLERY_DATA_SOURCE === 'api' &&
      !['sample', 'exhibition', 'preview'].some((key) =>
        new URLSearchParams(location.search).has(key),
      ),
  )
  const openGalleries = directory?.program?.current
  const selectedCatalog =
    openGalleries?.find((c) => c.artworks.some((a) => a.id === state.selectedId)) ?? catalog
  const selectedArtwork = selectedCatalog.artworks.find(
    (artwork) => artwork.id === state.selectedId,
  )
  useEffect(() => {
    if (state.mode === 'collection-details' && !selectedArtwork) dispatch({ type: 'close-details' })
  }, [state.mode, selectedArtwork])
  const sceneMounted = isSceneMounted(state.mode)
  const home = useCallback(() => {
    if (galleryLinkActive()) return location.assign(homeUrl())
    window.scrollTo(0, 0)
    dispatch({ type: 'home' })
  }, [])
  const browse = useCallback(() => {
    if (location.hash === '#exhibitions' || location.hash === '#galleries')
      history.replaceState(history.state, '', location.pathname + location.search)
    window.scrollTo(0, 0)
    dispatch({ type: 'collection' })
  }, [])
  const enter = useCallback(() => {
    setEngineStatus('')
    setEngineProgress(0)
    setEngineReady(false)
    setDownloadPaused(false)
    setDownloadAttempt(0)
    dispatch({
      type: 'start',
      totalArtworks: artworks.length,
      initialArtworkIds,
      location: spawnLocation,
    })
  }, [artworks, initialArtworkIds, spawnLocation])
  const handleSelect = useCallback(
    (id: string) => {
      if (
        artworks.some((artwork) => artwork.id === id) ||
        openGalleries?.some((c) => c.artworks.some((a) => a.id === id))
      )
        dispatch({ type: 'inspect', id })
    },
    [artworks, openGalleries],
  )
  const handlePointerLockChange = useCallback(
    (locked: boolean) => dispatch({ type: 'pointer-change', locked }),
    [],
  )
  const handlePointerError = useCallback(
    (message: string) => dispatch({ type: 'pointer-error', message }),
    [],
  )
  const handleResumeRequestReady = useCallback((request: (() => Promise<void>) | null) => {
    requestLockRef.current = request
    dispatch({ type: 'controller-ready', ready: request !== null })
  }, [])
  const handleArtworkSettled = useCallback((id: string, result: 'loaded' | 'failed') => {
    dispatch({ type: 'asset-settled', id, result })
  }, [])
  const handleArtworkReleased = useCallback(
    (id: string) => dispatch({ type: 'asset-released', id }),
    [],
  )
  const handleLocationChange = useCallback(
    (location: GalleryLocation) => dispatch({ type: 'location-change', location }),
    [],
  )
  const handleSceneError = useCallback(
    (message: string, requiresReload = false) =>
      dispatch({ type: 'failure', message, requiresReload }),
    [],
  )

  const requestResume = useCallback(() => {
    const request = requestLockRef.current
    if (request) void request()
    else handlePointerError('The room is not ready yet.')
  }, [handlePointerError])

  const closeDetails = useCallback(() => {
    dispatch({ type: 'close-details' })
    // Request lock in the click gesture, not after an effect; errors return to Pause.
    if (state.mode === 'inspecting') requestResume()
  }, [state.mode, requestResume])
  const dismissDetails = useCallback(() => dispatch({ type: 'close-details' }), [])
  const pause = useCallback(() => {
    if (touchMode) {
      touchInput.reset()
      dispatch({ type: 'touch-pause' })
      return
    }
    if (document.pointerLockElement) document.exitPointerLock()
    dispatch({ type: 'pointer-change', locked: false })
  }, [touchMode, touchInput])

  useEffect(() => {
    if (state.mode !== 'exploring') return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'KeyP' && !event.repeat) {
        event.preventDefault()
        pause()
      }
    }
    const onVisibilityChange = () => {
      if (document.hidden) pause()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('blur', pause)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('blur', pause)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [state.mode, pause])

  useEffect(() => {
    if (state.mode !== 'loading' || !engineReady) return
    const timeout = window.setTimeout(() => {
      handleSceneError(
        'The verified 3D engine could not initialize. Reload or browse the collection.',
        true,
      )
    }, 120000)
    return () => window.clearTimeout(timeout)
  }, [state.mode, engineReady, handleSceneError])

  // Keep the fast path (all initial paintings loaded), but a slow media host
  // must not prevent a visitor from entering a fully initialized physics scene.
  useEffect(() => {
    if (state.mode !== 'loading' || !state.controllerReady) return
    const timeout = window.setTimeout(
      () => dispatch({ type: 'continue-with-pending-artworks' }),
      4000,
    )
    return () => window.clearTimeout(timeout)
  }, [state.mode, state.controllerReady])

  const showingDetails = state.mode === 'inspecting' || state.mode === 'collection-details'

  if (state.mode === 'landing')
    return (
      <LandingPage
        directory={directory}
        gallery={gallery}
        artworks={artworks}
        onEnter={enter}
        onBrowse={browse}
        onSelect={handleSelect}
        onLive={onLive}
      />
    )

  if (showingCollection)
    return (
      <>
        <div inert={showingDetails}>
          <CollectionPage
            directory={directory}
            gallery={gallery}
            artworks={artworks}
            onHome={home}
            onEnter={enter}
            onSelect={handleSelect}
            onLive={onLive}
          />
        </div>
        {showingDetails && selectedArtwork && (
          <ArtworkInfoPanel
            key={selectedArtwork.id}
            artwork={selectedArtwork}
            gallery={selectedCatalog.gallery}
            onClose={closeDetails}
            onDismiss={dismissDetails}
            closeLabel="Back to collection"
          />
        )}
      </>
    )

  return (
    <main
      className={touchMode ? 'visit visit--touch' : 'visit'}
      id="main-content"
      aria-label={onLive ? 'Sample virtual gallery' : 'Virtual gallery'}
    >
      {sceneMounted && engineReady && (
        <GalleryErrorBoundary key={state.attempt} onError={handleSceneError}>
          <Suspense fallback={null}>
            <GalleryCanvas
              catalog={catalog}
              controllerEnabled={canControl(state.mode)}
              touchInput={touchMode ? touchInput : undefined}
              onTouchResume={handleTouchResume}
              onArtworkSelect={handleSelect}
              onPointerLockChange={handlePointerLockChange}
              onPointerLockError={handlePointerError}
              onResumeRequestReady={handleResumeRequestReady}
              onArtworkSettled={handleArtworkSettled}
              onArtworkReleased={handleArtworkReleased}
              onLocationChange={handleLocationChange}
              onError={handleSceneError}
            />
          </Suspense>
        </GalleryErrorBoundary>
      )}

      {state.mode === 'exploring' && (
        <>
          <VisitHUD catalog={catalog} state={state} onPause={pause} touchMode={touchMode} />
          {touchMode && <TouchControls input={touchInput} />}
        </>
      )}

      {['loading', 'ready', 'paused', 'error'].includes(state.mode) && (
        <VisitOverlay
          mini={!!catalog.mini}
          gallery={gallery}
          key={state.mode}
          state={state}
          touchMode={touchMode}
          onResume={requestResume}
          onHome={home}
          onBrowse={browse}
          onRetry={enter}
          engineStatus={engineStatus}
          engineProgress={engineProgress}
          engineReady={engineReady}
          downloadPaused={downloadPaused}
          onContinueDownload={continueDownload}
        />
      )}

      {state.mode === 'inspecting' && selectedArtwork && (
        <ArtworkInfoPanel
          key={selectedArtwork.id}
          artwork={selectedArtwork}
          gallery={gallery}
          onClose={closeDetails}
          onDismiss={dismissDetails}
          closeLabel="Continue visit"
        />
      )}
    </main>
  )
}

export default App
