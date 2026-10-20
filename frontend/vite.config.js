import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Locally the build goes into the Spring Boot jar (one process serves UI + API).
// On Vercel (VERCEL=1) it builds to dist/ and vercel.json forwards /api to the Render backend.
export default defineConfig({
  plugins: [react()],
  build: process.env.VERCEL
    ? { outDir: 'dist' }
    : { outDir: '../backend/src/main/resources/static', emptyOutDir: true },
  server: {
    proxy: {
      '/api': 'http://localhost:8080',
      '/uploads': 'http://localhost:8080',
    },
  },
})
