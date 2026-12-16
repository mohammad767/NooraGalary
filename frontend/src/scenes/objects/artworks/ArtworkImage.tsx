import { useEffect, useState } from 'react'
import { SRGBColorSpace, TextureLoader, type Texture } from 'three'

interface ArtworkImageProps {
  artworkId: string
  imageUrl: string
  width: number
  height: number
  onAspectRatioChange: (aspectRatio: number) => void
}

function ArtworkImage({
  artworkId,
  imageUrl,
  width,
  height,
  onAspectRatioChange,
}: ArtworkImageProps) {
  const [texture, setTexture] = useState<Texture | null>(null)
  const [hasError, setHasError] = useState(false)

  useEffect(() => {
    let isActive = true
    const loader = new TextureLoader()
    const loadedTexture = loader.load(
      imageUrl,
      (loaded) => {
        if (!isActive) {
          loaded.dispose()
          return
        }

        loaded.colorSpace = SRGBColorSpace
        setTexture(loaded)

        const image = loaded.image as HTMLImageElement
        if (image.width > 0 && image.height > 0) {
          onAspectRatioChange(image.width / image.height)
        }
      },
      undefined,
      () => {
        if (isActive) {
          setHasError(true)
        }
      },
    )

    return () => {
      isActive = false
      loadedTexture.dispose()
    }
  }, [imageUrl, onAspectRatioChange])

  return (
    <mesh userData={{ artworkId }} position={[0, 0, 0.065]}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial
        color={texture ? '#ffffff' : hasError ? '#493c35' : '#82796d'}
        map={texture ?? undefined}
        toneMapped={false}
      />
    </mesh>
  )
}

export default ArtworkImage
