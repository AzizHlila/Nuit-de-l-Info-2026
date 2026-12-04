import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// The FastAPI backend (backend/docker-compose.yml) listens on :8000.
// Everything the client sends to /api is proxied there, so in dev the browser
// sees a single origin and CORS is never involved. Set VITE_API_BASE_URL to an
// absolute URL instead when the frontend is deployed separately.
const API_PROXY_TARGET = process.env.VITE_API_PROXY_TARGET ?? 'http://127.0.0.1:8000'

const proxy = {
  '/api': {
    target: API_PROXY_TARGET,
    changeOrigin: true,
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    allowedHosts: [
      'sb-4sm2bwyzakf3.vercel.run'
    ],
    proxy,
  },
  preview: { proxy },
})
