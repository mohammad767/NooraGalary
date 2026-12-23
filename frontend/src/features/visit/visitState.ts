import type { GalleryLocation } from '../gallery/gallery.types'

export type VisitMode =
  | 'landing'
  | 'collection'
  | 'collection-details'
  | 'loading'
  | 'ready'
  | 'exploring'
  | 'paused'
  | 'inspecting'
  | 'error'

export interface VisitState {
  mode: VisitMode
  totalArtworks: number
  initialArtworkIds: string[] | null
  location: GalleryLocation | null
  loadedArtworks: Record<string, 'loaded' | 'failed'>
  controllerReady: boolean
  selectedId: string | null
  viewedIds: string[]
  message: string | null
  requiresReload: boolean
  attempt: number
}

export type VisitAction =
  | { type: 'home' }
  | { type: 'collection' }
  | {
      type: 'start'
      totalArtworks: number
      initialArtworkIds?: string[]
      location?: GalleryLocation
    }
  | { type: 'controller-ready'; ready: boolean }
  | { type: 'continue-with-pending-artworks' }
  | { type: 'asset-settled'; id: string; result: 'loaded' | 'failed' }
  | { type: 'asset-released'; id: string }
  | { type: 'location-change'; location: GalleryLocation }
  | { type: 'pointer-change'; locked: boolean }
  | { type: 'touch-resume' }
  | { type: 'touch-pause' }
  | { type: 'pointer-error'; message: string }
  | { type: 'inspect'; id: string }
  | { type: 'close-details' }
  | { type: 'failure'; message: string; requiresReload?: boolean }

export const initialVisitState: VisitState = {
  mode: 'landing',
  totalArtworks: 0,
  initialArtworkIds: null,
  location: null,
  loadedArtworks: {},
  controllerReady: false,
  selectedId: null,
  viewedIds: [],
  message: null,
  requiresReload: false,
  attempt: 0,
}

export function isSceneMounted(mode: VisitMode): boolean {
  return ['loading', 'ready', 'exploring', 'paused', 'inspecting'].includes(mode)
}

export function canControl(mode: VisitMode): boolean {
  return mode === 'exploring'
}

export function getInitialLoadProgress(state: VisitState) {
  const required = state.initialArtworkIds
  const total = required?.length ?? state.totalArtworks
  const loaded = required
    ? required.filter((id) => id in state.loadedArtworks).length
    : Object.keys(state.loadedArtworks).length
  return { loaded, total }
}

function readyIfSettled(state: VisitState): VisitState {
  const { loaded, total } = getInitialLoadProgress(state)
  if (state.mode === 'loading' && state.controllerReady && loaded >= total) {
    return { ...state, mode: 'ready' }
  }
  return state
}

export function visitReducer(state: VisitState, action: VisitAction): VisitState {
  switch (action.type) {
    case 'home':
      return { ...initialVisitState, attempt: state.attempt }
    case 'collection':
      return { ...initialVisitState, mode: 'collection', attempt: state.attempt }
    case 'start':
      return {
        ...initialVisitState,
        mode: 'loading',
        totalArtworks: action.totalArtworks,
        initialArtworkIds: action.initialArtworkIds ?? null,
        location: action.location ?? null,
        attempt: state.attempt + 1,
      }
    case 'controller-ready':
      return isSceneMounted(state.mode)
        ? readyIfSettled({ ...state, controllerReady: action.ready })
        : state
    case 'continue-with-pending-artworks':
      return state.mode === 'loading' && state.controllerReady ? { ...state, mode: 'ready' } : state
    case 'asset-settled':
      return isSceneMounted(state.mode)
        ? readyIfSettled({
            ...state,
            loadedArtworks: { ...state.loadedArtworks, [action.id]: action.result },
          })
        : state
    case 'asset-released': {
      if (!isSceneMounted(state.mode) || !(action.id in state.loadedArtworks)) return state
      const loadedArtworks = { ...state.loadedArtworks }
      delete loadedArtworks[action.id]
      return { ...state, loadedArtworks }
    }
    case 'location-change':
      return isSceneMounted(state.mode) ? { ...state, location: action.location } : state
    case 'pointer-change':
      if (action.locked && (state.mode === 'ready' || state.mode === 'paused')) {
        return { ...state, mode: 'exploring', message: null }
      }
      if (!action.locked && state.mode === 'exploring') {
        return { ...state, mode: 'paused', message: null }
      }
      return state
    case 'touch-resume':
      return state.controllerReady && (state.mode === 'ready' || state.mode === 'paused')
        ? { ...state, mode: 'exploring', message: null }
        : state
    case 'touch-pause':
      return state.mode === 'exploring' ? { ...state, mode: 'paused', message: null } : state
    case 'pointer-error':
      return ['ready', 'paused', 'exploring'].includes(state.mode)
        ? {
            ...state,
            mode: state.mode === 'exploring' ? 'paused' : state.mode,
            message: action.message,
          }
        : state
    case 'inspect':
      if (state.mode !== 'exploring' && state.mode !== 'collection' && state.mode !== 'landing')
        return state
      return {
        ...state,
        mode: state.mode === 'exploring' ? 'inspecting' : 'collection-details',
        selectedId: action.id,
        viewedIds: state.viewedIds.includes(action.id)
          ? state.viewedIds
          : [...state.viewedIds, action.id],
      }
    case 'close-details':
      if (state.mode === 'collection-details') {
        return { ...state, mode: 'collection', selectedId: null }
      }
      if (state.mode === 'inspecting') {
        return { ...state, mode: 'paused', selectedId: null, message: null }
      }
      return state
    case 'failure':
      return isSceneMounted(state.mode)
        ? {
            ...state,
            mode: 'error',
            message: action.message,
            selectedId: null,
            requiresReload: action.requiresReload ?? false,
          }
        : state
  }
}
