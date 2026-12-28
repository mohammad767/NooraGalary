import { lazy, Suspense } from 'react'

// Keep preview links and styling out of the public build.
const Switcher = import.meta.env.DEV ? lazy(() => import('../../mini/GallerySwitcher')) : null

export default function GalleryMenu() {
  return Switcher ? (
    <Suspense fallback={null}>
      <Switcher />
    </Suspense>
  ) : null
}
