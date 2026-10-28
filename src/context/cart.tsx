import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react'
import { SLUG } from '@/lib/data'

/** Escolha do cliente, só com ids e opções. O preço é calculado no servidor, não aqui. */
export interface EscolhaCliente {
  categoriaId: string
  itemId: string
  /** Tamanho escolhido ("unico" para item de preço fixo) */
  varKey: string
  meioItemId: string | null
  /** Índice em bordas; 0 = sem borda */
  borda: number
  /** Índices em adicionais */
  adicionais: number[]
}

export interface LinhaCarrinho {
  id: string
  nome: string
  variante?: string
  /** Preço de 1 unidade, já com borda/adicionais. Só para mostrar; o pedido enviado usa a escolha. */
  preco: number
  qtd: number
  detalhes: string[]
  obs?: string
  /** Sem escolha, a linha é de uma versão antiga do carrinho e não pode ser enviada */
  escolha?: EscolhaCliente
}

type Acao =
  | { tipo: 'add'; linha: LinhaCarrinho }
  | { tipo: 'qtd'; id: string; qtd: number }
  | { tipo: 'remover'; id: string }
  | { tipo: 'limpar' }

const CHAVE = `cardapio:${SLUG}:carrinho`

function reducer(estado: LinhaCarrinho[], acao: Acao): LinhaCarrinho[] {
  switch (acao.tipo) {
    case 'add': {
      const igual = estado.find(
        (l) =>
          l.nome === acao.linha.nome &&
          l.variante === acao.linha.variante &&
          l.preco === acao.linha.preco &&
          (l.obs ?? '') === (acao.linha.obs ?? '') &&
          l.detalhes.join('|') === acao.linha.detalhes.join('|'),
      )
      if (igual) return estado.map((l) => (l === igual ? { ...l, qtd: l.qtd + acao.linha.qtd } : l))
      return [...estado, acao.linha]
    }
    case 'qtd':
      return estado.flatMap((l) => (l.id !== acao.id ? [l] : acao.qtd <= 0 ? [] : [{ ...l, qtd: acao.qtd }]))
    case 'remover':
      return estado.filter((l) => l.id !== acao.id)
    case 'limpar':
      return []
  }
}

function inicial(): LinhaCarrinho[] {
  try {
    const bruto = localStorage.getItem(CHAVE)
    return bruto ? (JSON.parse(bruto) as LinhaCarrinho[]) : []
  } catch {
    return []
  }
}

interface CarrinhoCtx {
  linhas: LinhaCarrinho[]
  quantidade: number
  subtotal: number
  adicionar: (linha: Omit<LinhaCarrinho, 'id'>) => void
  alterarQtd: (id: string, qtd: number) => void
  remover: (id: string) => void
  limpar: () => void
}

const Ctx = createContext<CarrinhoCtx | null>(null)

export function CarrinhoProvider({ children }: { children: ReactNode }) {
  const [linhas, dispatch] = useReducer(reducer, undefined, inicial)

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(linhas))
    } catch {
      /* ignora */
    }
  }, [linhas])

  const valor = useMemo<CarrinhoCtx>(
    () => ({
      linhas,
      quantidade: linhas.reduce((s, l) => s + l.qtd, 0),
      subtotal: linhas.reduce((s, l) => s + l.qtd * l.preco, 0),
      adicionar: (linha) => dispatch({ tipo: 'add', linha: { ...linha, id: crypto.randomUUID() } }),
      alterarQtd: (id, qtd) => dispatch({ tipo: 'qtd', id, qtd }),
      remover: (id) => dispatch({ tipo: 'remover', id }),
      limpar: () => dispatch({ tipo: 'limpar' }),
    }),
    [linhas],
  )

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export function useCarrinho() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useCarrinho fora do CarrinhoProvider')
  return ctx
}
