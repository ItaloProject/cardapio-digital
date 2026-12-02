import { useEffect, useRef, useState } from 'react'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Categoria } from '@/types'

interface Props {
  categorias: Categoria[]
  ativa: string
  onSelecionar: (id: string) => void
  busca: string
  onBusca: (v: string) => void
  filtroAtivo: boolean
  onFiltrar: () => void
}

export function StickyNav({ categorias, ativa, onSelecionar, busca, onBusca, filtroAtivo, onFiltrar }: Props) {
  const trilho = useRef<HTMLDivElement>(null)
  // no celular, a busca some ao rolar para baixo e volta ao rolar para cima
  const [recolhido, setRecolhido] = useState(false)

  // mantém a categoria ativa visível no carrossel de abas
  useEffect(() => {
    const el = trilho.current?.querySelector<HTMLElement>(`[data-cat="${ativa}"]`)
    const caixa = trilho.current
    if (!el || !caixa) return
    caixa.scrollTo({ left: el.offsetLeft - caixa.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' })
  }, [ativa])

  useEffect(() => {
    let ultimo = window.scrollY
    const aoRolar = () => {
      const y = window.scrollY
      if (y > ultimo + 8 && y > 240) setRecolhido(true)
      else if (y < ultimo - 8) setRecolhido(false)
      ultimo = y
    }
    window.addEventListener('scroll', aoRolar, { passive: true })
    return () => window.removeEventListener('scroll', aoRolar)
  }, [])

  return (
    <div className="sticky top-0 z-30 border-b border-line bg-background/85 backdrop-blur-xl">
      <div className="mx-auto max-w-6xl">
        {/* a busca fica visível enquanto houver texto, mesmo ao rolar */}
        <div className={cn('items-center gap-2 px-4 pt-2 sm:flex sm:px-6 sm:pt-3 lg:px-8', recolhido && !busca ? 'hidden' : 'flex')}>
          <label className="group relative block min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground transition group-focus-within:text-brand" />
            <input
              value={busca}
              onChange={(e) => onBusca(e.target.value)}
              placeholder="Buscar sabor, ingrediente ou bebida…"
              inputMode="search"
              className="h-11 w-full rounded-2xl border border-line bg-card pl-10 pr-10 text-[15px] outline-none transition placeholder:text-muted-foreground focus:border-brand focus:ring-4 focus:ring-brand-soft"
            />
            {busca && (
              <button
                type="button"
                onClick={() => onBusca('')}
                aria-label="Limpar busca"
                className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-brand-soft"
              >
                <X className="size-4" />
              </button>
            )}
          </label>
          <button
            type="button"
            onClick={onFiltrar}
            aria-label="Filtrar por tags"
            className="relative flex h-11 shrink-0 items-center gap-1.5 rounded-2xl border border-line bg-card px-3.5 text-sm font-bold sm:hidden"
          >
            <SlidersHorizontal className="size-[18px]" />
            Filtrar
            {filtroAtivo && <span className="absolute -right-1 -top-1 size-3 rounded-full bg-brand ring-2 ring-background" />}
          </button>
        </div>

        <div ref={trilho} className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-2 sm:px-6 sm:py-3 lg:px-8">
          {categorias.map((cat) => {
            const on = cat.id === ativa
            return (
              <button
                key={cat.id}
                data-cat={cat.id}
                onClick={() => onSelecionar(cat.id)}
                className={cn(
                  'shrink-0 rounded-full px-4 py-2.5 min-h-11 text-sm font-bold transition-colors',
                  on ? 'bg-brand text-on-brand shadow-md shadow-brand/30' : 'text-foreground/75 hover:text-foreground',
                )}
              >
                <span className="mr-1.5">{cat.emoji}</span>
                {cat.nome}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
