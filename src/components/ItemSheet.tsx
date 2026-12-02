import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { Check } from 'lucide-react'
import { Sheet } from '@/components/Sheet'
import { Foto } from '@/components/ItemCard'
import { Stepper } from '@/components/Stepper'
import { TagBadge } from '@/components/TagBadge'
import { PopButton } from '@/components/spell/pop-button'
import { AnimatedCheckbox } from '@/components/spell/animated-checkbox'
import { useCarrinho } from '@/context/cart'
import { cardapio, pizzaria, variantesDe } from '@/lib/data'
import { brl, cn, popMarca } from '@/lib/utils'
import type { Categoria, Item } from '@/types'

interface Selecao {
  item: Item
  categoria: Categoria
}

interface Props {
  selecao: Selecao | null
  onFechar: () => void
  onAdicionado: (texto: string) => void
}

function Linha({ ativo, onClick, titulo, detalhe, preco }: { ativo: boolean; onClick: () => void; titulo: string; detalhe?: string; preco?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-3 rounded-2xl border-2 px-3.5 py-3 text-left transition-colors',
        ativo ? 'border-brand bg-brand-soft' : 'border-line bg-card hover:border-brand/40',
      )}
    >
      <span className={cn('grid size-5 shrink-0 place-items-center rounded-full border-2 transition-colors', ativo ? 'border-brand bg-brand' : 'border-muted-foreground/40')}>
        {ativo && (
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }}>
            <Check className="size-3 text-on-brand" strokeWidth={4} />
          </motion.span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold leading-tight">{titulo}</span>
        {detalhe && <span className="block text-[13px] text-muted-foreground">{detalhe}</span>}
      </span>
      {preco && <span className="font-bold tabular-nums">{preco}</span>}
    </button>
  )
}

function Grupo({ titulo, nota, children }: { titulo: string; nota?: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <h4 className="font-display text-lg font-extrabold">{titulo}</h4>
        {nota && <span className="text-xs text-muted-foreground">{nota}</span>}
      </div>
      <div className="grid gap-2">{children}</div>
    </section>
  )
}

