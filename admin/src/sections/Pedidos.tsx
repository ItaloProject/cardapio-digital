import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, BellOff, Bike, Loader2, Phone, Plus, Smartphone, Store, UtensilsCrossed, X } from 'lucide-react'
import type { Cardapio, Pizzaria } from '@/types'
import { api, type Entregador, type Pedido, type StatusPedido } from '../api'
import { NovoPedido } from './NovoPedido'
import { Botao, Cartao, cn } from '../ui'
import { lerOfx, type Credito } from '../ofx'
import { ResumoDia } from './ResumoDia'
import { AVISO_BLOQUEIO, cupomPedido, imprimirCozinha, imprimirCupom, imprimirEntregador } from '../impressao'
import { Roteiro } from './Roteiro'
import { valorPixEsperado } from '../resumo'
import { horaCurta, moeda } from '../format'
import { ABERTOS, PRAZO_MINUTOS, STATUS, proximos } from '../status'

const INTERVALO_MS = 20000

const MOTIVOS_CANCELAMENTO = ['Cliente desistiu', 'Pedido duplicado', 'Sem entregador disponível', 'Item em falta', 'Endereço fora da área de entrega', 'Erro no pedido', 'Outro']

const MODO: Record<Pedido['modo'], { rotulo: string; icone: typeof Bike }> = {
  entrega: { rotulo: 'Entrega', icone: Bike },
  retirada: { rotulo: 'Retirada', icone: Store },
  mesa: { rotulo: 'Mesa', icone: UtensilsCrossed },
}

const FILTROS = [
  { id: 'novos', rotulo: 'Novos', status: ['recebido'] },
  { id: 'agendados', rotulo: 'Agendados', status: ['recebido'] },
  { id: 'andamento', rotulo: 'Em andamento', status: ['preparo', 'pronto', 'entrega'] },
  { id: 'finalizados', rotulo: 'Finalizados', status: ['concluido', 'cancelado'] },
] as const

type Filtro = (typeof FILTROS)[number]['id']



