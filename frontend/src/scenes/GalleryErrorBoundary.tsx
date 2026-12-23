import { Component, type ErrorInfo, type ReactNode } from 'react'
import { GalleryEngineLoadError } from './galleryEngineLoad'

interface Props {
  children: ReactNode
  onError: (message: string, requiresReload?: boolean) => void
}

class GalleryErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Gallery rendering failed:', error, info.componentStack)
    if (error instanceof GalleryEngineLoadError) {
      this.props.onError(
        'The 3D engine could not download. Reload the page when your connection is available, or browse the collection.',
        true,
      )
      return
    }
    this.props.onError(
      '3D rendering is unavailable. Make sure WebGL is enabled, or browse the collection.',
    )
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

export default GalleryErrorBoundary
