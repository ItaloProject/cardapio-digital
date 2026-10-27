import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, BellOff, Bike, Loader2, Phone, Smartphone, Store, UtensilsCrossed, X } from 'lucide-react'
import { api, type Pedido, type StatusPedido } from '../api'
import { Botao, Cartao, cn } from '../ui'
import { lerOfx, type Credito } from '../ofx'
import { ResumoDia } from './ResumoDia'

const INTERVALO_MS = 20000

const MODO: Record<Pedido['modo'], { rotulo: string; icone: typeof Bike }> = {
  entrega: { rotulo: 'Entrega', icone: Bike },
  retirada: { rotulo: 'Retirada', icone: Store },
  mesa: { rotulo: 'Mesa', icone: UtensilsCrossed },
}

const STATUS: Record<StatusPedido, { rotulo: string; classe: string }> = {
  recebido: { rotulo: 'Recebido', classe: 'bg-amber-100 text-amber-800' },
  preparo: { rotulo: 'Em preparo', classe: 'bg-sky-100 text-sky-800' },
  entrega: { rotulo: 'Saiu para entrega', classe: 'bg-violet-100 text-violet-800' },
  concluido: { rotulo: 'Concluído', classe: 'bg-green-100 text-green-800' },
  cancelado: { rotulo: 'Cancelado', classe: 'bg-stone-200 text-stone-600' },
}

const FILTROS = [
  { id: 'novos', rotulo: 'Novos', status: ['recebido'] },
  { id: 'andamento', rotulo: 'Em andamento', status: ['preparo', 'entrega'] },
  { id: 'finalizados', rotulo: 'Finalizados', status: ['concluido', 'cancelado'] },
] as const

type Filtro = (typeof FILTROS)[number]['id']

/** Próximos passos possíveis a partir do status atual */
function proximos(p: Pedido): { status: StatusPedido; rotulo: string }[] {
  if (p.status === 'recebido') return [{ status: 'preparo', rotulo: 'Iniciar preparo' }, { status: 'cancelado', rotulo: 'Cancelar' }]
  if (p.status === 'preparo') {
    return p.modo === 'entrega'
      ? [{ status: 'entrega', rotulo: 'Saiu para entrega' }, { status: 'cancelado', rotulo: 'Cancelar' }]
      : [{ status: 'concluido', rotulo: 'Entregue' }, { status: 'cancelado', rotulo: 'Cancelar' }]
  }
  if (p.status === 'entrega') return [{ status: 'concluido', rotulo: 'Entregue' }]
  return []
}

const dinheiro = (v: string | number) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** Minutos que a pizzaria tem para atender cada pedido aberto. Passou disso, o cartão fica em destaque. */
const PRAZO_MINUTOS: Record<Pedido['modo'], number> = { entrega: 45, retirada: 20, mesa: 20 }
const ABERTOS: StatusPedido[] = ['recebido', 'preparo', 'entrega']

