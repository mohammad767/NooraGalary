import { useCallback, useMemo, useState } from 'react'
import ArtworkInfoPanel from '../features/artworks/components/ArtworkInfoPanel'
import { mockArtworks } from '../features/artworks/data/mockArtworks'
import useArtworkSelection from '../features/artworks/hooks/useArtworkSelection'
import GalleryCanvas from '../scenes/GalleryCanvas'
import './App.css'

function App() {
  const { selectedArtworkId, selectArtwork, clearSelection } = useArtworkSelection()
  const [controllerEnabled, setControllerEnabled] = useState(true)
  const [isPointerLocked, setIsPointerLocked] = useState(false)
  const [pointerLockError, setPointerLockError] = useState<string | null>(null)
  const [resumeRequest, setResumeRequest] = useState<(() => Promise<void>) | null>(null)

  const selectedArtwork = useMemo(
    () => mockArtworks.find((artwork) => artwork.id === selectedArtworkId) ?? null,
    [selectedArtworkId],
  )

  const handleArtworkSelect = useCallback(
    (artworkId: string) => {
      selectArtwork(artworkId)
      setControllerEnabled(false)
    },
    [selectArtwork],
  )

  const handleArtworkClose = useCallback(() => {
    clearSelection()
    setControllerEnabled(true)

    // The close-button click is a user gesture, so Pointer Lock can be requested here.
    if (resumeRequest) {
      void resumeRequest()
    }
  }, [clearSelection, resumeRequest])

  const handleResumeRequestReady = useCallback(
    (request: (() => Promise<void>) | null) => {
      setResumeRequest(() => request)
    },
    [],
  )

  return (
    <main className="app">
      <GalleryCanvas
        controllerEnabled={controllerEnabled}
        onArtworkSelect={handleArtworkSelect}
        onPointerLockChange={setIsPointerLocked}
        onPointerLockError={setPointerLockError}
        onResumeRequestReady={handleResumeRequestReady}
      />

      <header className="app__header">
        <p className="app__eyebrow">VIRTUAL ART GALLERY</p>
        <h1>NooraGalary</h1>
        <p className="app__description">
          An immersive digital space for exploring and experiencing art.
        </p>
      </header>

      {isPointerLocked && !selectedArtwork && (
        <>
          <div aria-hidden="true" className="gallery-crosshair" />
          <div className="gallery__interaction-hint">Aim at an artwork and press E to inspect</div>
        </>
      )}

      {!isPointerLocked && controllerEnabled && !selectedArtwork && (
        <div className="gallery__start-hint">
          {pointerLockError ?? 'Click inside the gallery to start exploring'}
        </div>
      )}

      {selectedArtwork && (
        <ArtworkInfoPanel
          key={selectedArtwork.id}
          artwork={selectedArtwork}
          onClose={handleArtworkClose}
        />
      )}

      <div className="app__status">WASD Move · E Inspect · Esc Release Mouse</div>
    </main>
  )
}

export default App
