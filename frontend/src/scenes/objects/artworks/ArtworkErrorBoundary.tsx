import { Component, type ErrorInfo, type ReactNode } from 'react'

interface ArtworkErrorBoundaryProps {
  children: ReactNode
  fallback: ReactNode
}

interface ArtworkErrorBoundaryState {
  hasError: boolean
}

class ArtworkErrorBoundary extends Component<
  ArtworkErrorBoundaryProps,
  ArtworkErrorBoundaryState
> {
  state: ArtworkErrorBoundaryState = {
    hasError: false,
  }

  static getDerivedStateFromError(): ArtworkErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Failed to render artwork image:', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback
    }

    return this.props.children
  }
}

export default ArtworkErrorBoundary
