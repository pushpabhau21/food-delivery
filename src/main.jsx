import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './auth/AuthProvider.jsx';
import { SettingsProvider } from './context/SettingsContext.jsx';
import { MenuProvider } from './context/MenuContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { ToastProvider } from './components/Toast.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      {/* Provider order matters: cart reads the menu, everyone reads settings. */}
      <AuthProvider>
        <SettingsProvider>
          <MenuProvider>
            <CartProvider>
              <ToastProvider>
                <App />
              </ToastProvider>
            </CartProvider>
          </MenuProvider>
        </SettingsProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);

// Installable-app support: register the minimal pass-through service worker
// (public/sw.js — no caching of any kind) in production builds only, so the
// site can be installed as an app. A failure here must never break the app.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    try {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    } catch {
      // Ignore: the site works fine without a service worker.
    }
  });
}
