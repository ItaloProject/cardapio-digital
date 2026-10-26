import type { LinhaCarrinho } from '@/context/cart'
import { SLUG } from '@/lib/data'
import { SUPABASE_ANON, SUPABASE_URL } from '@/lib/supabase'
import type { DadosPedido } from '@/lib/whatsapp'

export type StatusPedido = 'recebido' | 'preparo' | 'entrega' | 'concluido' | 'cancelado'

/** Pedido como a página do cliente recebe (sem telefone, endereço nem nome) */
export interface PedidoPublico {
  id: string
  numero: number
  slug: string
  modo: 'entrega' | 'retirada' | 'mesa'
  itens: { nome: string; variante: string | null; qtd: number; preco: number; detalhes: string[]; obs: string | null }[]
  subtotal: number
  taxa: number
  total: number
  pagamento: string
  status: StatusPedido
  pagamento_status: 'pendente' | 'informado' | 'pago'
  /** Centavos extras que identificam o pedido no Pix (1 a 99), reservados ao abrir o pedido */
  centavos_pix: number | null
  criado_em: string
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const cabecalhos = {
  apikey: SUPABASE_ANON,
  Authorization: `Bearer ${SUPABASE_ANON}`,
  'Content-Type': 'application/json',
}

/** Id do pedido na URL (?pedido=...), se for válido */
export function pedidoDaUrl(): string | null {
  const id = new URLSearchParams(window.location.search).get('pedido')
  return id && UUID.test(id) ? id : null
}

/** Link que leva o cliente de volta ao próprio pedido, para pagar o Pix ou acompanhar */
export function linkPedido(id: string): string {
  const url = new URL(window.location.href)
  url.searchParams.set('pedido', id)
  return url.toString()
}

/** Guarda o pedido no Supabase para o painel acompanhar. Se falhar, o pedido segue pelo WhatsApp mesmo assim. */
export async function registrarPedido(id: string, linhas: LinhaCarrinho[], dados: DadosPedido, subtotal: number, taxa: number, total: number): Promise<boolean> {
  const controle = new AbortController()
  const timer = window.setTimeout(() => controle.abort(), 8000)
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/pedidos`, {
      method: 'POST',
      headers: { ...cabecalhos, Prefer: 'return=minimal' },
      body: JSON.stringify({
        id,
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

/** Busca um pedido pelo id. Retorna null se não existir ou se a rede falhar. */
export async function buscarPedido(id: string): Promise<PedidoPublico | null> {
  const controle = new AbortController()
  const timer = window.setTimeout(() => controle.abort(), 8000)
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/pedido_publico`, {
      method: 'POST',
      headers: cabecalhos,
      body: JSON.stringify({ p_id: id }),
      signal: controle.signal,
    })
    if (!r.ok) return null
    const pedido = (await r.json()) as PedidoPublico | null
    return pedido ?? null
  } catch {
    return null
  } finally {
    window.clearTimeout(timer)
  }
}

/** Reserva os centavos únicos do pedido Pix. Chamar de novo devolve o mesmo valor. */
export async function reservarCentavosPix(id: string): Promise<number | null> {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/reservar_centavos_pix`, {
      method: 'POST',
      headers: cabecalhos,
      body: JSON.stringify({ p_id: id }),
    })
    if (!r.ok) return null
    const centavos = (await r.json()) as number | null
    return typeof centavos === 'number' ? centavos : null
  } catch {
    return null
  }
}

/** O cliente avisa que já pagou o Pix. A pizzaria confirma depois no painel. */
export async function informarPagamento(id: string): Promise<boolean> {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/informar_pagamento`, {
      method: 'POST',
      headers: cabecalhos,
      body: JSON.stringify({ p_id: id }),
    })
    return r.ok
  } catch {
    return false
  }
}

/** Histórico de pedidos neste aparelho, do mais recente para o mais antigo */
export interface ItemHistorico {
  id: string
  criadoEm: string
  total: number
}

const CHAVE_HISTORICO = `cardapio:${SLUG}:pedidos`

export function lerHistorico(): ItemHistorico[] {
  try {
    const bruto = localStorage.getItem(CHAVE_HISTORICO)
    const lista = bruto ? (JSON.parse(bruto) as ItemHistorico[]) : []
    return Array.isArray(lista) ? lista.filter((x) => UUID.test(x.id)).slice(0, 20) : []
  } catch {
    return []
  }
}

export function guardarNoHistorico(item: ItemHistorico) {
  try {
    const outros = lerHistorico().filter((x) => x.id !== item.id)
    localStorage.setItem(CHAVE_HISTORICO, JSON.stringify([item, ...outros].slice(0, 20)))
  } catch {
    /* sem armazenamento: o link da mensagem continua valendo */
  }
}