const minutosDesde = (iso: string, agora: number) => Math.max(0, Math.floor((agora - Date.parse(iso)) / 60000))
const formatarTempo = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`)
/** Pedido de mesa chega sem telefone (null): sem número, devolve vazio */
const soNumeros = (t: string | null | undefined) => (t ?? '').replace(/\D/g, '')

interface Casamento {
  pedido: Pedido
  credito: Credito
}

/** Dia anterior ao pedido, para aceitar um pagamento lançado na virada do dia */
function diaAnterior(iso: string) {
  return new Date(new Date(iso).getTime() - 86400000).toISOString().slice(0, 10)
}

/**
 * Casa cada crédito do extrato com um pedido Pix em aberto pelo valor exato do pedido e pela data.
 * Só confirma sozinho quando existe um único pedido com aquele valor: se dois pedidos têm o mesmo valor,
 * o crédito fica para conferir à mão, para não marcar o pedido errado como pago.
 */
function casarExtrato(pedidos: Pedido[], creditos: Credito[]) {
  const candidatos = pedidos.filter((p) => p.pagamento === 'Pix' && p.pagamento_status !== 'pago' && p.status !== 'cancelado')
  const usados = new Set<string>()
  const casamentos: Casamento[] = []
  for (const credito of creditos) {
    const valor = Math.round(credito.valor * 100)
    const possiveis = candidatos.filter(
      (p) => !usados.has(p.id) && Math.round(valorPixEsperado(p) * 100) === valor && credito.data >= diaAnterior(p.criado_em),
    )
    if (possiveis.length === 1) {
      usados.add(possiveis[0].id)
      casamentos.push({ pedido: possiveis[0], credito })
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

export function Pedidos({ slug, cardapio, pizzaria, onVerTelegram, premium = true }: { slug: string; cardapio: Cardapio; pizzaria: Pizzaria; onVerTelegram?: () => void; premium?: boolean }) {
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
  const [entregadores, setEntregadores] = useState<Entregador[]>([])
  const [roteiroAberto, setRoteiroAberto] = useState(false)
  useEffect(() => {
    let ativo = true
    api
      .entregadores(slug)
      .then((l) => ativo && setEntregadores(l))
      .catch((e) => ativo && setErro(e instanceof Error ? e.message : 'Não foi possível carregar os entregadores'))
    return () => {
      ativo = false
    }
  }, [slug])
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
  const [novoAberto, setNovoAberto] = useState(false)
  const [menuAlertas, setMenuAlertas] = useState(false)
  // Esc fecha o menu de Alertas, como em qualquer popover
  useEffect(() => {
    if (!menuAlertas) return
    const aoApertarTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuAlertas(false)
    }
    window.addEventListener('keydown', aoApertarTecla)
    return () => window.removeEventListener('keydown', aoApertarTecla)
  }, [menuAlertas])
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

  async function mudar(p: Pedido, status: StatusPedido, motivo?: string) {
    setTrocando(p.id)
    setErro('')
    try {
      await api.mudarStatus(p.id, status, motivo)
      setPedidos((lista) => lista.map((x) => (x.id === p.id ? { ...x, status, motivo_cancelamento: status === 'cancelado' ? motivo ?? null : null } : x)))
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

  async function definirEntregador(p: Pedido, entregadorId: string | null) {
    setTrocando(p.id)
    setErro('')
    try {
      await api.definirEntregador(p.id, entregadorId)
      const nome = entregadores.find((e) => e.id === entregadorId)?.nome ?? null
      setPedidos((lista) => lista.map((x) => (x.id === p.id ? { ...x, entregador_id: entregadorId, entregador_nome: nome } : x)))
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível escolher o entregador')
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
  // Agendado chega à fila 30 minutos antes do horário; até lá fica em "Agendados"
  const agendadoFuturo = (p: Pedido) => !!p.agendado_para && Date.parse(p.agendado_para) - 30 * 60000 > agora
  const novoRecente = (p: Pedido) => p.status === 'recebido' && recente(p) && !agendadoFuturo(p)
  const grupo = FILTROS.find((f) => f.id === filtro)?.status
  const visiveis =
    filtro === 'novos'
      ? pedidos.filter(novoRecente)
      : filtro === 'agendados'
        ? pedidos.filter(agendadoFuturo)
        : grupo
          ? pedidos.filter((p) => (grupo as readonly string[]).includes(p.status))
          : pedidos
  const novos = pedidos.filter(novoRecente).length
  const antigos = pedidos.filter((p) => p.status === 'recebido' && !recente(p) && !agendadoFuturo(p)).length

  /** Quantidade de pedidos em cada filtro, para o lojista ver de uma vez onde estão as pendências */
  function contarFiltro(id: Filtro) {
    if (id === 'novos') return pedidos.filter((p) => p.status === 'recebido' && agora - Date.parse(p.criado_em) < 12 * 60 * 60 * 1000 && !agendadoFuturo(p)).length
    if (id === 'agendados') return pedidos.filter(agendadoFuturo).length
    const grupo = FILTROS.find((f) => f.id === id)?.status
    return grupo ? pedidos.filter((p) => (grupo as readonly string[]).includes(p.status)).length : pedidos.length
  }

  return (
    <div className="space-y-3">
      {novoAberto && (
        <NovoPedido
          slug={slug}
          cardapio={cardapio}
          pizzaria={pizzaria}
          onFechar={() => setNovoAberto(false)}
          onCriado={() => {
            setNovoAberto(false)
            setFiltro('novos')
            carregar()
          }}
        />
      )}
      <ResumoDia pedidos={pedidos} agora={new Date(agora)} onConferirExtrato={() => arquivoRef.current?.click()} premium={premium} />
      {roteiroAberto && <Roteiro pedidos={pedidos} entregadores={entregadores} loja={pizzaria.nome} onFechar={() => setRoteiroAberto(false)} />}
      {chegada && (
        <div role="status" aria-live="polite" className="fixed inset-x-4 top-20 z-50 flex items-center justify-between gap-3 rounded-2xl bg-acc px-4 py-3 text-white shadow-xl sm:inset-x-auto sm:right-8 sm:w-96">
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
          <Botao variante="padrao" onClick={() => setRoteiroAberto((v) => !v)} aria-expanded={roteiroAberto}>
            <Bike className="size-4" /> Roteiro
          </Botao>
          {premium && (
            <>
            <Botao variante="padrao" onClick={() => setNovoAberto(true)}>
              <Plus className="size-4" /> Novo pedido
            </Botao>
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
            </>
          )}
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
                        Pedido #{c.pedido.numero} · {moeda(c.credito.valor)}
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
                    {formatarData(c.data)} · {moeda(c.valor)} · {c.descricao || 'sem descrição'}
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
        <div className="grid justify-start gap-3 grid-cols-[repeat(auto-fill,minmax(280px,320px))]">
          {visiveis.map((p) => (
            <PedidoCard key={p.id} loja={pizzaria.nome} pedido={p} agora={agora} ocupado={trocando === p.id} onMudar={(s, m) => mudar(p, s, m)} onPix={(pago) => marcarPix(p, pago)} entregadores={entregadores} onEntregador={(id) => definirEntregador(p, id)} premium={premium} />
          ))}
        </div>
      )}
      {filtro === 'novos' && antigos > 0 && (
        <div className="space-y-3">
          <button type="button" onClick={() => setMostrarAntigos((v) => !v)} className="text-sm font-bold text-stone-600 hover:text-stone-900">
            {mostrarAntigos ? 'Ocultar' : 'Mostrar'} {antigos} pedido(s) de mais de 12 horas sem andamento
          </button>
          {mostrarAntigos && (
            <div className="grid justify-start gap-3 grid-cols-[repeat(auto-fill,minmax(280px,320px))]">
              {pedidos
                .filter((p) => p.status === 'recebido' && !recente(p))
                .map((p) => (
                  <PedidoCard key={p.id} loja={pizzaria.nome} pedido={p} agora={agora} ocupado={trocando === p.id} onMudar={(s, m) => mudar(p, s, m)} onPix={(pago) => marcarPix(p, pago)} entregadores={entregadores} onEntregador={(id) => definirEntregador(p, id)} premium={premium} />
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


/** Comanda em texto simples: para copiar ou imprimir e lançar no caixa sem redigitar do zero */
function textoComanda(p: Pedido): string {
  const linhas = [`PEDIDO #${p.numero} · ${horaCurta(p.criado_em)}`, `${MODO[p.modo].rotulo}${p.modo === 'mesa' && p.cliente.mesa ? ` · mesa ${p.cliente.mesa}` : ''}`]
  if (p.cliente.nome) linhas.push(`Cliente: ${p.cliente.nome}${p.cliente.telefone ? ` · ${p.cliente.telefone}` : ''}`)
  if (p.modo === 'entrega' && p.cliente.endereco) linhas.push(`Endereço: ${p.cliente.endereco}${p.cliente.referencia ? ` (ref.: ${p.cliente.referencia})` : ''}`)
  linhas.push('')
  for (const i of p.itens) {
    linhas.push(`${i.qtd}x ${i.nome}${i.variante ? ` (${i.variante})` : ''}`)
    if (i.detalhes.length > 0) linhas.push(`   ${i.detalhes.join(' · ')}`)
    if (i.obs) linhas.push(`   Obs.: ${i.obs}`)
  }
  linhas.push('')
  if (p.modo === 'entrega') linhas.push(`Taxa de entrega: ${Number(p.taxa) > 0 ? moeda(p.taxa) : 'grátis'}`)
  linhas.push(`TOTAL: ${moeda(p.total)}`)
  linhas.push(`Pagamento: ${p.pagamento}${p.troco ? ` (troco para ${p.troco})` : ''}`)
  if (p.pagamento === 'Pix') linhas.push(`Pix a receber: ${moeda(valorPixEsperado(p))}`)
  return linhas.join('\n')
}

async function copiarComanda(p: Pedido): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(textoComanda(p))
    return true
  } catch {
    return false
  }
}

function imprimirComanda(p: Pedido, loja: string) {
  if (!imprimirCupom(`Comanda #${p.numero}`, cupomPedido(p, loja))) window.alert(AVISO_BLOQUEIO)
}

/** Cartão do pedido, enxuto: próxima ação e Pix à vista, com os detalhes sempre visíveis */
function PedidoCard({
  loja,
  pedido: p,
  agora,
  ocupado,
  onMudar,
  onPix,
  entregadores,
  onEntregador,
  premium,
}: {
  loja: string
  pedido: Pedido
  agora: number
  ocupado: boolean
  onMudar: (s: StatusPedido, motivo?: string) => void
  onPix: (pago: boolean) => void
  entregadores: Entregador[]
  onEntregador: (id: string | null) => void
  premium: boolean
}) {
  const modo = MODO[p.modo]
  const Icone = modo.icone
  const status = STATUS[p.status] ?? { rotulo: p.status, classe: 'bg-stone-200 text-stone-600' }
  const aberto = ABERTOS.includes(p.status)
  const minutos = minutosDesde(p.criado_em, agora)
  const atrasado = aberto && minutos > PRAZO_MINUTOS[p.modo]
  const fone = soNumeros(p.cliente.telefone)
  const taxa = Number(p.taxa)
  const acoes = proximos(p)
  const proximo = acoes.find((a) => a.status !== 'cancelado')
  const cancelar = acoes.find((a) => a.status === 'cancelado')
  const pixPendente = premium && p.pagamento === 'Pix' && p.pagamento_status !== 'pago' && p.status !== 'cancelado'
  const valorPix = valorPixEsperado(p)
  const [copiado, setCopiado] = useState<'copiado' | 'falhou' | null>(null)
  const [cancelando, setCancelando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [outroMotivo, setOutroMotivo] = useState('')
  const textoMotivo = motivo === 'Outro' ? outroMotivo.trim() : motivo

  async function copiar() {
    setCopiado((await copiarComanda(p)) ? 'copiado' : 'falhou')
    setTimeout(() => setCopiado(null), 2000)
  }

  return (
    <Cartao compacto className={cn('flex flex-col gap-2', atrasado && 'border-red-400 ring-2 ring-red-200')}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-extrabold leading-tight">
            #{p.numero} <span className="text-xs font-semibold text-stone-500">{horaCurta(p.criado_em)}</span>
            {p.agendado_para && (
              <span className="ml-1.5 whitespace-nowrap rounded bg-sky-100 px-1.5 py-0.5 align-middle text-xs font-bold uppercase tracking-wide text-sky-800">
                Agendado {new Date(p.agendado_para).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })}
              </span>
            )}
            {p.origem === 'manual' && <span className="ml-1.5 whitespace-nowrap rounded bg-stone-200 px-1.5 py-0.5 align-middle text-xs font-bold uppercase tracking-wide text-stone-700">Lançado no painel</span>}
          </p>
          <p className="flex items-center gap-1 text-xs text-stone-700">
            <Icone className="size-3.5 shrink-0 text-acc" />
            <span>
              {modo.rotulo}
              {p.modo === 'mesa' && p.cliente.mesa ? ` · mesa ${p.cliente.mesa}` : ''}
            </span>
          </p>
          <p className="break-words text-sm font-semibold leading-snug">{p.cliente.nome || 'Sem nome'}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end">
          <span className={cn('rounded-full px-2 py-0.5 text-xs font-bold', status.classe)}>{status.rotulo}</span>
          {aberto && <span className={cn('text-xs font-bold', atrasado ? 'text-red-600' : 'text-stone-500')}>há {formatarTempo(minutos)}</span>}
        </div>
      </div>

      {pixPendente && (
        <div className={cn('flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-sm', p.pagamento_status === 'informado' ? 'bg-amber-100 text-amber-900' : 'bg-stone-100 text-stone-800')}>
          <span>
            Pix <strong className="tabular-nums">{moeda(valorPix)}</strong>
          </span>
          <span className="text-xs font-bold uppercase tracking-wide">{PIX[p.pagamento_status]?.rotulo ?? p.pagamento_status}</span>
        </div>
      )}

      {(proximo || pixPendente) && (
        <div className="flex gap-2">
          {proximo && (
            <Botao variante="primario" disabled={ocupado} onClick={() => onMudar(proximo.status)} className="flex-1 whitespace-nowrap">
              {ocupado && <Loader2 className="size-4 animate-spin" />}
              {proximo.rotulo}
            </Botao>
          )}
          {pixPendente && (
            <Botao disabled={ocupado} onClick={() => onPix(true)} className="flex-1 whitespace-nowrap">
              Pix recebido
            </Botao>
          )}
        </div>
      )}

      {premium && p.modo === 'entrega' && (p.status === 'entrega' || p.status === 'concluido') && (
        <label className="flex items-center justify-between gap-2 rounded-lg bg-stone-100 px-2.5 py-1.5 text-sm">
          <span className="font-semibold text-stone-700">Entregador</span>
          <select
            value={p.entregador_id ?? ''}
            disabled={ocupado}
            onChange={(e) => onEntregador(e.target.value || null)}
            className="min-w-0 max-w-[60%] rounded-md border border-stone-300 bg-white px-2 py-1 text-sm font-semibold"
          >
            <option value="">{entregadores.length === 0 ? 'Cadastre na aba Entregadores' : 'Escolher…'}</option>
            {entregadores
              .filter((e) => e.ativo || e.id === p.entregador_id)
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nome}
                  {e.ativo ? '' : ' (desativado)'}
                </option>
              ))}
          </select>
        </label>
      )}

      {cancelando && (
        <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm">
          <p className="font-bold text-red-700">Motivo do cancelamento</p>
          <select value={motivo} onChange={(e) => setMotivo(e.target.value)} className="w-full rounded-md border border-stone-300 bg-white px-2 py-1.5 text-sm">
            <option value="">Escolher…</option>
            {MOTIVOS_CANCELAMENTO.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          {motivo === 'Outro' && (
            <input value={outroMotivo} onChange={(e) => setOutroMotivo(e.target.value)} maxLength={200} placeholder="Descreva o motivo" className="w-full rounded-md border border-stone-300 bg-white px-2 py-1.5 text-sm" />
          )}
          <div className="flex gap-2">
            <Botao variante="fantasma" onClick={() => setCancelando(false)}>
              Voltar
            </Botao>
            <Botao variante="primario" disabled={ocupado || !textoMotivo} onClick={() => onMudar('cancelado', textoMotivo)} className="flex-1">
              Confirmar cancelamento
            </Botao>
          </div>
        </div>
      )}

      {p.status === 'cancelado' && p.motivo_cancelamento && <p className="text-xs font-semibold text-stone-600">Motivo: {p.motivo_cancelamento}</p>}

      <div className="space-y-2 border-t border-stone-100 pt-2 text-sm">
        <ul className="divide-y divide-stone-100 rounded-lg border border-stone-200">
          {p.itens.map((i, idx) => (
            <li key={idx} className="px-2.5 py-1.5">
              <p className="font-semibold leading-snug">
                {i.qtd}× {i.nome}
                {i.variante ? ` (${i.variante})` : ''}
              </p>
              {(i.detalhes.length > 0 || i.obs) && (
                <p className="text-xs leading-snug text-stone-500">
                  {i.detalhes.join(' · ')}
                  {i.obs && <span className="italic"> · Obs.: {i.obs}</span>}
                </p>
              )}
            </li>
          ))}
        </ul>

        {p.modo === 'entrega' && p.cliente.endereco && (
          <p className="text-xs leading-snug text-stone-700">
            {p.cliente.endereco}
            {p.cliente.referencia && <span className="text-stone-500"> · Ref.: {p.cliente.referencia}</span>}
          </p>
        )}

        <div className="flex items-baseline justify-between gap-2">
          <p className="text-stone-600">
            Pagamento: <span className="font-semibold">{p.pagamento}</span>
            {p.troco && <span className="text-xs"> · troco para {p.troco}</span>}
            {p.modo === 'entrega' && (
              <span className="text-xs text-stone-500"> · taxa {taxa > 0 ? moeda(taxa) : 'grátis'}</span>
            )}
          </p>
          <p className="font-extrabold tabular-nums">Total {moeda(p.total)}</p>
        </div>

        <div className="flex items-center justify-between gap-3 text-xs">
          {fone ? (
            <a href={`https://wa.me/55${fone}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-stone-700 hover:underline">
              <Phone className="size-3" /> {p.cliente.telefone}
            </a>
          ) : (
            <span />
          )}
          <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
            <button type="button" onClick={copiar} className="font-bold text-stone-500 hover:underline">
              {copiado === 'copiado' ? 'Copiado!' : copiado === 'falhou' ? 'Não copiou' : 'Copiar comanda'}
            </button>
            <button type="button" onClick={() => imprimirComanda(p, loja)} className="font-bold text-stone-500 hover:underline">
              Imprimir
            </button>
            <button type="button" onClick={() => imprimirCozinha(p)} className="font-bold text-stone-500 hover:underline">
              Via cozinha
            </button>
            {p.modo === 'entrega' && (
              <button type="button" onClick={() => imprimirEntregador(p, loja)} className="font-bold text-stone-500 hover:underline">
                Via entregador
              </button>
            )}
            {premium && p.pagamento === 'Pix' && p.pagamento_status === 'pago' && (
              <Botao variante="padrao" disabled={ocupado} onClick={() => onPix(false)} className="h-9 px-3 text-xs">
                Desfazer Pix
              </Botao>
            )}
          </div>
        </div>
        {cancelar && (
          <Botao variante="perigo" disabled={ocupado} onClick={() => setCancelando(true)} className="mt-3 w-full">
            Cancelar pedido
          </Botao>
        )}
      </div>
    </Cartao>
  )
}
