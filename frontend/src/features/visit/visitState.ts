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
  loadedArtworks: Record<string, 'loaded' | 'failed'>
  controllerReady: boolean
  selectedId: string | null
  viewedIds: string[]
  message: string | null
  attempt: number
}

export type VisitAction =
  | { type: 'home' }
  | { type: 'collection' }
  | { type: 'start'; totalArtworks: number }
  | { type: 'controller-ready'; ready: boolean }
  | { type: 'asset-settled'; id: string; result: 'loaded' | 'failed' }
  | { type: 'pointer-change'; locked: boolean }
  | { type: 'pointer-error'; message: string }
  | { type: 'inspect'; id: string }
  | { type: 'close-details' }
  | { type: 'failure'; message: string }

export const initialVisitState: VisitState = {
  mode: 'landing',
  totalArtworks: 0,
  loadedArtworks: {},
  controllerReady: false,
  selectedId: null,
  viewedIds: [],
  message: null,
  attempt: 0,
}

export function isSceneMounted(mode: VisitMode): boolean {
  return ['loading', 'ready', 'exploring', 'paused', 'inspecting'].includes(mode)
}

export function canControl(mode: VisitMode): boolean {
  return mode === 'exploring'
}

function readyIfSettled(state: VisitState): VisitState {
  if (
    state.mode === 'loading' &&
    state.controllerReady &&
    Object.keys(state.loadedArtworks).length >= state.totalArtworks
  ) {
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
        attempt: state.attempt + 1,
      }
    case 'controller-ready':
      return isSceneMounted(state.mode)
        ? readyIfSettled({ ...state, controllerReady: action.ready })
        : state
    case 'asset-settled':
      return isSceneMounted(state.mode)
        ? readyIfSettled({
            ...state,
            loadedArtworks: { ...state.loadedArtworks, [action.id]: action.result },
          })
        : state
    case 'pointer-change':
      if (action.locked && (state.mode === 'ready' || state.mode === 'paused')) {
        return { ...state, mode: 'exploring', message: null }
      }
      if (!action.locked && state.mode === 'exploring') {
        return { ...state, mode: 'paused', message: null }
      }
      return state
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
        ? { ...state, mode: 'error', message: action.message, selectedId: null }
        : state
  }
}
