import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev proxy: the browser only calls same-origin /api and /health paths,
// and Vite forwards them to the Express server. No CORS changes needed.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5000',
      '/health': 'http://localhost:5000',
    },
  },
});
