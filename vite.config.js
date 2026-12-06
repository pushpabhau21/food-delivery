import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Vite config for the DHK food app.
// `test` block runs the vitest unit tests (npm test).
export default defineConfig({
  plugins: [react()],
  server: {
    // Allow the Arena live-preview host (and localhost) in dev.
    allowedHosts: ['.e2b.app', 'localhost', '127.0.0.1'],
  },
  test: {
    environment: 'node',
    include: ['src/**/__tests__/**/*.test.js'],
    globals: false,
  },
  build: {
    // Firebase + React are split into their own long-lived cache chunks.
    rollupOptions: {
      output: {
        manualChunks: {
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore', 'firebase/app-check'],
          react: ['react', 'react-dom', 'react-router-dom'],
          qrcode: ['qrcode'],
        },
      },
    },
    chunkSizeWarningLimit: 900,
  },
});
