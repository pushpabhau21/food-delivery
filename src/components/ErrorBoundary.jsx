// ErrorBoundary — a page can never go blank.
//
// Used in two places (App.jsx):
//   1. around <Routes> — a crash anywhere (including the router) is caught;
//   2. around the <Outlet /> inside each layout — a crashed page shows the card
//      while the header / bottom nav keep working, so the customer can move on.
//
// The full error is always logged with console.error; only a short message is
// shown on screen. Reload page / Go to home are plain links/buttons so they
// work even when React state is broken.

import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
    this.handleReload = this.handleReload.bind(this);
    this.handleHome = this.handleHome.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Never swallow a crash silently — the dev tools / crash reports need it.
    console.error('Unhandled UI error:', error, info?.componentStack || '');
  }

  handleReload() {
    window.location.reload();
  }

  handleHome() {
    // Full navigation so a broken React tree is replaced, not reused.
    window.location.assign('/');
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="px-4 py-10">
        <div className="mx-auto max-w-md bg-white rounded-[32px] shadow-card border border-hairline p-6 text-center">
          <div
            className="w-16 h-16 rounded-full bg-amber-100 text-amber-700 grid place-items-center mx-auto text-2xl"
            aria-hidden="true"
          >
            !
          </div>
          <h2 className="font-display font-extrabold text-[24px] text-ink mt-4">Something went wrong on this page.</h2>
          <p className="text-muted text-sm mt-2">
            Your cart and orders are safe. Reload the page, or go back to the menu.
          </p>
          <div className="grid gap-3 mt-5">
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full rounded-[16px] bg-primary text-white font-extrabold text-sm uppercase tracking-wide h-[52px] hover:bg-deep transition-colors"
            >
              Reload page
            </button>
            <button
              type="button"
              onClick={this.handleHome}
              className="w-full rounded-[16px] bg-white border border-hairline text-ink font-extrabold text-sm uppercase tracking-wide h-[52px] hover:bg-mint transition-colors"
            >
              Go to home
            </button>
          </div>
          {error?.message && (
            <p className="text-[11px] text-muted/80 mt-4 break-words">{String(error.message)}</p>
          )}
        </div>
      </div>
    );
  }
}
