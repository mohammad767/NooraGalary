import { Component, type ErrorInfo, type ReactNode } from 'react'

interface ArtworkErrorBoundaryProps {
  artworkId: string
  resetKey: string
  fallback: ReactNode
  children: ReactNode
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

  componentDidUpdate(prevProps: ArtworkErrorBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false })
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`Failed to load artwork "${this.props.artworkId}".`, {
      error,
      componentStack: info.componentStack,
    })
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback
    }

    return this.props.children
  }
}

export default ArtworkErrorBoundary
