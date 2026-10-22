import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
import { painelApi } from './api.ts'

const pasta = fileURLToPath(new URL('.', import.meta.url)).replace(/[\\/]$/, '')
const raiz = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '')

// Painel de administração (bun run admin)
export default defineConfig({
  root: pasta,
  publicDir: false,
  plugins: [react(), tailwindcss(), painelApi()],
  resolve: { alias: { '@': `${raiz}/src` } },
  server: { host: '127.0.0.1', port: 5174, strictPort: true, fs: { allow: [raiz] } },
})
