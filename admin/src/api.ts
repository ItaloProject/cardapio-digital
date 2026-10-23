import { createClient } from '@supabase/supabase-js'
import type { Cardapio, Pizzaria } from '@/types'

// URL e chave "anon" são públicas por desenho: a segurança está nas regras (RLS) do banco.
export const SUPABASE_URL = 'https://aaqncftmaopufegtpmkd.supabase.co'
export const SUPABASE_ANON =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFhcW5jZnRtYW9wdWZlZ3RwbWtkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI3NjIyMTEsImV4cCI6MjEwODMzODIxMX0.Z7J5gjvZKqR0zNxRj6nmD6yshz6MewwX2_7SMDJJZT8'

/** Endereço público do cardápio. Cada pizzaria abre com ?loja=<slug>. */
export const SITE_URL = 'https://bella-massa-exemplo.pages.dev'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
})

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

function erro(e: { message: string } | null, contexto: string): never {
  throw new Error(e ? `${contexto}: ${e.message}` : contexto)
}

async function emailAtual(): Promise<string> {
  const { data } = await supabase.auth.getUser()
  return (data.user?.email ?? '').toLowerCase()
}

export const api = {
  // ---- acesso ----
  async entrar(email: string) {
    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } })
    if (error) erro(error, 'Não foi possível enviar o código')
  },
  async confirmar(email: string, codigo: string) {
    const { error } = await supabase.auth.verifyOtp({ email, token: codigo.trim(), type: 'email' })
    if (error) erro(error, 'Código inválido ou vencido')
  },
  async sair() {
    await supabase.auth.signOut()
  },
  async usuario(): Promise<string | null> {
    const { data } = await supabase.auth.getSession()
    return data.session?.user?.email?.toLowerCase() ?? null
  },
  /** true se o e-mail logado é administrador (acesso a todas as pizzarias) */
  async ehAdmin(): Promise<boolean> {
    const email = await emailAtual()
    if (!email) return false
    const { data } = await supabase.from('acessos').select('papel').eq('email', email).eq('papel', 'admin').limit(1)
    return (data?.length ?? 0) > 0
  },

  // ---- pizzarias ----
  async clientes(): Promise<ResumoCliente[]> {
    const { data, error } = await supabase.from('pizzarias').select('slug,pizzaria').order('slug')
    if (error) erro(error, 'Não foi possível carregar as pizzarias')
    return (data ?? []).map((linha) => {
      const p = linha.pizzaria as Pizzaria
      return { slug: linha.slug as string, nome: p.nome, cor: p.tema?.cor ?? '#d62d20', logo: p.logo ?? '🍕' }
    })
  },
  async carregar(slug: string): Promise<Dados> {
    const { data, error } = await supabase.from('pizzarias').select('pizzaria,cardapio').eq('slug', slug).single()
    if (error || !data) erro(error, 'Pizzaria não encontrada ou sem permissão')
    return { pizzaria: data.pizzaria as Pizzaria, cardapio: data.cardapio as Cardapio }
  },
  /** Grava as alterações. Se o banco recusar (sem permissão), nenhuma linha é alterada e isso vira erro. */
  async salvar(slug: string, dados: Dados) {
    const { data, error } = await supabase
      .from('pizzarias')
      .update({ pizzaria: dados.pizzaria, cardapio: dados.cardapio })
      .eq('slug', slug)
      .select('slug')
    if (error) erro(error, 'Não foi possível salvar')
    if (!data || data.length === 0) throw new Error('Sem permissão para editar esta pizzaria')
  },
  /** Cria uma pizzaria copiando a estrutura de outra (só administrador). */
  async criar(slug: string, copiarDe: string) {
    const base = await api.carregar(copiarDe)
    const { error } = await supabase.from('pizzarias').insert({ slug, pizzaria: base.pizzaria, cardapio: base.cardapio })
    if (error) erro(error, 'Não foi possível criar a pizzaria')
  },
  /** Apaga a pizzaria (só administrador). */
  async excluir(slug: string) {
    const { data, error } = await supabase.from('pizzarias').delete().eq('slug', slug).select('slug')
    if (error) erro(error, 'Não foi possível excluir')
    if (!data || data.length === 0) throw new Error('Sem permissão para excluir esta pizzaria')
  },
  urlPublica(slug: string) {
    return `${SITE_URL}/?loja=${encodeURIComponent(slug)}`
  },

  // ---- fotos ----
  /** Reduz no navegador, envia ao Storage e devolve o endereço público da imagem */
  async enviarImagem(slug: string, tipo: 'logo' | 'foto', arquivo: File, maximo: number): Promise<string> {
    const blob = await redimensionar(arquivo, maximo)
    const caminho = `${slug}/${tipo}-${Date.now().toString(36)}.webp`
    const { error } = await supabase.storage.from('fotos').upload(caminho, blob, { contentType: 'image/webp', upsert: false })
    if (error) erro(error, 'Não foi possível enviar a imagem')
    return supabase.storage.from('fotos').getPublicUrl(caminho).data.publicUrl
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
