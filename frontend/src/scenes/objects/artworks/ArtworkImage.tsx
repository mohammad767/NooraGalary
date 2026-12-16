import { useEffect } from 'react'
import { useLoader } from '@react-three/fiber'
import { SRGBColorSpace, TextureLoader } from 'three'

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
  const texture = useLoader(TextureLoader, imageUrl)

  // Artwork images are color data, so render them in the sRGB color space.
  if (texture.colorSpace !== SRGBColorSpace) {
    texture.colorSpace = SRGBColorSpace
    texture.needsUpdate = true
  }

  useEffect(() => {
    const image = texture.image as HTMLImageElement

    if (image.naturalWidth > 0 && image.naturalHeight > 0) {
      onAspectRatioChange(image.naturalWidth / image.naturalHeight)
    }
  }, [texture, onAspectRatioChange])

  return (
    <mesh userData={{ artworkId }} position={[0, 0, 0.065]}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  )
}

export default ArtworkImage
