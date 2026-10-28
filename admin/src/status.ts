import type { Pedido, StatusPedido } from './api'

/** Fonte única dos status do pedido no painel: rótulos, fluxo e regras de prazo. */
export const STATUS: Record<StatusPedido, { rotulo: string; classe: string }> = {
  recebido: { rotulo: 'Recebido', classe: 'bg-amber-100 text-amber-800' },
  preparo: { rotulo: 'Em preparo', classe: 'bg-sky-100 text-sky-800' },
  pronto: { rotulo: 'Pronto', classe: 'bg-lime-100 text-lime-800' },
  entrega: { rotulo: 'Saiu para entrega', classe: 'bg-violet-100 text-violet-800' },
  concluido: { rotulo: 'Concluído', classe: 'bg-green-100 text-green-800' },
  cancelado: { rotulo: 'Cancelado', classe: 'bg-stone-200 text-stone-600' },
}

/** Pedidos que ainda não foram finalizados */
export const ABERTOS: StatusPedido[] = ['recebido', 'preparo', 'pronto', 'entrega']

/** Fila da cozinha: o que ainda precisa ser feito */
export const FILA_COZINHA: StatusPedido[] = ['recebido', 'preparo']

/** Minutos que a pizzaria tem para atender cada pedido aberto. Passou disso, o cartão fica em destaque. */
export const PRAZO_MINUTOS: Record<Pedido['modo'], number> = { entrega: 45, retirada: 20, mesa: 20 }

/** Próximos passos possíveis a partir do status atual, na ordem em que a pizzaria faz */
export function proximos(p: Pick<Pedido, 'status' | 'modo'>): { status: StatusPedido; rotulo: string }[] {
  if (p.status === 'recebido') return [{ status: 'preparo', rotulo: 'Iniciar preparo' }, { status: 'cancelado', rotulo: 'Cancelar' }]
  if (p.status === 'preparo') return [{ status: 'pronto', rotulo: 'Pronto' }, { status: 'cancelado', rotulo: 'Cancelar' }]
  if (p.status === 'pronto') {
    return p.modo === 'entrega'
      ? [{ status: 'entrega', rotulo: 'Saiu para entrega' }, { status: 'cancelado', rotulo: 'Cancelar' }]
      : [{ status: 'concluido', rotulo: 'Entregue' }, { status: 'cancelado', rotulo: 'Cancelar' }]
  }
  if (p.status === 'entrega') return [{ status: 'concluido', rotulo: 'Entregue' }]
  return []
}
