// No caching on purpose: prices, menu, orders and payments must always come from the network. If this file ever causes trouble, replace it with a worker that unregisters itself.

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', () => {
  // Intentionally empty: every request passes straight through to the
  // browser's normal network handling. Nothing is intercepted or served.
});
