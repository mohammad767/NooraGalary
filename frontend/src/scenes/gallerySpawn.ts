import {
  PLAYER_EYE_HEIGHT,
  PLAYER_HALF_HEIGHT,
  PLAYER_RADIUS,
} from '../controllers/first-person/constants'
import { getGallerySpawn } from '../features/gallery/galleryLayout'
import type { GalleryDefinition, Position3 } from '../features/gallery/gallery.types'

export function createGallerySpawn(gallery: GalleryDefinition) {
  const playerSpawnPosition = getGallerySpawn(gallery, PLAYER_RADIUS + PLAYER_HALF_HEIGHT)
  const cameraSpawnPosition: Position3 = [
    playerSpawnPosition[0],
    playerSpawnPosition[1] + PLAYER_EYE_HEIGHT,
    playerSpawnPosition[2],
  ]
  const cameraSpawnRotation: Position3 = [0, gallery.spawnYaw, 0]
  return { playerSpawnPosition, cameraSpawnPosition, cameraSpawnRotation }
}
