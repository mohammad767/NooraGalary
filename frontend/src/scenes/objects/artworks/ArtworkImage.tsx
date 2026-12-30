import { useEffect, useState } from 'react'
import { SRGBColorSpace, TextureLoader, type Texture } from 'three'

interface ArtworkImageProps {
  lamp?: boolean
  artworkId: string
  imageUrl: string
  width: number
  height: number
  onAspectRatioChange: (aspectRatio: number) => void
  onLoaded: () => void
  onFailed: () => void
}

type ImageState =
  { status: 'loading' } | { status: 'loaded'; texture: Texture } | { status: 'failed' }

function ArtworkImage({
  lamp,
  artworkId,
  imageUrl,
  width,
  height,
  onAspectRatioChange,
  onLoaded,
  onFailed,
}: ArtworkImageProps) {
  const [image, setImage] = useState<ImageState>({ status: 'loading' })

  useEffect(() => {
    // Each mounted artwork owns its texture. No permanent useLoader cache or shared mutable texture.
    let active = true
    let settled = false
    const fail = (reason: unknown) => {
      if (!active || settled) return
      settled = true
      window.clearTimeout(timeout)
      console.warn(`Artwork image unavailable: ${artworkId}`, reason)
      setImage({ status: 'failed' })
      onFailed()
    }
    const timeout = window.setTimeout(() => fail('Image load timed out'), 45000)
    const texture = new TextureLoader().load(
      imageUrl,
      (loaded) => {
        if (!active || settled) {
          loaded.dispose()
          return
        }
        settled = true
        window.clearTimeout(timeout)
        loaded.colorSpace = SRGBColorSpace
        loaded.needsUpdate = true
        const source = loaded.image as HTMLImageElement
        if (source.naturalWidth > 0 && source.naturalHeight > 0) {
          onAspectRatioChange(source.naturalWidth / source.naturalHeight)
        }
        setImage({ status: 'loaded', texture: loaded })
        onLoaded()
      },
      undefined,
      fail,
    )
    return () => {
      active = false
      window.clearTimeout(timeout)
      texture.dispose()
    }
  }, [artworkId, imageUrl, onAspectRatioChange, onLoaded, onFailed])

  return (
    <mesh userData={{ artworkId }} position={[0, 0, 0.065]}>
      <planeGeometry args={[width, height]} />
      {image.status === 'loaded' ? (
        // Map presence affects shader compilation: mount a fresh material for the loaded texture.
        <meshBasicMaterial
          key={image.texture.uuid}
          map={image.texture}
          color={lamp === false ? '#d9d4cd' : '#ffffff'}
          toneMapped={false}
        />
      ) : (
        <meshBasicMaterial
          key="placeholder"
          color={image.status === 'failed' ? '#5b5148' : '#82796d'}
        />
      )}
    </mesh>
  )
}

export default ArtworkImage
