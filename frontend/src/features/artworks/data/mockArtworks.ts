import type { Artwork } from '../types/artwork.types'

export const mockArtworks: Artwork[] = [
  {
    id: 'quiet-study',
    title: 'Quiet Study',
    description:
      'A study of stillness, light, and the quiet relationship between a subject and its surroundings.',
    artistName: 'Elena Moreau',
    imageUrl:
      'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?auto=format&fit=crop&w=900&q=85',
    year: 2021,
    medium: 'Oil on canvas',
    dimensions: '70 × 90 cm',
    placement: {
      roomId: 'main-gallery',
      position: [-5.82, 2.35, -4.6],
      rotation: [0, Math.PI / 2, 0],
      scale: 1,
    },
  },
  {
    id: 'golden-hour',
    title: 'Golden Hour',
    description:
      'Warm tones and layered brushwork capture the fleeting atmosphere of late afternoon.',
    artistName: 'Daniel Hart',
    imageUrl:
      'https://images.unsplash.com/photo-1577083552431-6e5fd01aa342?auto=format&fit=crop&w=900&q=85',
    year: 2020,
    medium: 'Acrylic on canvas',
    dimensions: '60 × 80 cm',
    placement: {
      roomId: 'main-gallery',
      position: [-5.82, 2.35, 0],
      rotation: [0, Math.PI / 2, 0],
      scale: 1,
    },
  },
  {
    id: 'blue-distance',
    title: 'Blue Distance',
    description:
      'An abstract landscape built from cool colors, open space, and a restrained visual rhythm.',
    artistName: 'Mira Sol',
    imageUrl:
      'https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?auto=format&fit=crop&w=900&q=85',
    year: 2023,
    medium: 'Mixed media',
    dimensions: '75 × 100 cm',
    placement: {
      roomId: 'main-gallery',
      position: [-5.82, 2.35, 4.6],
      rotation: [0, Math.PI / 2, 0],
      scale: 1,
    },
  },
  {
    id: 'form-and-shadow',
    title: 'Form and Shadow',
    description:
      'A composition exploring the contrast between geometric structure and soft natural forms.',
    artistName: 'Noah Bennett',
    imageUrl:
      'https://images.unsplash.com/photo-1577083288073-40892c0860a4?auto=format&fit=crop&w=900&q=85',
    year: 2019,
    medium: 'Oil and charcoal',
    dimensions: '65 × 85 cm',
    placement: {
      roomId: 'main-gallery',
      position: [5.82, 2.35, -4.6],
      rotation: [0, -Math.PI / 2, 0],
      scale: 1,
    },
  },
  {
    id: 'after-the-rain',
    title: 'After the Rain',
    description:
      'A quiet visual impression of a landscape just after rainfall, with reflected light and softened edges.',
    artistName: 'Amelia Rose',
    imageUrl:
      'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=900&q=85',
    year: 2022,
    medium: 'Oil on linen',
    dimensions: '80 × 100 cm',
    placement: {
      roomId: 'main-gallery',
      position: [5.82, 2.35, 0],
      rotation: [0, -Math.PI / 2, 0],
      scale: 1,
    },
  },
  {
    id: 'open-composition',
    title: 'Open Composition',
    description:
      'A contemporary composition where color fields and texture invite a slower, closer look.',
    artistName: 'Lucas Reed',
    imageUrl:
      'https://images.unsplash.com/photo-1579783901586-d88db74b4fe4?auto=format&fit=crop&w=900&q=85',
    year: 2024,
    medium: 'Acrylic and texture',
    dimensions: '70 × 90 cm',
    placement: {
      roomId: 'main-gallery',
      position: [5.82, 2.35, 4.6],
      rotation: [0, -Math.PI / 2, 0],
      scale: 1,
    },
  },
]
