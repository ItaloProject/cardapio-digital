import type { ModoAtendimento } from '@/types'
import type { LinhaCarrinho } from '@/context/cart'
import { brl } from '@/lib/utils'
import { pizzaria } from '@/lib/data'

export interface DadosPedido {
  modo: ModoAtendimento
  nome: string
  telefone: string
  endereco: string
  referencia: string
  mesa: string
  pagamento: string
  troco: string
}

export const ROTULO_MODO: Record<ModoAtendimento, string> = {
  entrega: 'Entrega',
  retirada: 'Retirada no balcão',
  mesa: 'Consumo no local',
}

export function montarMensagem(linhas: LinhaCarrinho[], dados: DadosPedido, taxa: number, total: number, link?: string) {
  const subtotal = linhas.reduce((s, l) => s + l.qtd * l.preco, 0)
  const itens = linhas
    .map((l) => {
      const titulo = `${l.qtd}x ${l.nome}${l.variante ? ` (${l.variante})` : ''} — ${brl(l.qtd * l.preco)}`
      const extras = l.detalhes.map((d) => `   • ${d}`)
      if (l.obs) extras.push(`   Obs: ${l.obs}`)
      return [titulo, ...extras].join('\n')
    })
    .join('\n')

  const partes = [
    `*Novo pedido — ${pizzaria.nome}*`,
    '',
    '*Itens*',
    itens,
    '',
    `*Subtotal:* ${brl(subtotal)}`,
  ]
  if (dados.modo === 'entrega') partes.push(`*Taxa de entrega:* ${taxa > 0 ? brl(taxa) : 'Grátis'}`)
  partes.push(`*Total:* ${brl(total)}`, '', `*Tipo:* ${ROTULO_MODO[dados.modo]}`, `*Nome:* ${dados.nome}`)
  if (dados.telefone) partes.push(`*Telefone:* ${dados.telefone}`)
  if (dados.modo === 'entrega') {
    partes.push(`*Endereço:* ${dados.endereco}`)
    if (dados.referencia) partes.push(`*Referência:* ${dados.referencia}`)
  }
  if (dados.modo === 'mesa') partes.push(`*Mesa:* ${dados.mesa}`)
  partes.push(`*Pagamento:* ${dados.pagamento}${dados.pagamento === 'Dinheiro' && dados.troco ? ` (troco para ${dados.troco})` : ''}`)
  if (link) partes.push('', `*Acompanhar o pedido e pagar:* ${link}`)

  return partes.join('\n')
}

export function linkWhatsApp(mensagem: string) {
  const numero = pizzaria.whatsapp.replace(/\D/g, '')
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`
}
