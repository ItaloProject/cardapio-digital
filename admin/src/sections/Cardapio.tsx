import { useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, Copy, Plus, Trash2, X } from 'lucide-react'
import type { Cardapio, Categoria, Item, Opcao, Tag, Tamanho } from '@/types'
import { Area, Botao, BotaoIcone, Campo, Cartao, Chave, Imagem, Numero, Texto, cn, slugify } from '../ui'

const TAGS: { id: Tag; rotulo: string; emoji: string }[] = [
  { id: 'mais-pedida', rotulo: 'Mais pedida', emoji: '⭐' },
  { id: 'novo', rotulo: 'Novidade', emoji: '✨' },
  { id: 'vegetariana', rotulo: 'Vegetariana', emoji: '🌱' },
  { id: 'picante', rotulo: 'Picante', emoji: '🌶️' },
  { id: 'promocao', rotulo: 'Promoção', emoji: '🏷️' },
]

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function mover<T>(lista: T[], i: number, d: -1 | 1) {
  const j = i + d
  if (j < 0 || j >= lista.length) return lista
  const nova = [...lista]
  ;[nova[i], nova[j]] = [nova[j], nova[i]]
  return nova
}

function idUnico(base: string, existentes: string[]) {
  const raiz = slugify(base) || 'item'
  let id = raiz
  for (let n = 2; existentes.includes(id); n++) id = `${raiz}-${n}`
  return id
}

function resumoPreco(item: Item) {
  if (typeof item.preco === 'number') return item.preco > 0 ? brl(item.preco) : 'sem preço'
  const valores = Object.values(item.preco).filter((v) => v > 0)
  if (!valores.length) return 'sem preço'
  return valores.length > 1 ? `a partir de ${brl(Math.min(...valores))}` : brl(valores[0])
}

// ---------- tamanhos / bordas / adicionais ----------

function Tamanhos({ cardapio: c, onChange }: { cardapio: Cardapio; onChange: (c: Cardapio) => void }) {
  const alterar = (i: number, parcial: Partial<Tamanho>) => {
    const atual = c.tamanhos[i]
    let categorias = c.categorias
    if (parcial.id !== undefined && parcial.id !== atual.id) {
      const novo = parcial.id.trim().toUpperCase().slice(0, 4)
      if (!novo || c.tamanhos.some((t, j) => j !== i && t.id === novo)) return
      parcial = { ...parcial, id: novo }
      // renomeia a chave de preço em todos os itens de pizza
      categorias = c.categorias.map((cat) =>
        !cat.pizza
          ? cat
          : {
              ...cat,
              itens: cat.itens.map((it) =>
                typeof it.preco === 'number' || !(atual.id in it.preco)
                  ? it
                  : { ...it, preco: Object.fromEntries(Object.entries(it.preco).map(([k, v]) => [k === atual.id ? novo : k, v])) },
              ),
            },
      )
    }
    onChange({ ...c, categorias, tamanhos: c.tamanhos.map((t, j) => (j === i ? { ...t, ...parcial } : t)) })
  }

  const remover = (i: number) => {
    const { id } = c.tamanhos[i]
    onChange({
      ...c,
      tamanhos: c.tamanhos.filter((_, j) => j !== i),
      categorias: c.categorias.map((cat) =>
        !cat.pizza
          ? cat
          : {
              ...cat,
              itens: cat.itens.map((it) => (typeof it.preco === 'number' ? it : { ...it, preco: Object.fromEntries(Object.entries(it.preco).filter(([k]) => k !== id)) })),
            },
      ),
    })
  }

  const adicionar = () => {
    let n = c.tamanhos.length + 1
    while (c.tamanhos.some((t) => t.id === `T${n}`)) n++
    onChange({ ...c, tamanhos: [...c.tamanhos, { id: `T${n}`, nome: 'Novo tamanho', detalhe: '' }] })
  }

  return (
    <div>
      <div className="mb-2 hidden grid-cols-[4.5rem_1fr_1fr_2rem] gap-2 px-1 text-xs font-bold text-stone-500 sm:grid">
        <span>Sigla</span>
        <span>Nome</span>
        <span>Detalhe</span>
        <span />
      </div>
      <div className="space-y-2">
        {c.tamanhos.map((t, i) => (
          <div key={i} className="grid grid-cols-[4.5rem_1fr_2rem] items-center gap-2 sm:grid-cols-[4.5rem_1fr_1fr_2rem]">
            <Texto valor={t.id} onChange={(v) => alterar(i, { id: v })} className="text-center font-bold uppercase" maxLength={4} />
            <Texto valor={t.nome} onChange={(v) => alterar(i, { nome: v })} placeholder="Média" />
            <Texto valor={t.detalhe ?? ''} onChange={(v) => alterar(i, { detalhe: v })} placeholder="6 fatias" className="col-span-2 sm:col-span-1" />
            <BotaoIcone rotulo="Remover tamanho" onClick={() => remover(i)} className="hover:text-red-600">
              <X className="size-4" />
            </BotaoIcone>
          </div>
        ))}
      </div>
      <Botao className="mt-3" onClick={adicionar}>
        <Plus className="size-4" /> Tamanho
      </Botao>
    </div>
  )
}

