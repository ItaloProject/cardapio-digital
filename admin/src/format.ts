/** Formatação de dinheiro e de horário do painel, num lugar só. */

const FORMATO_MOEDA = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** R$ 1.234,56 */
export const moeda = (valor: string | number) => FORMATO_MOEDA.format(Number(valor))

/** Hora curta no fuso do aparelho, ex.: 19:05 */
export const horaCurta = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** Hora curta no horário de Brasília, mesmo que o aparelho esteja em outro fuso */
export const horaBrasilia = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })
