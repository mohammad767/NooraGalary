import { Physics } from '@react-three/rapier'
import { Suspense, type ReactNode } from 'react'

interface GalleryPhysicsProps {
  children: ReactNode
}

function GalleryPhysics({ children }: GalleryPhysicsProps) {
  return (
    <Suspense fallback={null}>
      <Physics gravity={[0, -9.81, 0]} colliders={false} updatePriority={-2}>
        {children}
      </Physics>
    </Suspense>
  )
}

export default GalleryPhysics
