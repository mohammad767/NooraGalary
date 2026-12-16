import { useEffect, useState } from 'react'
import { SRGBColorSpace, Texture, type Texture as TextureType } from 'three'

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
  const [texture, setTexture] = useState<TextureType | null>(null)
  const [hasError, setHasError] = useState(false)

  useEffect(() => {
    let isActive = true
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.decoding = 'async'

    setTexture(null)
    setHasError(false)

    image.onload = () => {
      if (!isActive) {
        return
      }

      const nextTexture = new Texture(image)
      nextTexture.colorSpace = SRGBColorSpace
      nextTexture.needsUpdate = true

      setTexture(nextTexture)

      if (image.naturalWidth > 0 && image.naturalHeight > 0) {
        onAspectRatioChange(image.naturalWidth / image.naturalHeight)
      }
    }

    image.onerror = () => {
      if (isActive) {
        setHasError(true)
      }
    }

    image.src = imageUrl

    return () => {
      isActive = false
      image.onload = null
      image.onerror = null
      image.src = ''
    }
  }, [imageUrl, onAspectRatioChange])

  useEffect(() => {
    return () => {
      texture?.dispose()
    }
  }, [texture])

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
