import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'

const raiz = fileURLToPath(new URL('.', import.meta.url))
// Cliente (pizzaria) ativo: bun run dev <cliente> | bun run build <cliente>
const cliente = process.env.CLIENTE || 'exemplo'

// Manifesto para "Adicionar à tela inicial": nome, cor e ícone de cada pizzaria
function manifestoPizzaria(): Plugin {
  return {
    name: 'manifesto-pizzaria',
    apply: 'build',
    transformIndexHtml() {
      const pasta = `${raiz}clientes/${cliente}/public`
      const tags: { tag: string; attrs: Record<string, string>; injectTo: 'head' }[] = [
        { tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' }, injectTo: 'head' },
      ]
      if (existsSync(`${pasta}/icon-192.png`)) {
        tags.push({ tag: 'link', attrs: { rel: 'apple-touch-icon', href: './icon-192.png' }, injectTo: 'head' })
      }
      // Preview ao colar o link (WhatsApp, Instagram): nome e slogan da pizzaria, com a logo do Muvo
      const dados = JSON.parse(readFileSync(`${raiz}clientes/${cliente}/pizzaria.json`, 'utf8')) as { nome: string; slogan: string }
      const meta = (propriedade: string, conteudo: string) => ({ tag: 'meta', attrs: { property: propriedade, content: conteudo }, injectTo: 'head' as const })
      tags.push(
        meta('og:type', 'website'),
        meta('og:title', dados.nome),
        meta('og:description', `${dados.slogan.replace(/[.!?]+$/, '')}. Peça pelo cardápio digital.`),
      )
      if (process.env.SITE_URL && existsSync(`${pasta}/icon-512.png`)) {
        tags.push(meta('og:image', `${process.env.SITE_URL}/icon-512.png`))
      }
      return tags
    },
    generateBundle() {
      const pizzaria = JSON.parse(readFileSync(`${raiz}clientes/${cliente}/pizzaria.json`, 'utf8')) as {
        nome: string
        slogan: string
        tema: { cor: string }
      }
      const pasta = `${raiz}clientes/${cliente}/public`
      const icones = [192, 512]
        .filter((t) => existsSync(`${pasta}/icon-${t}.png`))
        .map((t) => ({ src: `./icon-${t}.png`, sizes: `${t}x${t}`, type: 'image/png', purpose: 'any maskable' }))
      const manifesto = {
        name: pizzaria.nome,
        short_name: pizzaria.nome.slice(0, 12),
        description: pizzaria.slogan,
        start_url: './',
        scope: './',
        display: 'standalone',
        lang: 'pt-BR',
        background_color: '#f5f5f3',
        theme_color: pizzaria.tema.cor,
        icons: icones,
      }
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: JSON.stringify(manifesto, null, 2) })
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), manifestoPizzaria()],
  publicDir: `${raiz}clientes/${cliente}/public`,
  resolve: {
    alias: {
      '@': `${raiz}src`,
      '@cliente': `${raiz}clientes/${cliente}`,
    },
  },
  define: {
    __CLIENTE__: JSON.stringify(cliente),
  },
  build: {
    outDir: `dist/${cliente}`,
    emptyOutDir: true,
  },
  server: { host: true },
})
