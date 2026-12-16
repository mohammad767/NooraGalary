import { useCallback, useState } from 'react'

function useArtworkSelection() {
  const [selectedArtworkId, setSelectedArtworkId] = useState<string | null>(null)

  const selectArtwork = useCallback((artworkId: string) => {
    setSelectedArtworkId(artworkId)
  }, [])

  const clearSelection = useCallback(() => {
    setSelectedArtworkId(null)
  }, [])

  return {
    selectedArtworkId,
    selectArtwork,
    clearSelection,
  }
}

export default useArtworkSelection
