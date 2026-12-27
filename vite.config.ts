import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Rapier inlines its WASM, so one large vendor chunk is expected.
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
})
