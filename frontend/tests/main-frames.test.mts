import test from 'node:test'
import assert from 'node:assert/strict'
import { gallery } from '../src/features/gallery/galleryData.ts'
import { mockArtworks } from '../src/features/artworks/data/mockArtworks.ts'
import { mainFrames } from '../src/features/artworks/utils/mainFrames.ts'
import { fitMount } from '../src/mini/definition.ts'
import {
  PLAYER_HALF_HEIGHT,
  PLAYER_RADIUS,
  PLAYER_EYE_HEIGHT,
} from '../src/controllers/first-person/constants.ts'

test('standing eye level and automatic frame clearance in every main room', () => {
  assert.equal(PLAYER_HALF_HEIGHT + PLAYER_RADIUS + PLAYER_EYE_HEIGHT, 1.78)
  let count = 0
  for (const room of gallery.rooms) {
    const originals = mockArtworks.filter((w) => w.placement.roomId === room.id)
    const frames = mainFrames(gallery, room, originals)
    for (const work of frames) {
      const {
        mount,
        position: [x, y, z],
      } = work.placement
      assert.ok(mount)
      const [width, height] = mount
      assert.ok(width > 1.45 && height > 1.55, room.id + ' ' + mount)
      assert.ok(Math.abs(z) + width / 2 < room.length / 2)
      assert.ok(height / 2 < Math.min(y, room.height - y))
      for (const other of frames) {
        const q = other.placement
        if (other !== work && x === q.position[0])
          assert.ok(Math.abs(z - q.position[2]) > (width + q.mount![0]) / 2)
      }
      for (const ratio of [0.25, 0.75, 1, 1.8, 4]) {
        const { imageWidth: w, imageHeight: h } = fitMount(width - 0.09, height - 0.09, ratio)
        assert.ok(w < width && h < height && Math.abs(w / h - ratio) < 1e-8)
      }
      count++
    }
    assert.equal(mainFrames({ ...gallery, id: 'mini-modern' }, room, originals), originals)
  }
  assert.equal(count, 24)
})
test('manual studio frame is preserved', () => {
  const work = {
    ...mockArtworks[0],
    placement: { ...mockArtworks[0].placement, mount: [1.2, 1.6] as [number, number] },
  }
  assert.equal(mainFrames(gallery, gallery.rooms[0], [work])[0], work)
})
