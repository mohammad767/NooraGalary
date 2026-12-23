import { useEffect, useMemo } from 'react'
import { useLoader } from '@react-three/fiber'
import { SRGBColorSpace, TextureLoader } from 'three'

interface ArtworkImageProps {
  artworkId: string
  imageUrl: string
  width: number
  height: number
  onAspectRatioChange: (aspectRatio: number) => void
  onLoaded: () => void
}

function ArtworkImage({
  artworkId,
  imageUrl,
  width,
  height,
  onAspectRatioChange,
  onLoaded,
}: ArtworkImageProps) {
  const loadedTexture = useLoader(TextureLoader, imageUrl)

  // Clone the cached texture so this component never mutates useLoader's shared result.
  const texture = useMemo(() => {
    const artworkTexture = loadedTexture.clone()
    artworkTexture.colorSpace = SRGBColorSpace
    artworkTexture.needsUpdate = true
    return artworkTexture
  }, [loadedTexture])

  useEffect(() => {
    const image = loadedTexture.image as HTMLImageElement

    if (image.naturalWidth > 0 && image.naturalHeight > 0) {
      onAspectRatioChange(image.naturalWidth / image.naturalHeight)
    }
    onLoaded()
  }, [loadedTexture, onAspectRatioChange, onLoaded])

  useEffect(() => {
    return () => {
      texture.dispose()
    }
  }, [texture])

  return (
    <mesh userData={{ artworkId }} position={[0, 0, 0.065]}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  )
}

export default ArtworkImage
