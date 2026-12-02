import type { Comanda, Pedido, RodadaComanda } from './api'
import { moeda } from './format'
import { valorPixEsperado } from './resumo'

/** Cupons para impressora térmica (bobina de 58 ou 80 mm). Não são documento fiscal. */

type Item = RodadaComanda['itens'][number]

const MODO: Record<Pedido['modo'], string> = { entrega: 'ENTREGA', retirada: 'RETIRADA', mesa: 'MESA' }

const escapar = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const dataHora = (iso: string | Date) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })

const linha = (rotulo: string, valor: string, classe = '') => `<div class="l ${classe}"><span>${escapar(rotulo)}</span><span>${escapar(valor)}</span></div>`
const texto = (t: string, classe = '') => `<div class="${classe}">${escapar(t)}</div>`
const TRACO = '<hr>'

function itemHtml(i: Item): string {
  const nome = `${i.qtd}x ${i.nome}${i.variante ? ` (${i.variante})` : ''}`
  return [
    linha(nome, moeda(i.preco * i.qtd), 'item'),
    i.detalhes.length > 0 ? texto(i.detalhes.join(' · '), 'sub') : '',
    i.obs ? texto(`OBS: ${i.obs}`, 'sub obs') : '',
  ].join('')
}

/** Nome de pessoa no pedido. Mesa sem nome informado vem gravada como "Mesa N", que não vale repetir. */
export function nomePessoa(p: Pick<Pedido, 'modo' | 'cliente'>): string {
  const nome = p.cliente.nome?.trim() ?? ''
  return p.modo === 'mesa' && nome === `Mesa ${p.cliente.mesa}` ? '' : nome
}

/** Comanda de um pedido: vai para a cozinha ou junto com a entrega */
export function cupomPedido(p: Pedido, loja: string): string {
  const c = p.cliente
  return [
    texto(loja, 'loja'),
    texto(`PEDIDO #${p.numero}`, 'titulo'),
    texto(dataHora(p.criado_em), 'centro'),
    texto(`${MODO[p.modo]}${p.modo === 'mesa' && c.mesa ? ` ${c.mesa}` : ''}`, 'titulo'),
    p.agendado_para ? texto(`AGENDADO: ${dataHora(p.agendado_para)}`, 'titulo') : '',
    TRACO,
    nomePessoa(p) ? texto(`Cliente: ${nomePessoa(p)}`, 'obs') : '',
    c.telefone ? texto(`Telefone: ${c.telefone}`) : '',
    p.modo === 'entrega' && c.endereco ? texto(`Endereço: ${c.endereco}`) : '',
    p.modo === 'entrega' && c.referencia ? texto(`Referência: ${c.referencia}`) : '',
    TRACO,
    p.itens.map(itemHtml).join(''),
    TRACO,
    p.modo === 'entrega' ? linha('Taxa de entrega', Number(p.taxa) > 0 ? moeda(p.taxa) : 'grátis') : '',
    linha('TOTAL', moeda(p.total), 'total'),
    texto(`Pagamento: ${p.pagamento}${p.troco ? ` (troco para ${p.troco})` : ''}`),
    p.pagamento === 'Pix' ? texto(p.pagamento_status === 'pago' ? 'PIX PAGO' : `PIX A RECEBER: ${moeda(valorPixEsperado(p))}`, 'obs') : '',
  ].join('')
}

/** Via da cozinha: o que preparar, em letra grande, sem preços, endereço ou pagamento */
export function cupomCozinha(p: Pedido): string {
  return [
    texto('COZINHA', 'centro'),
    texto(`#${p.numero}`, 'numero'),
    texto(`${MODO[p.modo]}${p.modo === 'mesa' && p.cliente.mesa ? ` ${p.cliente.mesa}` : ''}`, 'titulo'),
    p.agendado_para ? texto(`AGENDADO: ${dataHora(p.agendado_para)}`, 'titulo') : '',
    texto(`Pedido feito em ${dataHora(p.criado_em)}`, 'centro'),
    nomePessoa(p) ? texto(nomePessoa(p), 'titulo') : '',
    TRACO,
    p.itens
      .map((i) =>
        [
          texto(`${i.qtd}x ${i.nome}${i.variante ? ` (${i.variante})` : ''}`, 'prato'),
          ...i.detalhes.map((d) => texto(d, 'extra')),
          i.obs ? texto(`OBS: ${i.obs}`, 'alerta') : '',
        ].join(''),
      )
      .join(TRACO),
  ].join('')
}

export function imprimirCozinha(p: Pedido) {
  if (!imprimirCupom(`Cozinha #${p.numero}`, cupomCozinha(p))) window.alert(AVISO_BLOQUEIO)
}

