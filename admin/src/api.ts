import type { Cardapio, Pizzaria } from '@/types'

export interface ResumoCliente {
  slug: string
  nome: string
  cor: string
  logo: string
}

export interface Dados {
  pizzaria: Pizzaria
  cardapio: Cardapio
}

export interface ResultadoPublicacao {
  ok: boolean
  log: string
  pasta?: string
  zip?: string | null
  tamanho?: number
}

async function chamar<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, init)
  const corpo = (await r.json().catch(() => ({}))) as { erro?: string }
  if (!r.ok) throw new Error(corpo.erro ?? `Erro ${r.status}`)
  return corpo as T
}

const json = (metodo: string, corpo: unknown): RequestInit => ({
  method: metodo,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(corpo),
})

export const api = {
  clientes: () => chamar<ResumoCliente[]>('/api/clientes'),
  criar: (slug: string, copiarDe?: string) => chamar<{ slug: string }>('/api/clientes', json('POST', { slug, copiarDe })),
  carregar: (slug: string) => chamar<Dados & { fotos: string[] }>(`/api/clientes/${slug}`),
  salvar: (slug: string, dados: Dados) => chamar<{ ok: true }>(`/api/clientes/${slug}`, json('PUT', dados)),
  excluir: (slug: string) => chamar<{ ok: true }>(`/api/clientes/${slug}`, { method: 'DELETE' }),
  previa: (slug: string) => chamar<{ url: string }>(`/api/clientes/${slug}/previa`, { method: 'POST' }),
  publicar: (slug: string) => chamar<ResultadoPublicacao>(`/api/clientes/${slug}/publicar`, { method: 'POST' }),
  abrirPasta: (slug: string) => chamar<{ ok: true }>(`/api/clientes/${slug}/abrir-pasta`, { method: 'POST' }),
  urlZip: (slug: string) => `/api/clientes/${slug}/zip`,
  async enviarImagem(slug: string, tipo: 'logo' | 'foto', arquivo: File, maximo: number) {
    const blob = await redimensionar(arquivo, maximo)
    const ext = blob.type === 'image/webp' ? '.webp' : blob.type === 'image/svg+xml' ? '.svg' : `.${arquivo.name.split('.').pop() ?? 'png'}`
    const nome = (arquivo.name.replace(/\.[^.]+$/, '') || 'foto') + ext
    const r = await chamar<{ caminho: string }>(`/api/clientes/${slug}/upload?tipo=${tipo}&nome=${encodeURIComponent(nome)}`, {
      method: 'POST',
      body: blob,
    })
    return r.caminho
  },
}

/** Reduz a imagem no navegador (WebP) para o cardápio carregar rápido no celular */
async function redimensionar(arquivo: File, maximo: number): Promise<Blob> {
  if (arquivo.type === 'image/svg+xml' || arquivo.type === 'image/gif') return arquivo
  const bmp = await createImageBitmap(arquivo)
  const escala = Math.min(1, maximo / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * escala)
  canvas.height = Math.round(bmp.height * escala)
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b ?? arquivo), 'image/webp', 0.86))
}
