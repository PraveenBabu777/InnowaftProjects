import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      // two pages: the Innowaft site, and the Himalayan expedition at /expedition/
      input: { main: 'index.html', expedition: 'expedition/index.html' },
    },
  },
})
