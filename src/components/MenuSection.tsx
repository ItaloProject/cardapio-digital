import { SlideUpText } from '@/components/spell/slide-up-text'
import { ItemCard } from '@/components/ItemCard'
import type { Categoria, Item } from '@/types'

interface Props {
  categoria: Categoria
  itens: Item[]
  onAbrir: (item: Item, categoria: Categoria) => void
  onRapido: (item: Item, categoria: Categoria) => void
}

export function MenuSection({ categoria, itens, onAbrir, onRapido }: Props) {
  return (
    <section id={`cat-${categoria.id}`} data-secao={categoria.id} className="scroll-mt-40 pb-10">
      <div className="mb-3 flex items-end gap-3 px-1 sm:mb-4">
        <span className="text-3xl" aria-hidden>
          {categoria.emoji}
        </span>
        <div>
          <SlideUpText inView split="words" className="font-display text-2xl font-extrabold sm:text-3xl">
            {categoria.nome}
          </SlideUpText>
          {categoria.descricao && <p className="text-sm text-muted-foreground">{categoria.descricao}</p>}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {itens.map((item, i) => (
          <ItemCard key={item.id} item={item} categoria={categoria} indice={i} onAbrir={onAbrir} onRapido={onRapido} />
        ))}
      </div>
    </section>
  )
}
