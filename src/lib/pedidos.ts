import type { LinhaCarrinho } from '@/context/cart'
import { SLUG } from '@/lib/data'
import { SUPABASE_ANON, SUPABASE_URL } from '@/lib/supabase'
import type { DadosPedido } from '@/lib/whatsapp'

/** Guarda o pedido no Supabase para o painel acompanhar. Se falhar, o pedido segue pelo WhatsApp mesmo assim. */
export async function registrarPedido(linhas: LinhaCarrinho[], dados: DadosPedido, subtotal: number, taxa: number, total: number): Promise<boolean> {
  const controle = new AbortController()
  const timer = window.setTimeout(() => controle.abort(), 8000)
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/pedidos`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON,
        Authorization: `Bearer ${SUPABASE_ANON}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        pizzaria_slug: SLUG,
        modo: dados.modo,
        cliente: {
          nome: dados.nome,
          telefone: dados.telefone,
          endereco: dados.endereco,
          referencia: dados.referencia,
          mesa: dados.mesa,
        },
        itens: linhas.map((l) => ({
          nome: l.nome,
          variante: l.variante ?? null,
          qtd: l.qtd,
          preco: l.preco,
          detalhes: l.detalhes,
          obs: l.obs ?? null,
        })),
        subtotal,
        taxa,
        total,
        pagamento: dados.pagamento,
        troco: dados.troco,
      }),
      keepalive: true,
      signal: controle.signal,
    })
    return r.ok
  } catch {
    return false
  } finally {
    window.clearTimeout(timer)
  }
}
