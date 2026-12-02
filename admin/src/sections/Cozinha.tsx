import { useEffect, useState } from 'react'
import { Printer } from 'lucide-react'
import { api, type Pedido } from '../api'
import { Botao, cn } from '../ui'
import { FILA_COZINHA, PRAZO_MINUTOS } from '../status'
import { horaCurta } from '../format'
import { imprimirCozinha, nomePessoa } from '../impressao'

const ATUALIZA_MS = 15000

const MODO: Record<Pedido['modo'], string> = { entrega: 'Entrega', retirada: 'Retirada', mesa: 'Mesa' }

const minutosDesde = (iso: string, agora: number) => Math.max(0, Math.floor((agora - Date.parse(iso)) / 60000))

/** Tela da cozinha: só o que precisa ser feito (recebido e em preparo), do mais antigo para o mais novo. */
export function Cozinha({ slug }: { slug: string }) {
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [carregando, setCarregando] = useState(true)
  const [agora, setAgora] = useState(() => Date.now())
  const [trocando, setTrocando] = useState<string | null>(null)
  const [erro, setErro] = useState('')

  // Busca a fila e atualiza sozinha; o relógio mantém o "há X min" certo entre as buscas
  useEffect(() => {
    let ativo = true
    const buscar = () =>
      api
        .pedidos(slug)
        .then((lista) => {
          if (!ativo) return
          setPedidos(lista)
          setCarregando(false)
        })
        .catch((e) => ativo && setErro(e instanceof Error ? e.message : 'Não foi possível atualizar a fila'))
    buscar()
    const busca = window.setInterval(buscar, ATUALIZA_MS)
    const relogio = window.setInterval(() => setAgora(Date.now()), 30000)
    return () => {
      ativo = false
      window.clearInterval(busca)
      window.clearInterval(relogio)
    }
  }, [slug])

  // Mantém a tela ligada enquanto a cozinha estiver usando (quando o navegador permitir)
  useEffect(() => {
    let trava: WakeLockSentinel | null = null
    navigator.wakeLock
      ?.request('screen')
      .then((t) => (trava = t))
      .catch(() => {})
    return () => {
      trava?.release().catch(() => {})
    }
  }, [])

  const fila = pedidos
    // Agendado entra na fila da cozinha 30 minutos antes do horário
    .filter((p) => FILA_COZINHA.includes(p.status) && (!p.agendado_para || Date.parse(p.agendado_para) - 30 * 60000 <= Date.now()))
    .sort((a, b) => Date.parse(a.criado_em) - Date.parse(b.criado_em))

  async function avancar(p: Pedido, status: 'preparo' | 'pronto') {
    setTrocando(p.id)
    setErro('')
    try {
      await api.mudarStatus(p.id, status)
      setPedidos((lista) => lista.map((x) => (x.id === p.id ? { ...x, status } : x)))
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível mudar o status')
    } finally {
      setTrocando(null)
    }
  }

  if (carregando) return <p className="text-lg text-stone-500">Carregando a fila…</p>

  return (
    <div className="space-y-4">
      {erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{erro}</p>}

      {fila.length === 0 ? (
        <p className="py-16 text-center text-2xl font-bold text-stone-400">Nenhum pedido na fila</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {fila.map((p) => {
            const minutos = minutosDesde(p.criado_em, agora)
            const atrasado = minutos > PRAZO_MINUTOS[p.modo]
            const proximo = p.status === 'recebido' ? { status: 'preparo' as const, rotulo: 'Iniciar preparo' } : { status: 'pronto' as const, rotulo: 'Pronto' }
            return (
              <article
                key={p.id}
                className={cn('flex flex-col gap-3 rounded-2xl border-2 bg-white p-4 shadow-sm', atrasado ? 'border-red-400' : 'border-stone-200')}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-3xl font-extrabold leading-none">#{p.numero}</p>
                  <div className="text-right">
                    <p className={cn('text-lg font-extrabold tabular-nums', atrasado ? 'text-red-600' : 'text-stone-700')}>há {minutos} min</p>
                    <p className="text-sm text-stone-500">
                      {horaCurta(p.criado_em)} · {MODO[p.modo]}
                      {p.modo === 'mesa' && p.cliente.mesa ? ` ${p.cliente.mesa}` : ''}
                    </p>
                  </div>
                </div>

                {nomePessoa(p) && <p className="-mt-1 break-words text-lg font-extrabold">{nomePessoa(p)}</p>}

                <ul className="space-y-2">
                  {p.itens.map((i, idx) => (
                    <li key={idx}>
                      <p className="text-xl font-bold leading-snug">
                        {i.qtd}× {i.nome}
                        {i.variante ? <span className="font-semibold text-stone-600"> ({i.variante})</span> : null}
                      </p>
                      {i.detalhes.length > 0 && <p className="text-base leading-snug text-stone-600">{i.detalhes.join(' · ')}</p>}
                    </li>
                  ))}
                </ul>

                {p.itens.some((i) => i.obs) && (
                  <div className="space-y-1 rounded-lg bg-amber-100 px-3 py-2 text-base font-bold text-amber-900">
                    {p.itens
                      .filter((i) => i.obs)
                      .map((i, idx) => (
                        <p key={idx}>
                          {i.nome}: {i.obs}
                        </p>
                      ))}
                  </div>
                )}

                <div className="mt-auto flex gap-2">
                  <Botao onClick={() => imprimirCozinha(p)} aria-label={`Imprimir pedido ${p.numero}`} className="min-h-14 px-4">
                    <Printer className="size-5" />
                  </Botao>
                  <Botao variante="primario" disabled={trocando === p.id} onClick={() => avancar(p, proximo.status)} className="min-h-14 flex-1 text-lg">
                    {proximo.rotulo}
                  </Botao>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
