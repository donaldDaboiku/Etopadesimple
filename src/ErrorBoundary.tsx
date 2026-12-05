import { Component, type ReactNode } from 'react'

type ErrorBoundaryState = { hasError: boolean }

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <section className="card login-card">
        <p className="eyebrow">Something went wrong</p>
        <h1>Unable to load this view</h1>
        <p className="auth-copy">Refresh the page to load the latest version of ETOPADE.</p>
        <button type="button" className="primary-button" onClick={() => window.location.reload()}>
          Reload page
        </button>
      </section>
    )
  }
}
