import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Loader2, Plus, Trash2, X } from 'lucide-react'
import type { Cardapio, Categoria, Item, ModoAtendimento, Pizzaria } from '@/types'
import { api, type EscolhaManual, type PrevisaPedidoManual } from '../api'
import { moeda } from '../format'
import { Botao, Campo, Texto, cn, entrada } from '../ui'

const MODO_ROTULO: Record<ModoAtendimento, string> = { entrega: 'Entrega', retirada: 'Retirada', mesa: 'Mesa' }

/** Tamanhos de um item, na ordem do cardápio. Item de preço fixo tem uma única opção, "unico". */
function variantesDo(cardapio: Cardapio, categoria: Categoria, item: Item): { key: string; label: string }[] {
  if (typeof item.preco === 'number') return [{ key: 'unico', label: '' }]
  const ordem = (k: string) => {
    const i = cardapio.tamanhos.findIndex((t) => t.id === k)
    return i === -1 ? 99 : i
  }
  const lista = Object.keys(item.preco).map((key) => ({
    key,
    label: (categoria.pizza && cardapio.tamanhos.find((t) => t.id === key)?.nome) || key,
  }))
  if (categoria.pizza) lista.sort((a, b) => ordem(a.key) - ordem(b.key))
  return lista
}

/** Texto curto de uma linha do pedido, para a lista */
function descrever(cardapio: Cardapio, e: EscolhaManual): string {
  const categoria = cardapio.categorias.find((c) => c.id === e.categoriaId)
  const item = categoria?.itens.find((i) => i.id === e.itemId)
  const outro = e.meioItemId ? categoria?.itens.find((i) => i.id === e.meioItemId) : undefined
  const nome = outro ? `Meia ${item?.nome} / Meia ${outro.nome}` : item?.nome ?? '?'
  const tamanho = e.varKey !== 'unico' ? variantesDo(cardapio, categoria!, item!).find((v) => v.key === e.varKey)?.label : ''
  const extras = [
    e.borda > 0 && cardapio.bordas[e.borda] ? `borda ${cardapio.bordas[e.borda].nome}` : '',
    ...e.adicionais.map((i) => cardapio.adicionais[i]?.nome ?? ''),
  ].filter(Boolean)
  return [`${e.qtd}× ${nome}`, tamanho, extras.length ? `(${extras.join(', ')})` : ''].filter(Boolean).join(' ')
}

const PEDIDO_VAZIO = { nome: '', telefone: '', endereco: '', referencia: '', mesa: '' }

