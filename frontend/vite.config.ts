import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const proxy = { '/api': { target: 'http://127.0.0.1:8765', changeOrigin: true } }

export default defineConfig({
  plugins: [react()],
  server: { proxy },
  // `npm run preview` показывает готовую сборку с тем же маршрутом /api.
  preview: { proxy },
})
