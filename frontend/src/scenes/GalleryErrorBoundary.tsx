import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
  onError: (message: string) => void
}

class GalleryErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Gallery rendering failed:', error, info.componentStack)
    this.props.onError(
      '3D rendering is unavailable. Make sure WebGL is enabled, or browse the collection.',
    )
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

export default GalleryErrorBoundary
