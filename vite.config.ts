import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    // Gemini calls go through the server-side proxy (server/index.mjs), which holds the API key.
    proxy: {
      '/api': `http://127.0.0.1:${process.env.PORT || 8787}`,
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
});