const minutosDesde = (iso: string, agora: number) => Math.max(0, Math.floor((agora - Date.parse(iso)) / 60000))
const formatarTempo = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`)
const soNumeros = (t: string) => t.replace(/\D/g, '')

interface Casamento {
  pedido: Pedido
  credito: Credito
}

/** Dia anterior ao pedido, para aceitar um pagamento lançado na virada do dia */
function diaAnterior(iso: string) {
  return new Date(new Date(iso).getTime() - 86400000).toISOString().slice(0, 10)
}

/** Casa cada crédito do extrato com um pedido Pix em aberto pelo valor exato (total + centavos) e pela data */
function casarExtrato(pedidos: Pedido[], creditos: Credito[]) {
  const candidatos = pedidos.filter((p) => p.pagamento === 'Pix' && p.pagamento_status !== 'pago' && p.status !== 'cancelado' && p.centavos_pix !== null)
  const usados = new Set<string>()
  const casamentos: Casamento[] = []
  for (const credito of creditos) {
    const centavos = Math.round(credito.valor * 100)
    const pedido = candidatos.find(
      (p) => !usados.has(p.id) && Math.round(Number(p.total) * 100) + (p.centavos_pix ?? 0) === centavos && credito.data >= diaAnterior(p.criado_em),
    )
    if (pedido) {
      usados.add(pedido.id)
      casamentos.push({ pedido, credito })
    }
  }
  const pagos = new Set(casamentos.map((c) => c.credito.id))
  return { casamentos, semPedido: creditos.filter((c) => !pagos.has(c.id)) }
}

function formatarData(iso: string) {
  const [ano, mes, dia] = iso.split('-')
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : '—'
}

/** Converte a chave pública VAPID (base64 com "-" e "_") para os bytes que o navegador pede */
function chaveParaBytes(base64: string): Uint8Array<ArrayBuffer> {
  const preenchida = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  const bruto = atob(preenchida)
  const bytes = new Uint8Array(new ArrayBuffer(bruto.length))
  for (let i = 0; i < bruto.length; i++) bytes[i] = bruto.charCodeAt(i)
  return bytes
}

type EstadoNotificacoes = 'verificando' | 'indisponivel' | 'instalar' | 'desligadas' | 'ligadas' | 'negadas'

/** Dois bipes curtos para avisar pedido novo */
function tocarAviso(contexto: AudioContext) {
  const agora = contexto.currentTime
  for (const inicio of [0, 0.22]) {
    const oscilador = contexto.createOscillator()
    const ganho = contexto.createGain()
    oscilador.frequency.value = 880
    ganho.gain.setValueAtTime(0.0001, agora + inicio)
    ganho.gain.exponentialRampToValueAtTime(0.3, agora + inicio + 0.02)
    ganho.gain.exponentialRampToValueAtTime(0.0001, agora + inicio + 0.18)
    oscilador.connect(ganho).connect(contexto.destination)
    oscilador.start(agora + inicio)
    oscilador.stop(agora + inicio + 0.2)
  }
}

export function Pedidos({ slug, onVerTelegram }: { slug: string; onVerTelegram?: () => void }) {
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  // Relógio para atualizar o "há X min" dos cartões sem precisar recarregar a lista
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setAgora(Date.now()), 30000)
    return () => window.clearInterval(timer)
  }, [])
  const [filtro, setFiltro] = useState<Filtro>('novos')
  const [carregando, setCarregando] = useState(true)
  const [trocando, setTrocando] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const [conferencia, setConferencia] = useState<{ arquivo: string; casamentos: Casamento[]; semPedido: Credito[] } | null>(null)
  const arquivoRef = useRef<HTMLInputElement>(null)
  const [notificacoes, setNotificacoes] = useState<EstadoNotificacoes>('verificando')

  // Descobre se o aparelho pode receber notificações e se o dono já ativou
  useEffect(() => {
    let ativo = true
    async function verificar() {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
      const instalado = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        if (ativo) setNotificacoes('indisponivel')
        return
      }
      if (ios && !instalado) {
        if (ativo) setNotificacoes('instalar')
        return
      }
      if (Notification.permission === 'denied') {
        if (ativo) setNotificacoes('negadas')
        return
      }
      const reg = await navigator.serviceWorker.ready
      const inscrito = await reg.pushManager.getSubscription()
      if (ativo) setNotificacoes(inscrito ? 'ligadas' : 'desligadas')
    }
    verificar().catch(() => {
      if (ativo) setNotificacoes('indisponivel')
    })
    return () => {
      ativo = false
    }
  }, [])

  async function ativarNotificacoes() {
    setErro('')
    try {
      if ((await Notification.requestPermission()) !== 'granted') {
        setNotificacoes('negadas')
        return
      }
      const reg = await navigator.serviceWorker.ready
      const { publicKey } = await api.chavePush()
      const inscricao = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveParaBytes(publicKey) })
      await api.inscreverPush(slug, inscricao.toJSON())
      setNotificacoes('ligadas')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível ativar as notificações')
    }
  }

  async function desativarNotificacoes() {
    setErro('')
    try {
      const reg = await navigator.serviceWorker.ready
      const inscricao = await reg.pushManager.getSubscription()
      if (inscricao) {
        await api.cancelarPush(inscricao.endpoint)
        await inscricao.unsubscribe()
      }
      setNotificacoes('desligadas')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível desativar as notificações')
    }
  }

  const [somLigado, setSomLigado] = useState(false)
  const [menuAlertas, setMenuAlertas] = useState(false)
  const [mostrarAntigos, setMostrarAntigos] = useState(false)
  // Números dos pedidos que acabaram de chegar; o aviso some sozinho depois de alguns segundos
  const [chegada, setChegada] = useState<number[] | null>(null)
  useEffect(() => {
    if (!chegada) return
    const timer = window.setTimeout(() => setChegada(null), 8000)
    return () => window.clearTimeout(timer)
  }, [chegada])
  const somRef = useRef(false)
  const audioRef = useRef<AudioContext | null>(null)
  const conhecidos = useRef<Set<string> | null>(null)
  const tituloOriginal = useRef(document.title)

  // Título da aba mostra quantos pedidos novos estão esperando
  useEffect(() => {
    const novosAgora = pedidos.filter((p) => p.status === 'recebido').length
    document.title = novosAgora > 0 ? `(${novosAgora}) Pedidos novos` : tituloOriginal.current
  }, [pedidos])

  useEffect(() => {
    const titulo = tituloOriginal.current
    return () => {
      document.title = titulo
    }
  }, [])

  async function alternarSom() {
    if (somRef.current) {
      somRef.current = false
      setSomLigado(false)
      return
    }
    if (!audioRef.current) audioRef.current = new AudioContext()
    if (audioRef.current.state === 'suspended') await audioRef.current.resume()
    tocarAviso(audioRef.current)
    somRef.current = true
    setSomLigado(true)
  }


  const carregar = useCallback(async () => {
    try {
      const lista = await api.pedidos(slug)
      // Avisa só quando aparece um pedido que não estava na lista anterior
      const anteriores = conhecidos.current
      if (anteriores && somRef.current && audioRef.current && lista.some((p) => p.status === 'recebido' && !anteriores.has(p.id))) {
        tocarAviso(audioRef.current)
      }
      // Aviso visual na tela para o pedido novo, mesmo com o som desligado
      const chegaram = anteriores ? lista.filter((p) => p.status === 'recebido' && !anteriores.has(p.id)) : []
      if (chegaram.length > 0) setChegada(chegaram.map((p) => p.numero))
      conhecidos.current = new Set(lista.map((p) => p.id))
      setPedidos(lista)
      setErro('')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao carregar pedidos')
    } finally {
      setCarregando(false)
    }
  }, [slug])

  useEffect(() => {
    setCarregando(true)
    conhecidos.current = null
    carregar()
    const timer = window.setInterval(carregar, INTERVALO_MS)
    return () => window.clearInterval(timer)
  }, [carregar])

  async function mudar(p: Pedido, status: StatusPedido) {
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

  async function marcarPix(p: Pedido, pago: boolean) {
    setTrocando(p.id)
    setErro('')
    try {
      await api.marcarPix(p.id, pago ? 'pago' : 'pendente')
      setPedidos((lista) =>
        lista.map((x) => (x.id === p.id ? { ...x, pagamento_status: pago ? 'pago' : 'pendente', pago_em: pago ? new Date().toISOString() : null } : x)),
      )
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível atualizar o pagamento')
    } finally {
      setTrocando(null)
    }
  }

  async function importarExtrato(arquivo: File) {
    setErro('')
    try {
      const creditos = lerOfx(await arquivo.text())
      if (creditos.length === 0) {
        setErro('Nenhum crédito encontrado neste arquivo. Confira se é um extrato OFX.')
        return
      }
      setConferencia({ arquivo: arquivo.name, ...casarExtrato(pedidos, creditos) })
    } catch {
      setErro('Não foi possível ler este arquivo.')
    } finally {
      if (arquivoRef.current) arquivoRef.current.value = ''
    }
  }

  async function confirmarCasamento(c: Casamento): Promise<boolean> {
    try {
      await api.marcarPix(c.pedido.id, 'pago')
      setPedidos((lista) => lista.map((x) => (x.id === c.pedido.id ? { ...x, pagamento_status: 'pago', pago_em: new Date().toISOString() } : x)))
      setConferencia((atual) => atual && { ...atual, casamentos: atual.casamentos.filter((x) => x.pedido.id !== c.pedido.id) })
      return true
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível confirmar o pagamento')
      return false
    }
  }

  async function confirmarUm(c: Casamento) {
    setTrocando(c.pedido.id)
    await confirmarCasamento(c)
    setTrocando(null)
  }

  async function confirmarTodos() {
    if (!conferencia) return
    setTrocando('todos')
    for (const c of conferencia.casamentos) {
      if (!(await confirmarCasamento(c))) break
    }
    setTrocando(null)
  }

  // "Novos" mostra só os pedidos das últimas 12 horas; os antigos continuam em "Todos"
  const recente = (p: Pedido) => agora - Date.parse(p.criado_em) < 12 * 60 * 60 * 1000
  const novoRecente = (p: Pedido) => p.status === 'recebido' && recente(p)
  const grupo = FILTROS.find((f) => f.id === filtro)?.status
  const visiveis = filtro === 'novos' ? pedidos.filter(novoRecente) : grupo ? pedidos.filter((p) => (grupo as readonly string[]).includes(p.status)) : pedidos
  const novos = pedidos.filter(novoRecente).length
  const antigos = pedidos.filter((p) => p.status === 'recebido' && !recente(p)).length

  /** Quantidade de pedidos em cada filtro, para o lojista ver de uma vez onde estão as pendências */
  function contarFiltro(id: Filtro) {
    if (id === 'novos') return pedidos.filter((p) => p.status === 'recebido' && agora - Date.parse(p.criado_em) < 12 * 60 * 60 * 1000).length
    const grupo = FILTROS.find((f) => f.id === id)?.status
    return grupo ? pedidos.filter((p) => (grupo as readonly string[]).includes(p.status)).length : pedidos.length
  }

  return (
    <div className="space-y-4">
      <ResumoDia pedidos={pedidos} agora={new Date(agora)} onConferirExtrato={() => arquivoRef.current?.click()} />
      {chegada && (
        <div className="fixed inset-x-4 top-20 z-50 flex items-center justify-between gap-3 rounded-2xl bg-acc px-4 py-3 text-white shadow-xl sm:inset-x-auto sm:right-8 sm:w-96">
          <div className="min-w-0">
            <p className="font-extrabold">{chegada.length > 1 ? `${chegada.length} pedidos novos` : `Pedido novo #${chegada[0]}`}</p>
            <p className="text-sm text-white/80">Chegou agora na fila de novos.</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => {
                setFiltro('novos')
                setChegada(null)
              }}
              className="h-9 rounded-xl bg-white px-3 text-sm font-bold text-acc"
            >
              Ver
            </button>
            <button onClick={() => setChegada(null)} aria-label="Fechar aviso" className="grid size-9 place-items-center rounded-xl hover:bg-white/15">
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}
      <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:overflow-visible sm:px-0">
        <div className="inline-flex shrink-0 items-center gap-1 rounded-full bg-stone-200/70 p-1">
        {FILTROS.map((f) => (
          <button
            key={f.id}
            onClick={() => setFiltro(f.id)}
            className={cn(
              'h-8 rounded-full px-3.5 text-sm font-bold transition',
              filtro === f.id ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900',
            )}
          >
            {f.rotulo}
            <span
              className={cn(
                'ml-1.5 min-w-5 rounded-full px-1.5 text-xs tabular-nums',
                filtro === f.id ? 'bg-acc text-white' : f.id === 'novos' && novos > 0 ? 'bg-amber-100 text-amber-800' : 'bg-white text-stone-600',
              )}
            >
              {contarFiltro(f.id)}
            </span>
          </button>
        ))}
        </div>
        <div className="fixed inset-x-0 bottom-[4.5rem] z-30 flex items-center justify-end gap-2 border-t border-stone-200 bg-white/95 px-4 py-2.5 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none">
          <input
            ref={arquivoRef}
            type="file"
            accept=".ofx,.qfx"
            className="hidden"
            onChange={(e) => {
              const arquivo = e.target.files?.[0]
              if (arquivo) importarExtrato(arquivo)
            }}
          />
          <div className="relative">
            <Botao onClick={() => setMenuAlertas((v) => !v)} variante={notificacoes === 'ligadas' || somLigado ? 'primario' : 'padrao'} aria-expanded={menuAlertas}>
              <Bell className="size-4" /> Alertas
            </Botao>
            {menuAlertas && (
              <div className="absolute bottom-full right-0 z-40 mb-2 w-72 space-y-4 rounded-2xl border border-stone-200 bg-white p-4 text-stone-800 shadow-xl sm:bottom-auto sm:top-full sm:mb-0 sm:mt-2">
                <div>
                  <p className="font-bold">Notificação no celular</p>
                  <p className="text-xs text-stone-500">Chega mesmo com o painel fechado.</p>
                  <div className="mt-2">
                    {notificacoes === 'desligadas' && (
                      <Botao onClick={ativarNotificacoes} variante="primario" className="w-full">
                        <Smartphone className="size-4" /> Ativar
                      </Botao>
                    )}
                    {notificacoes === 'ligadas' && (
                      <Botao onClick={desativarNotificacoes} className="w-full">
                        <Smartphone className="size-4" /> Desativar
                      </Botao>
                    )}
                    {notificacoes === 'negadas' && <p className="text-sm text-red-600">Bloqueada no navegador. Libere nas configurações do site.</p>}
                    {notificacoes === 'instalar' && <p className="text-sm text-stone-600">No iPhone, adicione o painel à tela inicial antes de ativar.</p>}
                    {notificacoes === 'indisponivel' && <p className="text-sm text-stone-600">Este navegador não recebe notificações.</p>}
                  </div>
                </div>
                <div>
                  <p className="font-bold">Aviso sonoro</p>
                  <p className="text-xs text-stone-500">Toca enquanto este painel estiver aberto.</p>
                  <Botao onClick={alternarSom} variante={somLigado ? 'primario' : 'padrao'} aria-pressed={somLigado} className="mt-2 w-full">
                    {somLigado ? <Bell className="size-4" /> : <BellOff className="size-4" />}
                    {somLigado ? 'Desligar som' : 'Ligar som'}
                  </Botao>
                </div>
                {onVerTelegram && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuAlertas(false)
                      onVerTelegram()
                    }}
                    className="w-full text-left text-sm font-bold text-acc hover:underline"
                  >
                    Ver como chega no Telegram
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {erro && <p className="text-sm font-semibold text-red-600">{erro}</p>}

      {notificacoes === 'instalar' && (
        <p className="rounded-xl bg-stone-100 px-4 py-3 text-sm text-stone-700">
          Para receber notificações no iPhone, toque em Compartilhar e depois em <strong>Adicionar à Tela de Início</strong>. Depois abra o painel por esse ícone e ative as notificações.
        </p>
      )}
      {conferencia && (
        <Cartao
          titulo="Conferência do extrato"
          descricao={`Arquivo ${conferencia.arquivo}. Confirme só os pagamentos que aparecem no seu banco.`}
          acao={
            <Botao variante="fantasma" onClick={() => setConferencia(null)} aria-label="Fechar conferência">
              <X className="size-4" />
            </Botao>
          }
        >
          {conferencia.casamentos.length === 0 ? (
            <p className="text-sm text-stone-500">Nenhum crédito corresponde a um pedido Pix em aberto.</p>
          ) : (
            <>
              <ul className="divide-y divide-stone-100">
                {conferencia.casamentos.map((c) => (
                  <li key={c.pedido.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="font-bold">
                        Pedido #{c.pedido.numero} · {dinheiro(c.credito.valor)}
                      </p>
                      <p className="truncate text-xs text-stone-500">
                        {formatarData(c.credito.data)} · {c.credito.descricao || 'Crédito sem descrição'}
                      </p>
                    </div>
                    <Botao variante="primario" disabled={trocando !== null} onClick={() => confirmarUm(c)}>
                      Confirmar
                    </Botao>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex justify-end">
                <Botao variante="primario" disabled={trocando !== null} onClick={confirmarTodos}>
                  Confirmar todos ({conferencia.casamentos.length})
                </Botao>
              </div>
            </>
          )}
          {conferencia.semPedido.length > 0 && (
            <details className="mt-4 text-sm">
              <summary className="cursor-pointer font-semibold text-stone-600">
                {conferencia.semPedido.length} crédito(s) sem pedido correspondente
              </summary>
              <ul className="mt-2 space-y-1 text-stone-600">
                {conferencia.semPedido.map((c) => (
                  <li key={c.id}>
                    {formatarData(c.data)} · {dinheiro(c.valor)} · {c.descricao || 'sem descrição'}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </Cartao>
      )}

      {carregando ? (
        <p className="flex items-center gap-2 text-stone-500">
          <Loader2 className="size-4 animate-spin" /> Carregando pedidos…
        </p>
      ) : visiveis.length === 0 ? (
        <Cartao>
          <p className="py-6 text-center text-stone-500">Nenhum pedido aqui ainda. Os pedidos feitos pelo cardápio aparecem sozinhos.</p>
        </Cartao>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visiveis.map((p) => (
            <PedidoCard key={p.id} pedido={p} agora={agora} ocupado={trocando === p.id} onMudar={(s) => mudar(p, s)} onPix={(pago) => marcarPix(p, pago)} />
          ))}
        </div>
      )}
      {filtro === 'novos' && antigos > 0 && (
        <div className="space-y-3">
          <button type="button" onClick={() => setMostrarAntigos((v) => !v)} className="text-sm font-bold text-stone-600 hover:text-stone-900">
            {mostrarAntigos ? 'Ocultar' : 'Mostrar'} {antigos} pedido(s) de mais de 12 horas sem andamento
          </button>
          {mostrarAntigos && (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {pedidos
                .filter((p) => p.status === 'recebido' && !recente(p))
                .map((p) => (
                  <PedidoCard key={p.id} pedido={p} agora={agora} ocupado={trocando === p.id} onMudar={(s) => mudar(p, s)} onPix={(pago) => marcarPix(p, pago)} />
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

const PIX: Record<Pedido['pagamento_status'], { rotulo: string; classe: string }> = {
  pendente: { rotulo: 'Aguardando Pix', classe: 'bg-stone-200 text-stone-700' },
  informado: { rotulo: 'Cliente disse que pagou', classe: 'bg-amber-100 text-amber-800' },
  pago: { rotulo: 'Pix recebido', classe: 'bg-green-100 text-green-800' },
}

const horaCurta = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** Cartão compacto: o essencial à vista (próxima ação e Pix). Detalhes abrem ao tocar. */
function PedidoCard({ pedido: p, agora, ocupado, onMudar, onPix }: { pedido: Pedido; agora: number; ocupado: boolean; onMudar: (s: StatusPedido) => void; onPix: (pago: boolean) => void }) {
  const [detalhes, setDetalhes] = useState(false)
  const modo = MODO[p.modo]
  const Icone = modo.icone
  const status = STATUS[p.status]
  const aberto = ABERTOS.includes(p.status)
  const minutos = minutosDesde(p.criado_em, agora)
  const atrasado = aberto && minutos > PRAZO_MINUTOS[p.modo]
  const fone = soNumeros(p.cliente.telefone)
  const taxa = Number(p.taxa)
  const acoes = proximos(p)
  const proximo = acoes.find((a) => a.status !== 'cancelado')
  const cancelar = acoes.find((a) => a.status === 'cancelado')
  const pixPendente = p.pagamento === 'Pix' && p.pagamento_status !== 'pago' && p.status !== 'cancelado'
  const valorPix = Number(p.total) + (p.centavos_pix ?? 0) / 100

  return (
    <Cartao className={cn('flex flex-col gap-3', atrasado && 'border-red-400 ring-2 ring-red-200')}>
      <button type="button" onClick={() => setDetalhes((v) => !v)} aria-expanded={detalhes} className="flex items-start justify-between gap-3 text-left">
        <div className="min-w-0">
          <p className="text-lg font-extrabold">
            #{p.numero} <span className="text-sm font-semibold text-stone-500">{horaCurta(p.criado_em)}</span>
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-stone-700">
            <Icone className="size-4 shrink-0 text-acc" />
            <span className="truncate">
              {modo.rotulo}
              {p.modo === 'mesa' && p.cliente.mesa ? ` · mesa ${p.cliente.mesa}` : ''} · {p.cliente.nome || 'Sem nome'}
            </span>
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className={cn('rounded-full px-2.5 py-1 text-xs font-bold', status.classe)}>{status.rotulo}</span>
          {aberto && <span className={cn('text-xs font-bold', atrasado ? 'text-red-600' : 'text-stone-500')}>há {formatarTempo(minutos)}</span>}
        </div>
      </button>

      {pixPendente && p.centavos_pix !== null && (
        <div className={cn('flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm', p.pagamento_status === 'informado' ? 'bg-amber-100 text-amber-900' : 'bg-stone-100 text-stone-800')}>
          <span>
            Pix <strong className="tabular-nums">{dinheiro(valorPix)}</strong>
          </span>
          <span className="text-xs font-bold uppercase tracking-wide">{PIX[p.pagamento_status].rotulo}</span>
        </div>
      )}

      {(proximo || pixPendente) && (
        <div className="flex gap-2">
          {proximo && (
            <Botao variante={proximo.status === 'preparo' ? 'primario' : 'padrao'} disabled={ocupado} onClick={() => onMudar(proximo.status)} className="flex-1">
              {ocupado && <Loader2 className="size-4 animate-spin" />}
              {proximo.rotulo}
            </Botao>
          )}
          {pixPendente && (
            <Botao disabled={ocupado} onClick={() => onPix(true)} className="flex-1">
              Pix recebido
            </Botao>
          )}
        </div>
      )}

      {detalhes && (
        <div className="space-y-3 border-t border-stone-100 pt-3 text-sm">
          {fone && (
            <a href={`https://wa.me/55${fone}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-stone-700 hover:underline">
              <Phone className="size-3.5" /> {p.cliente.telefone}
            </a>
          )}
          {p.modo === 'entrega' && p.cliente.endereco && (
            <p className="text-stone-700">
              {p.cliente.endereco}
              {p.cliente.referencia && <span className="block text-stone-500">Ref.: {p.cliente.referencia}</span>}
            </p>
          )}
          <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200">
            {p.itens.map((i, idx) => (
              <li key={idx} className="px-3 py-2">
                <p className="font-semibold">
                  {i.qtd}× {i.nome}
                  {i.variante ? ` (${i.variante})` : ''}
                </p>
                {i.detalhes.length > 0 && <p className="text-xs text-stone-500">{i.detalhes.join(' · ')}</p>}
                {i.obs && <p className="text-xs italic text-stone-600">Obs.: {i.obs}</p>}
              </li>
            ))}
          </ul>
          <div className="space-y-1">
            <div className="flex justify-between text-stone-500">
              <span>Subtotal</span>
              <span className="tabular-nums">{dinheiro(p.subtotal)}</span>
            </div>
            {p.modo === 'entrega' && (
              <div className="flex justify-between text-stone-500">
                <span>Taxa de entrega</span>
                <span className="tabular-nums">{taxa > 0 ? dinheiro(taxa) : 'Grátis'}</span>
              </div>
            )}
            <div className="flex justify-between font-extrabold">
              <span>Total</span>
              <span className="tabular-nums">{dinheiro(p.total)}</span>
            </div>
            <p className="text-stone-600">
              Pagamento: <span className="font-semibold">{p.pagamento}</span>
              {p.troco && <span> · troco para {p.troco}</span>}
            </p>
          </div>
          {p.pagamento === 'Pix' && p.pagamento_status === 'pago' && (
            <button type="button" disabled={ocupado} onClick={() => onPix(false)} className="text-xs font-bold text-stone-500 hover:underline">
              Desfazer confirmação do Pix
            </button>
          )}
        </div>
      )}

      <div className="flex items-center justify-between text-xs">
        <button type="button" onClick={() => setDetalhes((v) => !v)} className="font-bold text-stone-500 hover:text-stone-800">
          {detalhes ? 'Ocultar detalhes' : 'Ver detalhes'}
        </button>
        {cancelar && (
          <button type="button" disabled={ocupado} onClick={() => onMudar(cancelar.status)} className="font-bold text-red-600 hover:underline">
            Cancelar
          </button>
        )}
      </div>
    </Cartao>
  )
}
