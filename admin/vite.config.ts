import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

const pasta = fileURLToPath(new URL('.', import.meta.url)).replace(/[\/]$/, '')
const raiz = fileURLToPath(new URL('..', import.meta.url)).replace(/[\/]$/, '')

// Painel de administração online (Supabase). Dev: bun run admin. Build: bun run build:painel
export default defineConfig({
  root: pasta,
  base: './',
  publicDir: `${pasta}/public`,
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': `${raiz}/src` } },
  build: { outDir: `${raiz}/dist/painel`, emptyOutDir: true },
  server: { host: '127.0.0.1', port: 5174, strictPort: true, fs: { allow: [raiz] } },
})
