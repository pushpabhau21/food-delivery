import { Component } from 'react';

// Catches render/lifecycle errors. Async handlers must handle their own errors.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Page rendering failed:', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <main role="alert" className="mx-auto max-w-lg p-8">
          <h1 className="text-xl font-bold">Something went wrong on this page</h1>
          <p className="mt-2 break-words">{String(this.state.error.message || this.state.error)}</p>
          <button type="button" className="mt-4 rounded bg-primary px-4 py-2 text-white" onClick={() => window.location.reload()}>
            Reload
          </button>
        </main>
      );
    }
    return this.props.children;
  }
}
