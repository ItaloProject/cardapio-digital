import pizzariaJson from '@cliente/pizzaria.json'
import cardapioJson from '@cliente/cardapio.json'
import type { Cardapio, Categoria, Item, Pizzaria, Variante } from '@/types'

export const CLIENTE = __CLIENTE__
export const pizzaria = pizzariaJson as unknown as Pizzaria
export const cardapio = cardapioJson as unknown as Cardapio

/** Preços do item como lista (ordenada pelos tamanhos quando for pizza) */
export function variantesDe(item: Item, categoria: Categoria): Variante[] {
  if (typeof item.preco === 'number') {
    return [{ key: 'unico', label: '', preco: item.preco }]
  }
  const lista = Object.entries(item.preco).map(([key, preco]) => {
    const tamanho = categoria.pizza ? cardapio.tamanhos.find((t) => t.id === key) : undefined
    return { key, label: tamanho?.nome ?? key, detalhe: tamanho?.detalhe, preco }
  })
  if (categoria.pizza) {
    const ordem = (k: string) => {
      const i = cardapio.tamanhos.findIndex((t) => t.id === k)
      return i === -1 ? 99 : i
    }
    lista.sort((a, b) => ordem(a.key) - ordem(b.key))
  }
  return lista
}

export function menorPreco(item: Item) {
  return typeof item.preco === 'number' ? item.preco : Math.min(...Object.values(item.preco))
}

export function temVariacoes(item: Item) {
  return typeof item.preco !== 'number' && Object.keys(item.preco).length > 1
}

export const TAGS = {
  vegetariana: { rotulo: 'Vegetariana', emoji: '🌱' },
  picante: { rotulo: 'Picante', emoji: '🌶️' },
  'mais-pedida': { rotulo: 'Mais pedida', emoji: '⭐' },
  novo: { rotulo: 'Novidade', emoji: '✨' },
  promocao: { rotulo: 'Promoção', emoji: '🏷️' },
} as const