/** Valor digitado no campo de troco ("100", "R$ 1.000,50"); null quando não dá para ler */
export function lerValor(texto: string): number | null {
  const limpo = texto.replace(/r\$|\s/gi, '')
  const normal = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : /^\d+\.\d{1,2}$/.test(limpo) ? limpo : limpo.replace(/\./g, '')
  return /^\d+(\.\d+)?$/.test(normal) ? Number(normal) : null
}

export interface Cobranca {
  tipo: 'pago' | 'pix' | 'dinheiro' | 'cartao' | 'outro'
  /** Quanto o entregador precisa receber (ou confirmar, no Pix) */
  valor: number
  levarTroco: number
  avisos: string[]
}

/** O que o entregador tem de fazer na porta */
export function cobranca(p: Pedido): Cobranca {
  const total = Number(p.total)
  if (p.pagamento_status === 'pago') return { tipo: 'pago', valor: 0, levarTroco: 0, avisos: ['JÁ PAGO - NÃO COBRAR'] }
  if (p.pagamento === 'Pix') {
    const valor = valorPixEsperado(p)
    return { tipo: 'pix', valor, levarTroco: 0, avisos: [`PIX NÃO CONFIRMADO: ${moeda(valor)}`, 'Confirmar antes de entregar'] }
  }
  const cobrar = `COBRAR ${moeda(total)}`
  if (/dinheiro/i.test(p.pagamento)) {
    const pagaCom = p.troco ? lerValor(p.troco) : null
    if (pagaCom !== null && pagaCom > total) {
      const levar = Math.round((pagaCom - total) * 100) / 100
      return { tipo: 'dinheiro', valor: total, levarTroco: levar, avisos: [cobrar, `LEVAR TROCO ${moeda(levar)}`, `Cliente paga com ${moeda(pagaCom)}`] }
    }
    return { tipo: 'dinheiro', valor: total, levarTroco: 0, avisos: [cobrar, 'Dinheiro', ...(p.troco && pagaCom === null ? [`Troco: ${p.troco}`] : [])] }
  }
  if (/cart/i.test(p.pagamento)) return { tipo: 'cartao', valor: total, levarTroco: 0, avisos: [cobrar, 'LEVAR MAQUININHA', p.pagamento] }
  return { tipo: 'outro', valor: total, levarTroco: 0, avisos: [cobrar, p.pagamento] }
}

const avisosHtml = (c: Cobranca) => texto(c.avisos[0], 'alerta') + c.avisos.slice(1).map((a) => texto(a, 'titulo')).join('')

const enderecoHtml = (p: Pedido) =>
  [
    texto(nomePessoa(p) || 'Cliente sem nome', 'prato'),
    texto(p.cliente.endereco || 'Sem endereço', 'prato'),
    p.cliente.referencia ? texto(`Ref.: ${p.cliente.referencia}`, 'extra') : '',
    p.cliente.telefone ? texto(`Tel.: ${p.cliente.telefone}`, 'extra') : '',
  ].join('')

const conferirHtml = (p: Pedido) => p.itens.map((i) => texto(`[ ] ${i.qtd}x ${i.nome}${i.variante ? ` (${i.variante})` : ''}`)).join('')

/** Via do entregador: para onde ir, o que levar e quanto cobrar */
export function cupomEntregador(p: Pedido, loja: string): string {
  return [
    texto(loja, 'loja'),
    texto('VIA DO ENTREGADOR', 'centro'),
    texto(`#${p.numero}`, 'numero'),
    p.entregador_nome ? texto(`Entregador: ${p.entregador_nome}`, 'centro') : '',
    p.agendado_para ? texto(`AGENDADO: ${dataHora(p.agendado_para)}`, 'titulo') : '',
    TRACO,
    enderecoHtml(p),
    TRACO,
    conferirHtml(p),
    TRACO,
    linha('TOTAL', moeda(p.total), 'total'),
    avisosHtml(cobranca(p)),
  ].join('')
}

/** Uma folha para a saída com vários pedidos, com o acerto na volta */
export function cupomRoteiro(pedidos: Pedido[], loja: string, entregador = '', agora = new Date()): string {
  const contas = pedidos.map(cobranca)
  const soma = (tipos: Cobranca['tipo'][]) => contas.filter((c) => tipos.includes(c.tipo)).reduce((s, c) => s + c.valor, 0)
  const troco = contas.reduce((s, c) => s + c.levarTroco, 0)
  const pix = soma(['pix'])
  const outros = soma(['outro'])
  return [
    texto(loja, 'loja'),
    texto('ROTEIRO DE ENTREGA', 'titulo'),
    entregador ? texto(entregador, 'titulo') : '',
    texto(`${dataHora(agora)} · ${pedidos.length} pedido(s)`, 'centro'),
    ...pedidos.map((p, n) => [TRACO, texto(`${n + 1}) PEDIDO #${p.numero}`, 'titulo'), enderecoHtml(p), conferirHtml(p), linha('Total', moeda(p.total), 'item'), avisosHtml(contas[n])].join('')),
    TRACO,
    texto('ACERTO NA VOLTA', 'titulo'),
    linha('Dinheiro a receber', moeda(soma(['dinheiro']))),
    linha('Na maquininha', moeda(soma(['cartao']))),
    pix > 0 ? linha('Pix a confirmar', moeda(pix)) : '',
    outros > 0 ? linha('Outras formas', moeda(outros)) : '',
    linha('Troco para levar', moeda(troco), 'total'),
  ].join('')
}

export function imprimirEntregador(p: Pedido, loja: string) {
  if (!imprimirCupom(`Entregador #${p.numero}`, cupomEntregador(p, loja))) window.alert(AVISO_BLOQUEIO)
}

/** Junta o que se repete entre as rodadas, para a conta sair curta */
export function juntarItens(rodadas: RodadaComanda[]): Item[] {
  const juntos = new Map<string, Item>()
  for (const r of rodadas) {
    if (r.status === 'cancelado') continue
    for (const i of r.itens) {
      const chave = JSON.stringify([i.nome, i.variante, i.preco, i.detalhes])
      const atual = juntos.get(chave)
      if (atual) atual.qtd += i.qtd
      else juntos.set(chave, { ...i, obs: null })
    }
  }
  return [...juntos.values()]
}

/** Conta da mesa, para o cliente conferir antes de pagar */
export function cupomConta(comanda: Comanda, rodadas: RodadaComanda[], loja: string, agora = new Date()): string {
  return [
    texto(loja, 'loja'),
    texto(`CONTA · MESA ${comanda.mesa}`, 'titulo'),
    comanda.cliente_nome ? texto(comanda.cliente_nome, 'titulo') : '',
    texto(`Aberta em ${dataHora(comanda.aberta_em)}`, 'centro'),
    texto(`Impressa em ${dataHora(agora)}`, 'centro'),
    TRACO,
    juntarItens(rodadas).map(itemHtml).join(''),
    TRACO,
    linha('TOTAL', moeda(comanda.total), 'total'),
    TRACO,
    texto('Conferência de consumo', 'centro'),
  ].join('')
}

/** A largura segue o papel configurado na impressora; o limite de 80 mm evita esticar em folha A4 */
export const ESTILO_CUPOM = `@page{margin:0}
html,body{margin:0;padding:0;background:#fff}
.cupom{box-sizing:border-box;max-width:80mm;padding:2mm 3mm 8mm;color:#000;font:600 12px/1.35 'Courier New',monospace;overflow-wrap:anywhere}
.cupom hr{border:0;border-top:1px dashed #000;margin:6px 0}
.cupom .loja{text-align:center;font-size:15px;font-weight:700;text-transform:uppercase}
.cupom .titulo{text-align:center;font-size:15px;font-weight:700}
.cupom .centro{text-align:center}
.cupom .l{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}
.cupom .l span:last-child{white-space:nowrap}
.cupom .item{font-size:13px;margin-top:3px}
.cupom .sub{padding-left:3ch}
.cupom .obs{font-weight:700}
.cupom .total{font-size:16px;font-weight:700}
.cupom .numero{text-align:center;font-size:30px;font-weight:700;line-height:1.1}
.cupom .prato{font-size:17px;font-weight:700;line-height:1.25}
.cupom .extra{font-size:14px;padding-left:2ch}
.cupom .alerta{font-size:15px;font-weight:700;border:2px solid #000;padding:2px 4px;margin-top:4px}`

/** Abre a janela de impressão. Devolve false se o navegador bloqueou a janela. */
export function imprimirCupom(titulo: string, corpo: string): boolean {
  const janela = window.open('', '_blank', 'width=360,height=640')
  if (!janela) return false
  janela.document.write(`<!doctype html><meta charset="utf-8"><title>${escapar(titulo)}</title><style>${ESTILO_CUPOM}</style><div class="cupom">${corpo}</div>`)
  janela.document.close()
  janela.focus()
  janela.print()
  return true
}

export const AVISO_BLOQUEIO = 'O navegador bloqueou a janela de impressão. Libere os pop-ups deste site e tente de novo.'
