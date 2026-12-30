export type ArtworkVector3 = [number, number, number]

export interface ArtworkPlacement {
  roomId: string
  position: ArtworkVector3
  rotation: ArtworkVector3
  scale: number
  slotId?: string
  frame?: string
  tint?: string
  lamp?: boolean
  mount?: [number, number]
}

export interface Artwork {
  id: string
  title: string
  description: string
  artistName: string
  imageUrl: string
  sourceUrl?: string
  sourceCredit?: string
  dateDisplay?: string
  year?: number
  medium?: string
  dimensions?: string
  placement: ArtworkPlacement
}
