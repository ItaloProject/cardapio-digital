import { motion } from 'motion/react'
import { Plus } from 'lucide-react'
import { PopButton } from '@/components/spell/pop-button'
import { PizzaArt } from '@/components/PizzaArt'
import { TagBadge } from '@/components/TagBadge'
import { useCarrinho } from '@/context/cart'
import { menorPreco, pizzaria, temVariacoes, variantesDe } from '@/lib/data'
import { asset, brl, cn, hash, popMarca } from '@/lib/utils'
import type { Categoria, Item } from '@/types'

// Pizza "sai da caixa" ao passar o mouse: a caixa (fundo) fica parada e a pizza sobe e inclina
const saida = {
  repouso: { y: 0, rotate: 0, scale: 1, filter: 'drop-shadow(0px 0px 0px rgba(0,0,0,0))' },
  ativo: {
    y: -10,
    rotate: -7,
    scale: 1.06,
    filter: 'drop-shadow(0px 14px 12px rgba(0,0,0,0.3))',
    transition: { type: 'spring', stiffness: 320, damping: 14 },
  },
} as const

export function Foto({ item, categoria, className, grande }: { item: Item; categoria: Categoria; className?: string; grande?: boolean }) {
  if (item.imagem) {
    return <img src={asset(item.imagem)} alt={item.nome} loading="lazy" className={cn('size-full object-cover', className)} />
  }
  if (categoria.pizza) {
    return (
      <div className={cn('grid size-full place-items-center p-2.5', className)}>
        <PizzaArt seed={hash(item.id)} recheio={item.tags?.includes('mais-pedida') ? 2 : 1} className={grande ? 'h-full w-auto py-3' : 'w-full'} />
      </div>
    )
  }
  return (
    <div className={cn('grid size-full place-items-center text-5xl', className)}>
      <span aria-hidden>{categoria.emoji}</span>
    </div>
  )
}

interface Props {
  item: Item
  categoria: Categoria
  indice: number
  onAbrir: (item: Item, categoria: Categoria) => void
  onRapido: (item: Item, categoria: Categoria) => void
}

export function ItemCard({ item, categoria, indice, onAbrir, onRapido }: Props) {
  const variantes = variantesDe(item, categoria)
  const indisponivel = item.indisponivel
  const podePedir = pizzaria.pedidos.ativo && !indisponivel
  // Sem tamanho nem variação: o "+" adiciona direto
  const semVariacao = !categoria.pizza && typeof item.preco === 'number'
  // Quantidade deste item já no carrinho (soma as linhas com o mesmo nome)
  const { linhas } = useCarrinho()
  const noCarrinho = linhas.filter((l) => l.nome === item.nome).reduce((s, l) => s + l.qtd, 0)

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -40px 0px' }}
      transition={{ duration: 0.45, delay: Math.min(indice, 3) * 0.06, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* cartão sem inclinação 3D: a inclinação fazia o clique cair em outro elemento em alguns navegadores */}
      <div className="rounded-3xl border border-line bg-card shadow-sm shadow-black/[0.03]">
        <motion.div initial="repouso" whileHover="ativo" className={cn('flex gap-3 p-3', indisponivel && 'opacity-60')}>
          <button
            type="button"
            onClick={() => onAbrir(item, categoria)}
            className="flex min-w-0 flex-1 cursor-pointer gap-3 rounded-2xl text-left outline-none focus-visible:ring-4 focus-visible:ring-brand-soft"
          >
          <div className="min-w-0 flex-1 py-1 pl-1">
            <h3 className="font-display text-[1.15rem] font-extrabold leading-tight">{item.nome}</h3>
            {item.descricao && <p className="mt-1 line-clamp-2 text-[13.5px] leading-snug text-muted-foreground sm:line-clamp-3">{item.descricao}</p>}

            {(item.tags?.length || indisponivel) && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {indisponivel && (
                  <span className="rounded-full bg-neutral-500/15 px-2 py-0.5 text-[11px] font-bold text-muted-foreground">Indisponível hoje</span>
                )}
                {item.tags?.map((t) => <TagBadge key={t} tag={t} />)}
              </div>
            )}

            <div className="mt-3">
              {temVariacoes(item) ? (
                <div className="flex flex-wrap items-baseline gap-x-1.5 text-sm">
                  <span className="text-xs text-muted-foreground">a partir de</span>
                  <span className="text-lg font-extrabold text-brand dark:text-foreground">{brl(menorPreco(item))}</span>
                </div>
              ) : (
                <span className="text-lg font-extrabold text-brand dark:text-foreground">{brl(variantes[0].preco)}</span>
              )}
            </div>
          </div>
          </button>

          <div className="relative h-28 w-28 shrink-0 sm:h-32 sm:w-32">
            <button
              type="button"
              onClick={() => onAbrir(item, categoria)}
              aria-label={`Ver ${item.nome}`}
              className="size-full rounded-2xl bg-brand-soft outline-none focus-visible:ring-4 focus-visible:ring-brand-soft"
            >
              <motion.div variants={saida} className="size-full">
                <Foto item={item} categoria={categoria} className="rounded-2xl" />
              </motion.div>
            </button>
            {podePedir && (
              <PopButton
                size="sm"
                aria-label={semVariacao ? `Adicionar ${item.nome}` : `Escolher opções de ${item.nome}`}
                onClick={() => (semVariacao ? onRapido(item, categoria) : onAbrir(item, categoria))}
                className={cn(
                  'absolute -bottom-2 -right-2 rounded-full',
                  semVariacao ? 'size-11 px-0' : 'h-11 px-4 text-sm font-bold',
                  popMarca,
                )}
              >
                {semVariacao ? <Plus className="size-5" /> : 'Escolher'}
              </PopButton>
            )}
            {noCarrinho > 0 && (
              <span
                aria-label={`${noCarrinho} no carrinho`}
                className="absolute -left-2 -top-2 grid h-6 min-w-6 place-items-center rounded-full bg-on-brand px-1.5 text-xs font-extrabold text-brand shadow-md ring-2 ring-brand"
              >
                {noCarrinho}
              </span>
            )}
          </div>
        </motion.div>
      </div>
    </motion.div>
  )
}
