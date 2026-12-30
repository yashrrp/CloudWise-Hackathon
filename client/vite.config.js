import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the React app talks to the Express API through this proxy,
// so the browser only ever calls the Express backend (never MongoDB directly).
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3005,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://127.0.0.1:5000', changeOrigin: true },
      '/health': { target: 'http://127.0.0.1:5000', changeOrigin: true },
    },
  },
  preview: {
    host: '0.0.0.0',
    port: 3005,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
