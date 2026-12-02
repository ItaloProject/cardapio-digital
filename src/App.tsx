import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, SearchX } from 'lucide-react'
import { CartBar } from '@/components/CartBar'
import { CartSheet } from '@/components/CartSheet'
import { Footer } from '@/components/Footer'
import { Hero } from '@/components/Hero'
import { ItemSheet } from '@/components/ItemSheet'
import { MenuSection } from '@/components/MenuSection'
import { useCarrinho } from '@/context/cart'
import { StickyNav } from '@/components/StickyNav'
import { useTheme } from '@/hooks/useTheme'
import { cardapio, pizzaria, TAGS } from '@/lib/data'
import { cn, marcaSomeNoEscuro, normalizar } from '@/lib/utils'
import type { Categoria, Item, Tag } from '@/types'

export default function App() {
  const { escuro, alternar } = useTheme()
  const { adicionar } = useCarrinho()
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<Tag | null>(null)
  const [filtrosAbertos, setFiltrosAbertos] = useState(false)
  const [ativa, setAtiva] = useState(cardapio.categorias[0]?.id ?? '')
  const [selecao, setSelecao] = useState<{ item: Item; categoria: Categoria } | null>(null)
  const [carrinhoAberto, setCarrinhoAberto] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const travaScroll = useRef(0)

  // identidade da pizzaria: cor da marca, título da aba
  useEffect(() => {
    document.title = `${pizzaria.nome} · Cardápio`
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', pizzaria.tema.cor)
  }, [])

  // no tema escuro, uma marca quase preta vira botão claro com texto escuro
  useEffect(() => {
    const inverter = escuro && marcaSomeNoEscuro(pizzaria.tema.cor)
    const raiz = document.documentElement.style
    raiz.setProperty('--brand', inverter ? '#f2f2f0' : pizzaria.tema.cor)
    raiz.setProperty('--on-brand', inverter ? '#161819' : '#ffffff')
  }, [escuro])

  const tagsExistentes = useMemo(() => {
    const set = new Set<Tag>()
    cardapio.categorias.forEach((c) => c.itens.forEach((i) => i.tags?.forEach((t) => TAGS[t] && set.add(t))))
    return [...set]
  }, [])

  const visiveis = useMemo(() => {
    const q = normalizar(busca.trim())
    // buscar "vegetariana" ou "picante" também encontra os itens com essa etiqueta
    const tagsBuscadas = q ? (Object.keys(TAGS) as Tag[]).filter((t) => normalizar(TAGS[t].rotulo).includes(q)) : []
    return cardapio.categorias
      .map((categoria) => ({
        categoria,
        itens: categoria.itens.filter((i) => {
          if (filtro && !i.tags?.includes(filtro)) return false
          if (!q) return true
          return normalizar(`${i.nome} ${i.descricao ?? ''} ${categoria.nome}`).includes(q) || (i.tags ?? []).some((t) => tagsBuscadas.includes(t))
        }),
      }))
      .filter((g) => g.itens.length > 0)
  }, [busca, filtro])

  // scroll-spy: destaca a categoria que está no topo
  useEffect(() => {
    let raf = 0
    const atualizar = () => {
      raf = 0
      if (Date.now() < travaScroll.current) return
      const secoes = document.querySelectorAll<HTMLElement>('[data-secao]')
      let atual = ''
      secoes.forEach((s) => {
        if (s.getBoundingClientRect().top <= 190) atual = s.dataset.secao ?? atual
      })
      if (!atual && secoes[0]) atual = secoes[0].dataset.secao ?? ''
      if (atual) setAtiva(atual)
    }
    const aoRolar = () => {
      if (!raf) raf = requestAnimationFrame(atualizar)
    }
    window.addEventListener('scroll', aoRolar, { passive: true })
    atualizar()
    return () => {
      window.removeEventListener('scroll', aoRolar)
      cancelAnimationFrame(raf)
    }
  }, [visiveis])

  const irPara = useCallback((id: string) => {
    setAtiva(id)
    travaScroll.current = Date.now() + 900
    document.getElementById(`cat-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  const mostrarAviso = useCallback((texto: string) => {
    setAviso(texto)
    window.setTimeout(() => setAviso(null), 2200)
  }, [])

  const abrirItem = useCallback((item: Item, categoria: Categoria) => setSelecao({ item, categoria }), [])

  // Item sem variação entra no carrinho com um toque, sem abrir o painel
  const adicionarRapido = useCallback(
    (item: Item, categoria: Categoria) => {
      if (typeof item.preco !== 'number') return
      // A escolha é o que vai para o servidor; sem ela o pedido é recusado
      adicionar({
        nome: item.nome,
        preco: item.preco,
        qtd: 1,
        detalhes: [],
        escolha: { categoriaId: categoria.id, itemId: item.id, varKey: 'unico', meioItemId: null, borda: 0, adicionais: [] },
      })
      mostrarAviso(`1x ${item.nome} adicionado`)
    },
    [adicionar, mostrarAviso],
  )
  const fecharItem = useCallback(() => setSelecao(null), [])
  const fecharCarrinho = useCallback(() => setCarrinhoAberto(false), [])

  // Botão de filtro por tag, usado na linha do computador e no painel do celular
  const botaoTag = (t: Tag) => {
    const on = filtro === t
    return (
      <motion.button
        key={t}
        whileTap={{ scale: 0.92 }}
        onClick={() => setFiltro(on ? null : t)}
        className={cn(
          'inline-flex shrink-0 items-center gap-1.5 rounded-full border-2 px-3.5 py-1.5 text-sm font-bold transition-colors',
          on ? 'border-brand bg-brand text-on-brand' : 'border-line bg-card hover:border-brand/40',
        )}
      >
        <span aria-hidden>{TAGS[t].emoji}</span>
        {TAGS[t].rotulo}
        {on && <Check className="size-3.5" strokeWidth={3} />}
      </motion.button>
    )
  }

  return (
    <div className="min-h-dvh">
      <Hero escuro={escuro} alternarTema={alternar} />
      <StickyNav
        categorias={visiveis.map((g) => g.categoria)}
        ativa={ativa}
        onSelecionar={irPara}
        busca={busca}
        onBusca={setBusca}
        filtroAtivo={filtro !== null}
        onFiltrar={() => setFiltrosAbertos((v) => !v)}
      />

      {filtrosAbertos && (
        <div className="border-b border-line bg-background px-4 py-3 sm:hidden">
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">Mostra só os itens com a etiqueta escolhida.</p>
            {filtro && (
              <button type="button" onClick={() => setFiltro(null)} className="shrink-0 text-sm font-bold text-brand">
                Limpar
              </button>
            )}
          </div>
          <div className="no-scrollbar flex gap-2 overflow-x-auto">{tagsExistentes.map(botaoTag)}</div>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 pt-5 sm:px-6 lg:px-8">
        {tagsExistentes.length > 0 && (
          <div className="no-scrollbar -mx-4 mb-4 hidden items-center gap-2 overflow-x-auto px-4 sm:mb-6 sm:flex">
            <span className="shrink-0 text-sm font-semibold text-muted-foreground">Filtrar:</span>
            {tagsExistentes.map(botaoTag)}
          </div>
        )}

        <AnimatePresence mode="popLayout">
          {visiveis.length === 0 ? (
            <motion.div key="vazio" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="py-20 text-center">
              <SearchX className="mx-auto size-12 text-muted-foreground" />
              <p className="mt-3 font-display text-xl font-extrabold">Nada por aqui…</p>
              <p className="text-muted-foreground">Tente outro nome ou limpe os filtros.</p>
              <button
                onClick={() => {
                  setBusca('')
                  setFiltro(null)
                }}
                className="mt-4 rounded-full bg-brand px-5 py-2.5 font-bold text-on-brand active:scale-95"
              >
                Limpar busca
              </button>
            </motion.div>
          ) : (
            <motion.div key="lista" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              {visiveis.map(({ categoria, itens }) => (
                <MenuSection key={categoria.id} categoria={categoria} itens={itens} onAbrir={abrirItem} onRapido={adicionarRapido} />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <Footer />

      {pizzaria.pedidos.ativo && <CartBar onAbrir={() => setCarrinhoAberto(true)} />}
      <ItemSheet selecao={selecao} onFechar={fecharItem} onAdicionado={(t) => mostrarAviso(`${t} adicionado`)} />
      {pizzaria.pedidos.ativo && <CartSheet aberto={carrinhoAberto} onFechar={fecharCarrinho} />}

      <AnimatePresence>
        {aviso && (
          <motion.div
            key={aviso}
            className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex justify-center px-4"
            initial={{ y: -60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -60, opacity: 0 }}
            transition={{ type: 'spring', damping: 24, stiffness: 320 }}
          >
            <div className="flex items-center gap-2 rounded-full bg-foreground px-4 py-2.5 text-sm font-bold text-background shadow-2xl">
              <span className="grid size-5 place-items-center rounded-full bg-ok text-white">
                <Check className="size-3" strokeWidth={4} />
              </span>
              {aviso}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
