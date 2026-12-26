import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// Link previews need absolute URLs. Vercel sets this to the production domain.
const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL
process.env.VITE_SITE_URL = domain ? `https://${domain}` : 'http://localhost:5173'

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  esbuild: { jsx: 'automatic' },
  build: { outDir: '../site-dist', emptyOutDir: true },
})