function ListaOpcoes({ lista, onChange, textoAdd, primeiraSem }: { lista: Opcao[]; onChange: (l: Opcao[]) => void; textoAdd: string; primeiraSem?: boolean }) {
  return (
    <div>
      <div className="space-y-2">
        {lista.map((o, i) => (
          <div key={i} className="grid grid-cols-[1fr_8rem_2rem] items-center gap-2">
            <Texto valor={o.nome} onChange={(v) => onChange(lista.map((x, j) => (j === i ? { ...x, nome: v } : x)))} placeholder="Nome" />
            <Numero prefixo="R$" valor={o.preco} onChange={(v) => onChange(lista.map((x, j) => (j === i ? { ...x, preco: v ?? 0 } : x)))} />
            <BotaoIcone rotulo="Remover" onClick={() => onChange(lista.filter((_, j) => j !== i))} className="hover:text-red-600">
              <X className="size-4" />
            </BotaoIcone>
          </div>
        ))}
      </div>
      {primeiraSem && lista.length > 0 && <p className="mt-2 text-xs text-stone-500">A primeira opção é a padrão do cliente (normalmente “sem borda”, preço 0).</p>}
      <Botao className="mt-3" onClick={() => onChange([...lista, { nome: '', preco: 0 }])}>
        <Plus className="size-4" /> {textoAdd}
      </Botao>
    </div>
  )
}