function Conteudo({ item, categoria, onFechar, onAdicionado }: Selecao & { onFechar: () => void; onAdicionado: (t: string) => void }) {
  const { adicionar } = useCarrinho()
  const { pedidos } = pizzaria
  const variantes = useMemo(() => variantesDe(item, categoria), [item, categoria])
  const pizza = !!categoria.pizza

  const [varKey, setVarKey] = useState(variantes[Math.min(1, variantes.length - 1)].key)
  const [qtd, setQtd] = useState(1)
  const [meio, setMeio] = useState(false)
  const [outroId, setOutroId] = useState('')
  const [borda, setBorda] = useState(0)
  const [extras, setExtras] = useState<Set<number>>(new Set())
  const [obs, setObs] = useState('')

  const variante = variantes.find((v) => v.key === varKey) ?? variantes[0]

  // outros sabores disponíveis no mesmo tamanho
  const outros = useMemo(() => {
    if (!pizza) return []
    return cardapio.categorias
      .filter((c) => c.pizza)
      .flatMap((c) => c.itens.map((i) => ({ item: i, cat: c })))
      .filter(({ item: i }) => i.id !== item.id && !i.indisponivel && typeof i.preco !== 'number' && varKey in i.preco)
  }, [pizza, item.id, varKey])

  const outro = meio ? outros.find((o) => o.item.id === outroId) : undefined
  const precoOutro = outro && typeof outro.item.preco !== 'number' ? outro.item.preco[varKey] : 0

  const unitario =
    Math.max(variante.preco, precoOutro) +
    (pizza ? (cardapio.bordas[borda]?.preco ?? 0) : 0) +
    (pizza ? [...extras].reduce((s, i) => s + (cardapio.adicionais[i]?.preco ?? 0), 0) : 0)
  const total = unitario * qtd
  const faltaSabor = meio && !outro

  function confirmar() {
    if (faltaSabor) return
    const detalhes: string[] = []
    if (outro) detalhes.push(`Meio a meio: ½ ${item.nome} + ½ ${outro.item.nome}`)
    if (pizza && borda > 0) detalhes.push(`Borda: ${cardapio.bordas[borda].nome}`)
    if (pizza) [...extras].sort().forEach((i) => detalhes.push(`+ ${cardapio.adicionais[i].nome}`))
    adicionar({
      nome: outro ? `Meia ${item.nome} / Meia ${outro.item.nome}` : item.nome,
      variante: variante.label ? `${variante.label}${variante.detalhe && pizza ? ` · ${variante.detalhe}` : ''}` : undefined,
      preco: unitario,
      qtd,
      detalhes: outro ? detalhes.slice(1) : detalhes,
      obs: obs.trim() || undefined,
      escolha: {
        categoriaId: categoria.id,
        itemId: item.id,
        varKey,
        meioItemId: outro ? outro.item.id : null,
        borda: pizza ? borda : 0,
        adicionais: pizza ? [...extras].sort((a, b) => a - b) : [],
      },
    })
    onAdicionado(`${qtd}x ${item.nome}`)
    onFechar()
  }

  return (
    <>
      <div className="relative h-52 w-full overflow-hidden bg-brand-soft sm:h-60">
        {/* a pizza sobe de dentro da caixa ao abrir o item */}
        <motion.div
          initial={{ y: '70%', rotate: -10, scale: 0.9 }}
          animate={{ y: 0, rotate: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 110, damping: 13, delay: 0.12 }}
          className="size-full"
        >
          <Foto item={item} categoria={categoria} className="p-0" grande />
        </motion.div>
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-background to-transparent" />
      </div>

      <div className="px-5 pb-6">
        <h2 className="-mt-6 relative font-display text-3xl font-extrabold leading-tight">{item.nome}</h2>
        {item.descricao && <p className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">{item.descricao}</p>}
        {!!item.tags?.length && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {item.tags.map((t) => <TagBadge key={t} tag={t} />)}
          </div>
        )}

        {variantes.length > 1 && (
          <Grupo titulo={pizza ? 'Escolha o tamanho' : 'Escolha a opção'} nota="obrigatório">
            {variantes.map((v) => (
              <Linha
                key={v.key}
                ativo={v.key === varKey}
                onClick={() => {
                  setVarKey(v.key)
                  setOutroId('')
                }}
                titulo={v.label}
                detalhe={v.detalhe}
                preco={brl(v.preco)}
              />
            ))}
          </Grupo>
        )}

        {pedidos.ativo && pizza && (
          <>
            <section className="mt-6 rounded-2xl border-2 border-line bg-card p-3.5">
              <AnimatedCheckbox
                title="Quero meio a meio (2 sabores)"
                defaultChecked={meio}
                onCheckedChange={(v) => {
                  setMeio(v)
                  if (!v) setOutroId('')
                }}
              />
              <p className="mt-1 text-xs text-muted-foreground">Divide a pizza em duas metades, com um sabor em cada uma. Opcional.</p>
              {meio && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="overflow-hidden">
                  <select
                    value={outroId}
                    onChange={(e) => setOutroId(e.target.value)}
                    className="mt-3 h-11 w-full rounded-xl border border-line bg-background px-3 outline-none focus:border-brand"
                  >
                    <option value="">Escolha o outro sabor…</option>
                    {outros.map(({ item: i }) => (
                      <option key={i.id} value={i.id}>
                        {i.nome}
                      </option>
                    ))}
                  </select>
                  <p className="mt-2 text-xs text-muted-foreground">Vale o preço do sabor mais caro.</p>
                </motion.div>
              )}
            </section>

            {cardapio.bordas.length > 1 && (
              <Grupo titulo="Borda recheada" nota="opcional · recheio na beirada">
                {cardapio.bordas.map((b, i) => (
                  <Linha key={b.nome} ativo={borda === i} onClick={() => setBorda(i)} titulo={b.nome} preco={b.preco > 0 ? `+ ${brl(b.preco)}` : undefined} />
                ))}
              </Grupo>
            )}

            {cardapio.adicionais.length > 0 && (
              <Grupo titulo="Adicionais" nota="opcional">
                {cardapio.adicionais.map((a, i) => (
                  <div key={a.nome} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card px-3.5 py-3">
                    <AnimatedCheckbox
                      title={a.nome}
                      onCheckedChange={(v) =>
                        setExtras((atual) => {
                          const novo = new Set(atual)
                          if (v) novo.add(i)
                          else novo.delete(i)
                          return novo
                        })
                      }
                    />
                    <span className="text-sm font-bold tabular-nums">+ {brl(a.preco)}</span>
                  </div>
                ))}
              </Grupo>
            )}
          </>
        )}

        {pedidos.ativo && (
          <Grupo titulo="Alguma observação?" nota="opcional">
            <textarea
              value={obs}
              onChange={(e) => setObs(e.target.value)}
              rows={2}
              maxLength={200}
              placeholder="Ex: sem cebola, bem passada…"
              className="w-full resize-none rounded-2xl border border-line bg-card p-3.5 text-[15px] outline-none placeholder:text-muted-foreground focus:border-brand focus:ring-4 focus:ring-brand-soft"
            />
          </Grupo>
        )}
      </div>

      {pedidos.ativo && (
        <FooterAcao>
          <Stepper valor={qtd} onChange={(v) => setQtd(Math.max(1, v))} />
          <PopButton
            size="lg"
            onClick={confirmar}
            disabled={faltaSabor}
            className={cn('h-12 flex-1 gap-2 px-4 text-base font-bold', popMarca)}
          >
            {faltaSabor ? 'Escolha o 2º sabor' : (
              <>
                Adicionar <span className="opacity-80">·</span> {brl(total)}
              </>
            )}
          </PopButton>
        </FooterAcao>
      )}
    </>
  )
}

/** Rodapé fixo dentro do painel rolável */
function FooterAcao({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 flex items-center gap-3 border-t border-line bg-background/95 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur">
      {children}
    </div>
  )
}

export function ItemSheet({ selecao, onFechar, onAdicionado }: Props) {
  // mantém o conteúdo durante a animação de saída
  const [ultima, setUltima] = useState(selecao)
  if (selecao && selecao !== ultima) setUltima(selecao)

  return (
    <Sheet aberto={!!selecao} onFechar={onFechar} titulo={ultima?.item.nome ?? ''}>
      {ultima && <Conteudo key={ultima.item.id} {...ultima} onFechar={onFechar} onAdicionado={onAdicionado} />}
    </Sheet>
  )
}
