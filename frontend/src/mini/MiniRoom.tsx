import './bench.css'
import { lazy, type ReactNode } from 'react'
import type { MiniId } from './samples'
const rooms = {
  'mini-industrial': lazy(() => import('./Industrial')),
  'mini-luxury': lazy(() => import('./Luxury')),
  'mini-modern': lazy(() => import('./Modern')),
}
export default function MiniRoom({
  id,
  ...props
}: {
  id: MiniId
  children: ReactNode
  occupied: string[]
  adaptive: boolean
}) {
  const Room = rooms[id]
  return <Room {...props} />
}