function Acordeao({ titulo, resumo, children, aberto: abertoInicial = false }: { titulo: string; resumo?: string; children: ReactNode; aberto?: boolean }) {
  const [aberto, setAberto] = useState(abertoInicial)
  return (
    <div className="rounded-xl border border-stone-200">
      <button type="button" onClick={() => setAberto(!aberto)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left">
        <span>
          <span className="block text-sm font-extrabold">{titulo}</span>
          {resumo && <span className="block text-xs text-stone-500">{resumo}</span>}
        </span>
        <ChevronDown className={cn('size-5 text-stone-500 transition', aberto && 'rotate-180')} />
      </button>
      {aberto && <div className="border-t border-stone-200 p-4">{children}</div>}
    </div>
  )
}

// ---------- item ----------

function precosPizza(item: Item): Record<string, number> {
  return typeof item.preco === 'number' ? {} : item.preco
}

function PrecoItem({ item, categoria, tamanhos, onChange }: { item: Item; categoria: Categoria; tamanhos: Tamanho[]; onChange: (p: Item['preco']) => void }) {
  if (categoria.pizza) {
    const precos = precosPizza(item)
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tamanhos.map((t) => (
          <Campo key={t.id} rotulo={`${t.nome} (${t.id})`} dica={t.detalhe}>
            <Numero
              prefixo="R$"
              valor={precos[t.id]}
              placeholder="—"
              onChange={(v) => {
                const novo = { ...precos }
                if (v === undefined) delete novo[t.id]
                else novo[t.id] = v
                onChange(novo)
              }}
            />
          </Campo>
        ))}
        {tamanhos.length === 0 && <p className="col-span-full text-sm text-stone-500">Cadastre os tamanhos em “Opções das pizzas”.</p>}
        <p className="col-span-full text-xs text-stone-500">Deixe em branco os tamanhos que esta pizza não tem.</p>
      </div>
    )
  }

  const unico = typeof item.preco === 'number'
  const opcoes = unico ? [] : Object.entries(item.preco as Record<string, number>)
  const reconstruir = (lista: [string, number][]) => onChange(Object.fromEntries(lista))

  return (
    <div>
      <div className="mb-3 inline-flex rounded-lg bg-stone-200/70 p-1 text-sm font-bold">
        <button type="button" onClick={() => !unico && onChange(opcoes[0]?.[1] ?? 0)} className={cn('rounded-md px-3 py-1', unico ? 'bg-white shadow-sm' : 'text-stone-600')}>
          Preço único
        </button>
        <button type="button" onClick={() => unico && onChange({ Opção: item.preco as number })} className={cn('rounded-md px-3 py-1', !unico ? 'bg-white shadow-sm' : 'text-stone-600')}>
          Várias opções
        </button>
      </div>
      {unico ? (
        <div className="max-w-40">
          <Numero prefixo="R$" valor={item.preco as number} onChange={(v) => onChange(v ?? 0)} />
        </div>
      ) : (
        <div className="space-y-2">
          {opcoes.map(([rotulo, valor], i) => (
            <div key={i} className="grid grid-cols-[1fr_8rem_2rem] items-center gap-2">
              <Texto
                valor={rotulo}
                placeholder="Ex: Copo 400ml"
                onChange={(v) => !opcoes.some(([r], j) => j !== i && r === v) && reconstruir(opcoes.map(([r, p], j) => [j === i ? v : r, p]))}
              />
              <Numero prefixo="R$" valor={valor} onChange={(v) => reconstruir(opcoes.map(([r, p], j) => [r, j === i ? (v ?? 0) : p]))} />
              <BotaoIcone rotulo="Remover opção" onClick={() => opcoes.length > 1 && reconstruir(opcoes.filter((_, j) => j !== i))} disabled={opcoes.length <= 1}>
                <X className="size-4" />
              </BotaoIcone>
            </div>
          ))}
          <Botao
            onClick={() => {
              let n = opcoes.length + 1
              while (opcoes.some(([r]) => r === `Opção ${n}`)) n++
              reconstruir([...opcoes, [`Opção ${n}`, 0]])
            }}
          >
            <Plus className="size-4" /> Opção
          </Botao>
        </div>
      )}
    </div>
  )
}

interface ItemEditorProps {
  slug: string
  item: Item
  categoria: Categoria
  tamanhos: Tamanho[]
  primeiro: boolean
  ultimo: boolean
  abrirInicial: boolean
  onChange: (i: Item) => void
  onMover: (d: -1 | 1) => void
  onDuplicar: () => void
  onExcluir: () => void
}

