import type { Pedido } from './api'

/** Resumo financeiro e operacional de um dia, calculado a partir da lista de pedidos */
export interface ResumoDia {
  /** Pedidos do dia não cancelados, finalizados ou não */
  pedidos: number
  finalizados: number
  emAndamento: number
  cancelados: number
  valorVendido: number
  ticketMedio: number
  porModo: Record<Pedido['modo'], number>
  pixAguardando: { quantidade: number; valor: number }
  pixRecebido: { quantidade: number; valor: number }
}

const FUSO = 'America/Sao_Paulo'

/** Data no formato AAAA-MM-DD, no horário de Brasília */
export function diaDe(iso: string): string {
  return new Date(iso).toLocaleDateString('en-CA', { timeZone: FUSO })
}

/** Valor do Pix: o total do pedido. Pedidos antigos, de antes da remoção, somam os centavos de identificação */
export function valorPixEsperado(p: Pedido): number {
  return Math.round(Number(p.total) * 100 + (p.centavos_pix ?? 0)) / 100
}

export function resumoDoDia(pedidos: Pedido[], agora: Date): ResumoDia {
  const hoje = agora.toLocaleDateString('en-CA', { timeZone: FUSO })
  const deHoje = pedidos.filter((p) => diaDe(p.criado_em) === hoje)
  const ativos = deHoje.filter((p) => p.status !== 'cancelado')

  // Só vira venda quando o pedido é finalizado; os em andamento aparecem à parte
  const finalizados = ativos.filter((p) => p.status === 'concluido')
  const valorVendido = finalizados.reduce((soma, p) => soma + Number(p.total), 0)
  const porModo: ResumoDia['porModo'] = { entrega: 0, retirada: 0, mesa: 0 }
  for (const p of ativos) porModo[p.modo] += 1

  const pixPendentes = ativos.filter((p) => p.pagamento === 'Pix' && p.pagamento_status !== 'pago')
  // Pix recebido hoje: confirmado com data de hoje, mesmo que o pedido tenha sido feito antes
  const pixRecebidos = pedidos.filter((p) => p.pagamento === 'Pix' && p.pagamento_status === 'pago' && p.pago_em && diaDe(p.pago_em) === hoje)

  return {
    pedidos: ativos.length,
    finalizados: finalizados.length,
    emAndamento: ativos.length - finalizados.length,
    cancelados: deHoje.length - ativos.length,
    valorVendido,
    ticketMedio: finalizados.length > 0 ? valorVendido / finalizados.length : 0,
    porModo,
    pixAguardando: { quantidade: pixPendentes.length, valor: pixPendentes.reduce((soma, p) => soma + valorPixEsperado(p), 0) },
    pixRecebido: { quantidade: pixRecebidos.length, valor: pixRecebidos.reduce((soma, p) => soma + valorPixEsperado(p), 0) },
  }
}
