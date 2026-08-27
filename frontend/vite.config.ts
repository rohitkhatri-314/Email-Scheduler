import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Same-origin /api => cookies just work, no CORS pain.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:4000' } },
});
