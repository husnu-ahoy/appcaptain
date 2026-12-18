'use client'

import { Component, type ReactNode } from 'react'

/**
 * Keeps a failing map inside its box: the list, filters and the rest of the page
 * stay usable whatever Google's script does.
 */
export default class MapErrorBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.error('Map failed:', error)
  }

  render() {
    if (this.state.failed) {
      if (this.props.fallback !== undefined) return this.props.fallback
      return (
        <div className="sh-map sh-map--off" role="status">
          <p>Harita şu an yüklenemiyor. Sonuçlar listede.</p>
        </div>
      )
    }
    return this.props.children
  }
}