/** Lançamento de pedido feito por telefone, no balcão ou na mesa. O valor é calculado pelo servidor. */
export function NovoPedido({
  slug,
  cardapio,
  pizzaria,
  onFechar,
  onCriado,
  comanda,
}: {
  slug: string
  cardapio: Cardapio
  pizzaria: Pizzaria
  onFechar: () => void
  onCriado: (numero: number) => void
  /** Quando vem de uma mesa: lança a rodada na comanda, sem cliente nem pagamento */
  comanda?: { id: string; mesa: string }
}) {
  const config = pizzaria.pedidos
  const modos = config.modos
  const pagamentos = config.pagamentos.filter((p) => p !== 'Pix' || !!config.chavePix?.trim())

  const [modo, setModo] = useState<ModoAtendimento>(comanda ? 'mesa' : (modos[0] ?? 'retirada'))
  const [cliente, setCliente] = useState(PEDIDO_VAZIO)
  const [pagamento, setPagamento] = useState(pagamentos[0] ?? '')
  const [troco, setTroco] = useState('')
  const [itens, setItens] = useState<EscolhaManual[]>([])
  const [previa, setPrevia] = useState<PrevisaPedidoManual | null>(null)
  const [erroPrevia, setErroPrevia] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  // Escolha do item em montagem
  const categoriasComItens = cardapio.categorias.filter((c) => c.itens.some((i) => !i.indisponivel))
  const [catId, setCatId] = useState(categoriasComItens[0]?.id ?? '')
  const [itemId, setItemId] = useState('')
  const [varKey, setVarKey] = useState('')
  const [qtd, setQtd] = useState(1)
  const [meio, setMeio] = useState(false)
  const [meioItemId, setMeioItemId] = useState('')
  const [borda, setBorda] = useState(0)
  const [adicionais, setAdicionais] = useState<number[]>([])
  const [obs, setObs] = useState('')

  const categoria = cardapio.categorias.find((c) => c.id === catId)
  const item = categoria?.itens.find((i) => i.id === itemId)
  const variantes = useMemo(() => (categoria && item ? variantesDo(cardapio, categoria, item) : []), [cardapio, categoria, item])
  const pizza = !!categoria?.pizza

  // Sabores que podem ser a outra metade: pizza, no mesmo tamanho, sem repetir o item
  const outrosSabores = useMemo(() => {
    if (!pizza || !varKey) return []
    return cardapio.categorias
      .filter((c) => c.pizza)
      .flatMap((c) => c.itens)
      .filter((i) => i.id !== itemId && !i.indisponivel && typeof i.preco !== 'number' && varKey in i.preco)
  }, [cardapio, pizza, varKey, itemId])

  function escolherCategoria(id: string) {
    setCatId(id)
    setItemId('')
    setVarKey('')
    setMeio(false)
    setMeioItemId('')
    setBorda(0)
    setAdicionais([])
  }

  function escolherItem(id: string) {
    const cat = cardapio.categorias.find((c) => c.id === catId)
    const it = cat?.itens.find((i) => i.id === id)
    setItemId(id)
    setMeio(false)
    setMeioItemId('')
    const primeiro = it && cat ? variantesDo(cardapio, cat, it)[0]?.key ?? '' : ''
    // Pizza média costuma ser o tamanho padrão; se não houver, usa o primeiro
    const padrao = cat && it ? variantesDo(cardapio, cat, it).find((v) => v.key === 'M')?.key ?? primeiro : primeiro
    setVarKey(padrao)
  }

  function adicionarItem() {
    setErro('')
    if (!categoria || !item) return setErro('Escolha o item.')
    if (!varKey) return setErro('Escolha o tamanho.')
    if (meio && !meioItemId) return setErro('Escolha o outro sabor do meio a meio.')
    setItens((lista) => [
      ...lista,
      {
        categoriaId: categoria.id,
        itemId: item.id,
        varKey,
        qtd,
        meioItemId: meio && meioItemId ? meioItemId : null,
        borda: pizza ? borda : 0,
        adicionais: pizza ? [...adicionais].sort((a, b) => a - b) : [],
        obs: obs.trim() || null,
      },
    ])
    setQtd(1)
    setMeio(false)
    setMeioItemId('')
    setBorda(0)
    setAdicionais([])
    setObs('')
  }

  // Prévia do valor: recalcula sempre que a lista ou o tipo de atendimento mudar
  useEffect(() => {
    if (itens.length === 0) {
      setPrevia(null)
      setErroPrevia('')
      return
    }
    let ativo = true
    const t = window.setTimeout(() => {
      api
        .previaPedidoManual(slug, modo, itens)
        .then((p) => ativo && (setPrevia(p), setErroPrevia('')))
        .catch((e) => ativo && (setPrevia(null), setErroPrevia(e instanceof Error ? e.message : 'Não foi possível calcular o valor')))
    }, 300)
    return () => {
      ativo = false
      window.clearTimeout(t)
    }
  }, [slug, modo, itens])

  async function lancar(ev: FormEvent) {
    ev.preventDefault()
    setErro('')
    if (itens.length === 0) return setErro('Adicione pelo menos um item.')
    setSalvando(true)
    try {
      const r = comanda ? await api.lancarRodada(comanda.id, itens) : await api.criarPedidoManual({ slug, modo, cliente, escolhas: itens, pagamento, troco })
      onCriado(r.numero)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível lançar o pedido')
    } finally {
      setSalvando(false)
    }
  }

  const campo = (chave: keyof typeof cliente) => ({
    valor: cliente[chave],
    onChange: (v: string) => setCliente((c) => ({ ...c, [chave]: v })),
  })

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4" onClick={onFechar}>
      <form onSubmit={lancar} onClick={(e) => e.stopPropagation()} className="my-6 w-full max-w-2xl space-y-5 rounded-2xl bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-xl font-extrabold">{comanda ? `Lançar itens · Mesa ${comanda.mesa}` : 'Novo pedido'}</h2>
            <p className="text-sm text-stone-500">
              {comanda ? 'Os itens vão para a cozinha na hora.' : 'Pedido por telefone, balcão ou mesa. Não avisa no Telegram nem no celular.'}
            </p>
          </div>
          <button type="button" onClick={onFechar} aria-label="Fechar" className="rounded-lg p-1 hover:bg-stone-100">
            <X className="size-5" />
          </button>
        </div>

        <div className={cn('grid gap-2 sm:grid-cols-3', comanda && 'hidden')}>
          {modos.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModo(m)}
              className={cn('rounded-xl border-2 px-3 py-2.5 text-left text-sm font-bold', modo === m ? 'border-acc bg-acc-soft' : 'border-stone-200 hover:border-stone-300')}
            >
              {MODO_ROTULO[m]}
            </button>
          ))}
        </div>

        <div className={cn('grid gap-4 sm:grid-cols-2', comanda && 'hidden')}>
          <Campo rotulo="Nome do cliente">
            <Texto {...campo('nome')} placeholder="Ex.: Maria" maxLength={60} />
          </Campo>
          <Campo rotulo="Telefone" dica="Opcional.">
            <Texto {...campo('telefone')} placeholder="(11) 99999-9999" type="tel" />
          </Campo>
          {modo === 'entrega' && (
            <>
              <Campo rotulo="Endereço de entrega">
                <Texto {...campo('endereco')} placeholder="Rua, número, bairro" />
              </Campo>
              <Campo rotulo="Referência" dica="Opcional.">
                <Texto {...campo('referencia')} placeholder="Ex.: portão azul" />
              </Campo>
            </>
          )}
          {modo === 'mesa' && (
            <Campo rotulo="Mesa">
              <Texto {...campo('mesa')} placeholder="Ex.: 7" maxLength={20} />
            </Campo>
          )}
        </div>

        <section className="space-y-3 rounded-xl border border-stone-200 p-4">
          <h3 className="font-extrabold">Itens</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Categoria">
              <select value={catId} onChange={(e) => escolherCategoria(e.target.value)} className={entrada}>
                {categoriasComItens.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo rotulo="Item">
              <select value={itemId} onChange={(e) => escolherItem(e.target.value)} className={entrada}>
                <option value="">Escolher…</option>
                {categoria?.itens
                  .filter((i) => !i.indisponivel)
                  .map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.nome}
                    </option>
                  ))}
              </select>
            </Campo>
            {item && variantes.length > 1 && (
              <Campo rotulo="Tamanho">
                <select value={varKey} onChange={(e) => setVarKey(e.target.value)} className={entrada}>
                  {variantes.map((v) => (
                    <option key={v.key} value={v.key}>
                      {v.label} · {moeda(typeof item.preco === 'number' ? item.preco : item.preco[v.key])}
                    </option>
                  ))}
                </select>
              </Campo>
            )}
            <Campo rotulo="Quantidade">
              <input type="number" min={1} max={50} value={qtd} onChange={(e) => setQtd(Math.max(1, Math.min(50, Number(e.target.value) || 1)))} className={entrada} />
            </Campo>
          </div>

          {pizza && item && typeof item.preco !== 'number' && (
            <div className="space-y-3 rounded-lg bg-stone-50 p-3">
              <label className="flex items-center gap-2 text-sm font-bold">
                <input type="checkbox" checked={meio} onChange={(e) => setMeio(e.target.checked)} />
                Meio a meio (2 sabores)
              </label>
              {meio && (
                <select value={meioItemId} onChange={(e) => setMeioItemId(e.target.value)} className={entrada}>
                  <option value="">Outro sabor…</option>
                  {outrosSabores.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.nome}
                    </option>
                  ))}
                </select>
              )}
              {cardapio.bordas.length > 0 && (
                <Campo rotulo="Borda">
                  <select value={borda} onChange={(e) => setBorda(Number(e.target.value))} className={entrada}>
                    {cardapio.bordas.map((b, i) => (
                      <option key={b.nome} value={i}>
                        {b.nome}
                        {b.preco > 0 ? ` (+ ${moeda(b.preco)})` : ''}
                      </option>
                    ))}
                  </select>
                </Campo>
              )}
              {cardapio.adicionais.length > 0 && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {cardapio.adicionais.map((a, i) => (
                    <label key={a.nome} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={adicionais.includes(i)}
                        onChange={(e) => setAdicionais((lista) => (e.target.checked ? [...lista, i] : lista.filter((x) => x !== i)))}
                      />
                      {a.nome} (+ {moeda(a.preco)})
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          <Campo rotulo="Observação" dica="Opcional, ex.: sem cebola.">
            <Texto valor={obs} onChange={setObs} placeholder="Ex.: bem assada" maxLength={300} />
          </Campo>

          <Botao type="button" variante="padrao" onClick={adicionarItem}>
            <Plus className="size-4" /> Adicionar ao pedido
          </Botao>
          {erro && <p className="text-sm font-semibold text-red-600">{erro}</p>}

          {itens.length > 0 && (
            <ul className="divide-y divide-stone-100 rounded-lg border border-stone-200">
              {itens.map((e, idx) => (
                <li key={idx} className="flex items-start justify-between gap-3 px-3 py-2 text-sm">
                  <span className="min-w-0">
                    {descrever(cardapio, e)}
                    {e.obs && <span className="italic text-stone-500"> · Obs.: {e.obs}</span>}
                  </span>
                  <button type="button" aria-label="Remover item" onClick={() => setItens((lista) => lista.filter((_, i) => i !== idx))} className="shrink-0 text-stone-400 hover:text-red-600">
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className={cn('grid gap-4 sm:grid-cols-2', comanda && 'hidden')}>
          <Campo rotulo="Pagamento">
            <select value={pagamento} onChange={(e) => setPagamento(e.target.value)} className={entrada}>
              {pagamentos.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </Campo>
          {pagamento === 'Dinheiro' && (
            <Campo rotulo="Troco para" dica="Opcional.">
              <Texto valor={troco} onChange={setTroco} placeholder="Ex.: 50" maxLength={40} />
            </Campo>
          )}
        </div>

        <div className="sticky bottom-0 -mx-5 -mb-5 space-y-3 rounded-b-2xl border-t border-stone-200 bg-white/95 p-5 backdrop-blur">
        <div className="space-y-1 rounded-xl bg-stone-100 p-4 text-sm">
          {erroPrevia &&<p className="font-semibold text-red-600">{erroPrevia}</p>}
          {previa ? (
            <>
              <p className="flex justify-between">
                <span>Subtotal</span>
                <span className="tabular-nums">{moeda(previa.subtotal)}</span>
              </p>
              {modo === 'entrega' && (
                <p className="flex justify-between">
                  <span>Taxa de entrega</span>
                  <span className="tabular-nums">{previa.taxa > 0 ? moeda(previa.taxa) : 'grátis'}</span>
                </p>
              )}
              <p className="flex justify-between text-base font-extrabold">
                <span>Total</span>
                <span className="tabular-nums">{moeda(previa.total)}</span>
              </p>
            </>
          ) : (
            <p className="text-stone-500">Adicione itens para ver o valor.</p>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <Botao type="button" variante="fantasma" onClick={onFechar}>
            Cancelar
          </Botao>
          <Botao type="submit" disabled={salvando || itens.length === 0}>
            {salvando && <Loader2 className="size-4 animate-spin" />}
            {comanda ? 'Lançar itens' : 'Lançar pedido'}
          </Botao>
        </div>
        </div>
      </form>
    </div>
  )
}
