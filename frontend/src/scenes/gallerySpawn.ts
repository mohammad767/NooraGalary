import {
  PLAYER_EYE_HEIGHT,
  PLAYER_HALF_HEIGHT,
  PLAYER_RADIUS,
} from '../controllers/first-person/constants'
import { gallery } from '../features/gallery/galleryData'
import { getGallerySpawn } from '../features/gallery/galleryLayout'
import type { Position3 } from '../features/gallery/gallery.types'

export const playerSpawnPosition = getGallerySpawn(gallery, PLAYER_RADIUS + PLAYER_HALF_HEIGHT)
export const cameraSpawnPosition: Position3 = [
  playerSpawnPosition[0],
  playerSpawnPosition[1] + PLAYER_EYE_HEIGHT,
  playerSpawnPosition[2],
]
export const cameraSpawnRotation: Position3 = [0, gallery.spawnYaw, 0]
