import type { GalleryDefinition } from './gallery.types'

export const gallery: GalleryDefinition = {
  id: 'noora-gallery',
  title: 'NooraGalary',
  spawnRoomId: 'main-gallery',
  spawnLocalXZ: [0, -5.5],
  spawnYaw: Math.PI,
  rooms: [
    {
      id: 'main-gallery',
      number: '01',
      title: 'Light & landscape',
      center: [0, 0, 0],
      width: 12,
      length: 16,
      height: 4.5,
      theme: { floor: '#62594c', wall: '#eee6d6', ceiling: '#f2eadb', light: '#ffe1b4' },
    },
    {
      id: 'print-portrait',
      number: '02',
      title: 'Print & portrait',
      center: [0, 0, 19],
      width: 10,
      length: 14,
      height: 4.5,
      theme: { floor: '#555a53', wall: '#dce4dd', ceiling: '#edf0e8', light: '#e0f6db' },
    },
    {
      id: 'color-form',
      number: '03',
      title: 'Colour & form',
      center: [0, 2.4, 44],
      width: 12,
      length: 16,
      height: 4.5,
      theme: { floor: '#544e4e', wall: '#e4d9d7', ceiling: '#f4e8e4', light: '#ffdfcd' },
    },
  ],
  passages: [
    {
      id: 'passage-01-02',
      fromRoomId: 'main-gallery',
      toRoomId: 'print-portrait',
      width: 2.4,
      height: 2.8,
    },
    {
      id: 'passage-02-03',
      fromRoomId: 'print-portrait',
      toRoomId: 'color-form',
      width: 2.4,
      height: 2.8,
      steps: 12,
    },
  ],
}
