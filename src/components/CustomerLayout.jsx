// CustomerLayout — sticky header + page outlet + sticky cart bar + bottom nav.

import { Outlet, useNavigate } from 'react-router-dom';
import Header from './Header.jsx';
import BottomNav from './BottomNav.jsx';
import StickyCartBar from './StickyCartBar.jsx';
import ErrorBoundary from './ErrorBoundary.jsx';

export default function CustomerLayout() {
  const navigate = useNavigate();

  // Header search button: go home and focus the search bar (4.3.5).
  function focusSearch() {
    if (window.location.pathname !== '/') {
      navigate('/?focus=1');
    } else {
      const el = document.getElementById('menu-search');
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus({ preventScroll: true });
    }
  }

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <Header onSearchClick={focusSearch} />
      <main className="flex-1 w-full">
        {/* A crash in one page shows the card below; header + nav keep working. */}
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>
      <StickyCartBar />
      <BottomNav />
    </div>
  );
}