function ItemEditor({ slug, item, categoria, tamanhos, primeiro, ultimo, abrirInicial, onChange, onMover, onDuplicar, onExcluir }: ItemEditorProps) {
  const [aberto, setAberto] = useState(abrirInicial)
  const set = (parcial: Partial<Item>) => onChange({ ...item, ...parcial })
  const tags = item.tags ?? []

  return (
    <div className={cn('rounded-xl border bg-white transition', aberto ? 'border-acc/40 shadow-sm' : 'border-stone-200', item.indisponivel && 'opacity-70')}>
      <div className="flex items-center gap-2 p-2">
        <button type="button" onClick={() => setAberto(!aberto)} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1 text-left">
          <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-acc-soft text-xl">
            {item.imagem ? <img src={item.imagem} alt="" className="size-full object-cover" /> : categoria.emoji}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-extrabold">{item.nome || 'Sem nome'}</span>
            <span className="block truncate text-xs text-stone-500">
              {resumoPreco(item)}
              {item.indisponivel && ' · indisponível'}
              {tags.length > 0 && ' · ' + tags.map((t) => TAGS.find((x) => x.id === t)?.emoji).join(' ')}
            </span>
          </span>
          <ChevronDown className={cn('size-4 shrink-0 text-stone-400 transition', aberto && 'rotate-180')} />
        </button>
        <button
          type="button"
          onClick={() => set({ indisponivel: item.indisponivel ? undefined : true })}
          aria-pressed={!!item.indisponivel}
          className={cn(
            'h-8 shrink-0 rounded-full px-3 text-xs font-bold transition',
            item.indisponivel ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-stone-100 text-stone-600 hover:bg-stone-200',
          )}
        >
          {item.indisponivel ? 'Esgotado · reativar' : 'Pausar'}
        </button>
        <div className="flex shrink-0">
          <BotaoIcone rotulo="Subir" onClick={() => onMover(-1)} disabled={primeiro}>
            <ArrowUp className="size-4" />
          </BotaoIcone>
          <BotaoIcone rotulo="Descer" onClick={() => onMover(1)} disabled={ultimo}>
            <ArrowDown className="size-4" />
          </BotaoIcone>
          <BotaoIcone rotulo="Duplicar" onClick={onDuplicar}>
            <Copy className="size-4" />
          </BotaoIcone>
          <BotaoIcone rotulo="Excluir" onClick={onExcluir} className="hover:text-red-600">
            <Trash2 className="size-4" />
          </BotaoIcone>
        </div>
      </div>

      {aberto && (
        <div className="space-y-5 border-t border-stone-100 p-4">
          <div className="flex flex-wrap gap-5">
            <div className="min-w-64 flex-1 space-y-4">
              <Campo rotulo="Nome">
                <Texto valor={item.nome} onChange={(v) => set({ nome: v })} placeholder="Ex: Calabresa" />
              </Campo>
              <Campo rotulo="Descrição / ingredientes">
                <Area valor={item.descricao ?? ''} onChange={(v) => set({ descricao: v })} placeholder="Molho, mussarela, calabresa, cebola…" />
              </Campo>
            </div>
            <div>
              <span className="mb-1 block text-[13px] font-bold text-stone-700">Foto</span>
              <Imagem slug={slug} tipo="foto" valor={item.imagem} onChange={(c) => set({ imagem: c })} maximo={800} tamanho="size-32" />
              {!item.imagem && <p className="mt-1 max-w-32 text-xs text-stone-500">Sem foto, o cardápio usa uma ilustração.</p>}
            </div>
          </div>

          <div>
            <span className="mb-2 block text-[13px] font-bold text-stone-700">Preço</span>
            <PrecoItem item={item} categoria={categoria} tamanhos={tamanhos} onChange={(p) => set({ preco: p })} />
          </div>

          <div>
            <span className="mb-2 block text-[13px] font-bold text-stone-700">Etiquetas</span>
            <div className="flex flex-wrap gap-2">
              {TAGS.map((t) => {
                const on = tags.includes(t.id)
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => set({ tags: on ? tags.filter((x) => x !== t.id) : [...tags, t.id] })}
                    className={cn('rounded-full border-2 px-3 py-1 text-sm font-bold transition', on ? 'border-acc bg-acc-soft text-acc-dark' : 'border-stone-200 text-stone-600 hover:border-stone-300')}
                  >
                    {t.emoji} {t.rotulo}
                  </button>
                )
              })}
            </div>
          </div>

          <Chave ligado={!!item.indisponivel} onChange={(v) => set({ indisponivel: v || undefined })} rotulo="Indisponível hoje" dica="Continua no cardápio, mas o cliente não consegue pedir." />
        </div>
      )}
    </div>
  )
}

