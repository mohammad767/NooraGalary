import { lazy, Suspense } from 'react'

const Switcher = lazy(() => import('../../mini/GallerySwitcher'))

export default function GalleryMenu() {
  return (
    <Suspense fallback={null}>
      <Switcher />
    </Suspense>
  )
}
