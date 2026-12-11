import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

// Vagus Lab. It builds into dist-vagus/, and scripts/assemble-site.mjs puts it at site/vagus/.
const here = (p: string) => fileURLToPath(new URL(p, import.meta.url))

export default defineConfig({
  root: here('./vagus'),
  base: './',
  publicDir: false,
  plugins: [react()],
  worker: { format: 'es' },
  build: { outDir: here('./dist-vagus'), emptyOutDir: true },
})