// ---------- categoria ----------

interface CategoriaEditorProps {
  slug: string
  categoria: Categoria
  cardapio: Cardapio
  indice: number
  total: number
  onChange: (c: Categoria) => void
  onMover: (d: -1 | 1) => void
  onExcluir: () => void
}

function CategoriaEditor({ slug, categoria: cat, cardapio, indice, total, onChange, onMover, onExcluir }: CategoriaEditorProps) {
  const [aberta, setAberta] = useState(false)
  const [novoId, setNovoId] = useState<string | null>(null)
  const set = (parcial: Partial<Categoria>) => onChange({ ...cat, ...parcial })
  const todosIds = cardapio.categorias.flatMap((c) => c.itens.map((i) => i.id))

  const alternarPizza = (pizza: boolean) => {
    const primeira = cardapio.tamanhos[0]?.id
    onChange({
      ...cat,
      pizza: pizza || undefined,
      itens: pizza ? cat.itens.map((i) => (typeof i.preco === 'number' && primeira ? { ...i, preco: i.preco > 0 ? { [primeira]: i.preco } : {} } : i)) : cat.itens,
    })
  }

  const addItem = () => {
    const id = idUnico('novo-item', todosIds)
    setNovoId(id)
    set({ itens: [...cat.itens, { id, nome: '', preco: cat.pizza ? {} : 0 }] })
  }

  return (
    <div className={cn('rounded-2xl border bg-white shadow-sm', aberta ? 'border-stone-300' : 'border-stone-200')}>
      <div className="flex items-center gap-2 p-3">
        <button type="button" onClick={() => setAberta(!aberta)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-acc-soft text-2xl">{cat.emoji}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-extrabold">{cat.nome || 'Categoria sem nome'}</span>
            <span className="block text-xs text-stone-500">
              {cat.itens.length} {cat.itens.length === 1 ? 'item' : 'itens'}
              {cat.pizza ? ' · pizzas (tamanhos, meio a meio, borda)' : ''}
            </span>
          </span>
          <ChevronDown className={cn('size-5 text-stone-400 transition', aberta && 'rotate-180')} />
        </button>
        <BotaoIcone rotulo="Subir categoria" onClick={() => onMover(-1)} disabled={indice === 0}>
          <ArrowUp className="size-4" />
        </BotaoIcone>
        <BotaoIcone rotulo="Descer categoria" onClick={() => onMover(1)} disabled={indice === total - 1}>
          <ArrowDown className="size-4" />
        </BotaoIcone>
        <BotaoIcone rotulo="Excluir categoria" onClick={onExcluir} className="hover:text-red-600">
          <Trash2 className="size-4" />
        </BotaoIcone>
      </div>

      {aberta && (
        <div className="space-y-5 border-t border-stone-100 p-4">
          <div className="grid gap-4 sm:grid-cols-[5rem_1fr_1.5fr]">
            <Campo rotulo="Emoji">
              <Texto valor={cat.emoji} onChange={(v) => set({ emoji: v })} className="text-center text-xl" maxLength={4} />
            </Campo>
            <Campo rotulo="Nome da categoria">
              <Texto valor={cat.nome} onChange={(v) => set({ nome: v })} placeholder="Ex: Pizzas Tradicionais" />
            </Campo>
            <Campo rotulo="Descrição (opcional)">
              <Texto valor={cat.descricao ?? ''} onChange={(v) => set({ descricao: v || undefined })} placeholder="Ex: Os clássicos de sempre" />
            </Campo>
          </div>

          <Chave ligado={!!cat.pizza} onChange={alternarPizza} rotulo="Esta categoria é de pizzas" dica="Ativa tamanhos, meio a meio, borda recheada e adicionais." />

          <div className="space-y-2">
            {cat.itens.map((item, i) => (
              <ItemEditor
                key={item.id}
                slug={slug}
                item={item}
                categoria={cat}
                tamanhos={cardapio.tamanhos}
                primeiro={i === 0}
                ultimo={i === cat.itens.length - 1}
                abrirInicial={item.id === novoId}
                onChange={(novo) => set({ itens: cat.itens.map((x, j) => (j === i ? novo : x)) })}
                onMover={(d) => set({ itens: mover(cat.itens, i, d) })}
                onDuplicar={() => {
                  const copia = { ...item, id: idUnico(item.nome || 'item', todosIds), nome: `${item.nome} (cópia)` }
                  set({ itens: [...cat.itens.slice(0, i + 1), copia, ...cat.itens.slice(i + 1)] })
                }}
                onExcluir={() => window.confirm(`Excluir “${item.nome || 'item sem nome'}”?`) && set({ itens: cat.itens.filter((_, j) => j !== i) })}
              />
            ))}
          </div>

          <Botao variante="primario" onClick={addItem}>
            <Plus className="size-4" /> Adicionar item
          </Botao>
        </div>
      )}
    </div>
  )
}

// ---------- tela ----------

export function CardapioEditor({ slug, cardapio: c, onChange }: { slug: string; cardapio: Cardapio; onChange: (c: Cardapio) => void }) {
  const total = c.categorias.reduce((s, cat) => s + cat.itens.length, 0)

  return (
    <div className="space-y-5">
      <Cartao titulo="Opções das pizzas" descricao="Valem para todas as categorias marcadas como “pizzas”.">
        <div className="space-y-3">
          <Acordeao titulo="Tamanhos" resumo={c.tamanhos.map((t) => t.id).join(' · ') || 'nenhum'}>
            <Tamanhos cardapio={c} onChange={onChange} />
          </Acordeao>
          <Acordeao titulo="Bordas recheadas" resumo={`${c.bordas.length} opções`}>
            <ListaOpcoes lista={c.bordas} onChange={(bordas) => onChange({ ...c, bordas })} textoAdd="Borda" primeiraSem />
          </Acordeao>
          <Acordeao titulo="Adicionais" resumo={`${c.adicionais.length} opções`}>
            <ListaOpcoes lista={c.adicionais} onChange={(adicionais) => onChange({ ...c, adicionais })} textoAdd="Adicional" />
          </Acordeao>
        </div>
      </Cartao>

      <div className="flex items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-extrabold">Categorias e itens</h3>
          <p className="text-sm text-stone-500">
            {c.categorias.length} categorias · {total} itens. Abra uma categoria para editar.
          </p>
        </div>
        <Botao
          variante="primario"
          onClick={() => {
            const id = idUnico('nova-categoria', c.categorias.map((x) => x.id))
            onChange({ ...c, categorias: [...c.categorias, { id, nome: 'Nova categoria', emoji: '🍽️', itens: [] }] })
          }}
        >
          <Plus className="size-4" /> Categoria
        </Botao>
      </div>

      <div className="space-y-3">
        {c.categorias.map((cat, i) => (
          <CategoriaEditor
            key={cat.id}
            slug={slug}
            categoria={cat}
            cardapio={c}
            indice={i}
            total={c.categorias.length}
            onChange={(novo) => onChange({ ...c, categorias: c.categorias.map((x, j) => (j === i ? novo : x)) })}
            onMover={(d) => onChange({ ...c, categorias: mover(c.categorias, i, d) })}
            onExcluir={() => window.confirm(`Excluir a categoria “${cat.nome}” e seus ${cat.itens.length} itens?`) && onChange({ ...c, categorias: c.categorias.filter((_, j) => j !== i) })}
          />
        ))}
        {c.categorias.length === 0 && <p className="rounded-xl bg-white p-8 text-center text-stone-500">Nenhuma categoria ainda. Comece adicionando uma.</p>}
      </div>
    </div>
  )
}
