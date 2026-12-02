import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, ChevronRight, Loader2, Plus, Printer } from 'lucide-react'
import type { Cardapio, Pizzaria } from '@/types'
import { api, type Comanda, type RodadaComanda } from '../api'
import { horaCurta, moeda } from '../format'
import { Botao, Campo, Cartao, Texto, entrada } from '../ui'
import { NovoPedido } from './NovoPedido'
import { AVISO_BLOQUEIO, cupomConta, imprimirCupom } from '../impressao'

const ATUALIZA_MS = 20000

/** Garçom: abre a comanda da mesa, lança os itens e fecha a conta */
export function Mesas({ slug, cardapio, pizzaria }: { slug: string; cardapio: Cardapio; pizzaria: Pizzaria }) {
  const [comandas, setComandas] = useState<Comanda[] | null>(null)
  const [mesa, setMesa] = useState('')
  const [nomeNovo, setNomeNovo] = useState('')
  const [nomeAtual, setNomeAtual] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [atual, setAtual] = useState<Comanda | null>(null)
  const [rodadas, setRodadas] = useState<RodadaComanda[]>([])
  const [lancando, setLancando] = useState(false)
  const [fechando, setFechando] = useState(false)
  const [carregandoItens, setCarregandoItens] = useState(false)
  const pagamentos = pizzaria.pedidos.pagamentos.filter((p) => p !== 'Pix' || !!pizzaria.pedidos.chavePix?.trim())
  const [pagamento, setPagamento] = useState(pagamentos[0] ?? '')
  const [troco, setTroco] = useState('')

  // Lista de comandas abertas, atualizada sozinha
  useEffect(() => {
    let ativo = true
    const buscar = () =>
      api
        .comandas(slug)
        .then((l) => ativo && setComandas(l))
        .catch((e) => ativo && setErro(e instanceof Error ? e.message : 'Não foi possível carregar as mesas'))
    buscar()
    const busca = window.setInterval(buscar, ATUALIZA_MS)
    return () => {
      ativo = false
      window.clearInterval(busca)
    }
  }, [slug])

  // O campo acompanha o nome salvo da mesa aberta
  useEffect(() => setNomeAtual(atual?.cliente_nome ?? ''), [atual?.id, atual?.cliente_nome])

  async function salvarNome(ev: FormEvent) {
    ev.preventDefault()
    if (!atual) return
    setErro('')
    setOcupado(true)
    try {
      const r = await api.nomearComanda(atual.id, nomeAtual)
      setAtual({ ...atual, cliente_nome: r.cliente_nome })
      await recarregarLista()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar o nome')
    } finally {
      setOcupado(false)
    }
  }

  const recarregarLista = () => api.comandas(slug).then(setComandas)

  async function abrirMesa(ev: FormEvent) {
    ev.preventDefault()
    setErro('')
    setOcupado(true)
    try {
      const nova = await api.abrirComanda(slug, mesa, nomeNovo)
      setMesa('')
      setNomeNovo('')
      await recarregarLista()
      await selecionar(nova)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível abrir a mesa')
    } finally {
      setOcupado(false)
    }
  }

  async function selecionar(c: Comanda) {
    setErro('')
    setFechando(false)
    setAtual(c)
    setCarregandoItens(true)
    try {
      const d = await api.detalheComanda(c.id)
      setAtual(d.comanda)
      setRodadas(d.rodadas)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível abrir a mesa')
    } finally {
      setCarregandoItens(false)
    }
  }

  async function atualizarAtual() {
    if (!atual) return
    const d = await api.detalheComanda(atual.id)
    setAtual(d.comanda)
    setRodadas(d.rodadas)
  }

  async function fechar() {
    if (!atual) return
    setErro('')
    setOcupado(true)
    try {
      await api.fecharComanda(atual.id, pagamento, pagamento === 'Dinheiro' ? troco : '')
      setAtual(null)
      setRodadas([])
      await recarregarLista()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível fechar a conta')
    } finally {
      setOcupado(false)
    }
  }

  function imprimirConta(c: Comanda, ativas: RodadaComanda[]) {
    setErro(imprimirCupom(`Conta da mesa ${c.mesa}`, cupomConta(c, ativas, pizzaria.nome)) ? '' : AVISO_BLOQUEIO)
  }

  // Mesa aberta: itens e fechamento
  if (atual) {
    const ativas = rodadas.filter((r) => r.status !== 'cancelado')
    return (
      <div className="space-y-4">
        <button type="button" onClick={() => setAtual(null)} className="inline-flex items-center gap-1.5 text-sm font-bold text-stone-600 hover:text-stone-900">
          <ArrowLeft className="size-4" /> Mesas
        </button>

        <Cartao titulo={`Mesa ${atual.mesa}`} descricao={`Aberta às ${horaCurta(atual.aberta_em)}`} acao={<span className="text-2xl font-extrabold tabular-nums">{moeda(atual.total)}</span>}>
          {erro && <p className="mb-3 text-sm font-semibold text-red-600">{erro}</p>}

          {atual.status === 'aberta' && (
            <form onSubmit={salvarNome} className="mb-3 flex gap-2">
              <div className="flex-1">
                <Texto valor={nomeAtual} onChange={setNomeAtual} placeholder="Nome de quem está na mesa" maxLength={40} />
              </div>
              <Botao type="submit" disabled={ocupado || carregandoItens || nomeAtual.trim() === (atual.cliente_nome ?? '')}>
                Salvar nome
              </Botao>
            </form>
          )}

          {carregandoItens ? (
            <p className="text-sm text-stone-500">Carregando itens…</p>
          ) : ativas.length === 0 ? (
            <p className="text-sm text-stone-500">Nenhum item lançado ainda.</p>
          ) : (
            <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200">
              {ativas.map((r) => (
                <li key={r.id} className="space-y-1 px-3 py-2.5 text-sm">
                  <p className="font-bold">
                    Rodada #{r.numero} · {horaCurta(r.criado_em)} · {moeda(r.total)}
                  </p>
                  {r.itens.map((i, idx) => (
                    <p key={idx} className="text-stone-700">
                      {i.qtd}× {i.nome}
                      {i.variante ? ` (${i.variante})` : ''}
                      {i.detalhes.length > 0 ? <span className="text-stone-500"> · {i.detalhes.join(' · ')}</span> : null}
                      {i.obs ? <span className="italic text-stone-500"> · Obs.: {i.obs}</span> : null}
                    </p>
                  ))}
                </li>
              ))}
            </ul>
          )}

          {!carregandoItens && ativas.length > 0 && (
            <Botao onClick={() => imprimirConta(atual, ativas)} className="mt-4 w-full">
              <Printer className="size-4" /> Imprimir conta
            </Botao>
          )}

          {atual.status === 'aberta' && (
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Botao variante="primario" onClick={() => setLancando(true)} className="flex-1">
                <Plus className="size-4" /> Lançar itens
              </Botao>
              {!fechando && (
                <Botao variante="padrao" onClick={() => setFechando(true)} className="flex-1">
                  Fechar conta
                </Botao>
              )}
            </div>
          )}

          {fechando && (
            <div className="mt-4 space-y-3 rounded-xl border border-stone-200 p-4">
              <Campo rotulo="Forma de pagamento">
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
                  <Texto valor={troco} onChange={setTroco} placeholder="Ex.: 100" maxLength={40} />
                </Campo>
              )}
              <div className="flex gap-2">
                <Botao variante="fantasma" onClick={() => setFechando(false)}>
                  Voltar
                </Botao>
                <Botao disabled={ocupado || !pagamento} onClick={fechar} className="flex-1">
                  {ocupado && <Loader2 className="size-4 animate-spin" />}
                  Confirmar {moeda(atual.total)}
                </Botao>
              </div>
            </div>
          )}
        </Cartao>

        {lancando && (
          <NovoPedido
            slug={slug}
            cardapio={cardapio}
            pizzaria={pizzaria}
            comanda={{ id: atual.id, mesa: atual.mesa }}
            onFechar={() => setLancando(false)}
            onCriado={() => {
              setLancando(false)
              atualizarAtual()
            }}
          />
        )}
      </div>
    )
  }

  // Lista de mesas abertas
  return (
    <div className="space-y-4">
      <Cartao titulo="Abrir mesa" descricao="Uma conta aberta por mesa. Os itens lançados vão para a cozinha na hora.">
        <form onSubmit={abrirMesa} className="flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <Texto valor={mesa} onChange={setMesa} placeholder="Número ou nome da mesa" maxLength={20} />
          </div>
          <div className="flex-1">
            <Texto valor={nomeNovo} onChange={setNomeNovo} placeholder="Nome do cliente" maxLength={40} />
          </div>
          <Botao type="submit" disabled={ocupado || !mesa.trim()} className="disabled:border-stone-300 disabled:bg-stone-200 disabled:text-stone-600">
            {ocupado && <Loader2 className="size-4 animate-spin" />}
            Abrir mesa
          </Botao>
        </form>
        {erro && <p className="mt-3 text-sm font-semibold text-red-600">{erro}</p>}
      </Cartao>

      <Cartao titulo="Mesas abertas">
        {comandas === null ? (
          <p className="text-sm text-stone-500">Carregando…</p>
        ) : comandas.length === 0 ? (
          <p className="text-sm text-stone-500">Nenhuma mesa aberta.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {comandas.map((c) => (
              <li key={c.id} className="overflow-hidden rounded-xl border border-stone-200">
                <button type="button" onClick={() => selecionar(c)} className="flex min-h-14 w-full items-center justify-between gap-3 px-3 py-3 text-left text-sm hover:bg-stone-50">
                  <span>
                    <span className="line-clamp-2 block font-extrabold">
                      Mesa {c.mesa}
                      {c.cliente_nome ? ` · ${c.cliente_nome}` : ''}
                    </span>
                    <span className="text-xs text-stone-500">
                      Aberta às {horaCurta(c.aberta_em)} · {c.rodadas} {c.rodadas === 1 ? 'rodada' : 'rodadas'}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-extrabold tabular-nums">{moeda(c.total)}</span>
                    <ChevronRight className="size-4 text-stone-400" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Cartao>
    </div>
  )
}
