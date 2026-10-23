import type { Cardapio, Pizzaria } from '@/types'

// URL e chave "anon" são públicas por desenho: quem protege os dados são as regras (RLS) do banco.
export const SUPABASE_URL = 'https://aaqncftmaopufegtpmkd.supabase.co'
export const SUPABASE_ANON =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFhcW5jZnRtYW9wdWZlZ3RwbWtkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI3NjIyMTEsImV4cCI6MjEwODMzODIxMX0.Z7J5gjvZKqR0zNxRj6nmD6yshz6MewwX2_7SMDJJZT8'

export interface DadosPizzaria {
  pizzaria: Pizzaria
  cardapio: Cardapio
}

/** Confere se o objeto tem o formato esperado antes de usá-lo */
export function dadosValidos(d: unknown): d is DadosPizzaria {
  const x = d as DadosPizzaria | null
  return !!x && typeof x.pizzaria?.nome === 'string' && Array.isArray(x.cardapio?.categorias) && Array.isArray(x.cardapio?.tamanhos)
}

/** Busca o cardápio publicado no Supabase. Retorna null se não existir ou se a rede falhar. */
export async function buscarPizzaria(slug: string, limiteMs = 6000): Promise<DadosPizzaria | null> {
  const controle = new AbortController()
  const timer = window.setTimeout(() => controle.abort(), limiteMs)
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/pizzarias?slug=eq.${encodeURIComponent(slug)}&select=pizzaria,cardapio&limit=1`, {
      headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${SUPABASE_ANON}` },
      signal: controle.signal,
    })
    if (!r.ok) return null
    const linhas = (await r.json()) as DadosPizzaria[]
    return dadosValidos(linhas[0]) ? linhas[0] : null
  } catch {
    return null
  } finally {
    window.clearTimeout(timer)
  }
}
