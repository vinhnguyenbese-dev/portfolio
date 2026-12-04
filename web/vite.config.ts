import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// `npm run build` writes into the Go server, which embeds the build in its binary.
// In development, /api and /media go to the Go server on :8787 when it is running.
export default defineConfig({
  plugins: [react()],
  build: { outDir: '../server/static/dist', emptyOutDir: true },
  server: {
    port: 5173,
    strictPort: true,
    fs: { allow: ['..'] },
    proxy: {
      '/api': 'http://localhost:8787',
      '/media': 'http://localhost:8787',
    },
  },
})
