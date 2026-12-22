import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

/* One loading screen for the whole site: it is written once, in index.html (between the
   loader:… comments), and copied into expedition/index.html here, without the sound choice. */
const sharedLoader = {
  name: 'shared-loader',
  transformIndexHtml: {
    order: 'pre',
    handler(html) {
      if (!html.includes('<!-- loader:body (')) return html
      const site = readFileSync(new URL('./index.html', import.meta.url), 'utf8')
      const part = (name) => {
        const m = site.match(new RegExp(`<!-- loader:${name}:start[^>]*-->([\\s\\S]*?)<!-- loader:${name}:end -->`))
        if (!m) throw new Error(`index.html: the loader:${name} comments are missing`)
        return m[1].replaceAll('./fonts/', '/fonts/')
      }
      const body = part('body').replace(part('entry'), () => '')
      return html
        .replace('<!-- loader:style -->', () => part('style'))
        .replace(/<!-- loader:body \([^>]*-->/, () => body)
    },
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [sharedLoader, react(), tailwindcss()],
  build: {
    rollupOptions: {
      // two pages: the Innowaft site, and the Himalayan expedition at /expedition/
      input: { main: 'index.html', expedition: 'expedition/index.html' },
    },
  },
})
