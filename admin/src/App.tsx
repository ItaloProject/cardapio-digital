import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Bike, ChefHat, Check, ClipboardList, Clock, FileText, Eye, LogOut, Loader2, Plus, Rocket, Store, Truck, UtensilsCrossed, Users, X } from 'lucide-react'
import { api, lerSessao, type Dados, type Plano, type ResumoCliente, type Sessao } from './api'
import { Login } from './Login'
import muvoLogo from '@/assets/muvo-logo.png'
import { Previa } from './Previa'
import { Atendimento } from './sections/Atendimento'
import { CardapioEditor } from './sections/Cardapio'
import { Cozinha } from './sections/Cozinha'
import { Mesas } from './sections/Mesas'
import { Equipe } from './sections/Equipe'
import { Entregadores } from './sections/Entregadores'
import { Horarios } from './sections/Horarios'
import { Loja } from './sections/Loja'
import { Pedidos } from './sections/Pedidos'
import { Publicar } from './sections/Publicar'
import { Relatorio } from './sections/Relatorio'
import { DatasEspeciais } from './sections/DatasEspeciais'
import { PreviaTelegram } from './sections/PreviaTelegram'
import { Botao, Campo, cn, entrada, slugify } from './ui'

type Aba = 'loja' | 'pedidos' | 'mesas' | 'equipe' | 'cozinha' | 'entregadores' | 'relatorio' | 'horarios' | 'atendimento' | 'cardapio' | 'publicar'

const ABAS: { id: Aba; rotulo: string; icone: typeof Store }[] = [
  { id: 'loja', rotulo: 'Loja', icone: Store },
  { id: 'pedidos', rotulo: 'Pedidos', icone: ClipboardList },
  { id: 'mesas', rotulo: 'Mesas', icone: UtensilsCrossed },
  { id: 'equipe', rotulo: 'Equipe', icone: Users },
  { id: 'cozinha', rotulo: 'Cozinha', icone: ChefHat },
  { id: 'entregadores', rotulo: 'Entregadores', icone: Bike },
  { id: 'relatorio', rotulo: 'Relatório', icone: FileText },
  { id: 'horarios', rotulo: 'Horários', icone: Clock },
  { id: 'atendimento', rotulo: 'Atendimento', icone: Truck },
  { id: 'cardapio', rotulo: 'Cardápio', icone: UtensilsCrossed },
  { id: 'publicar', rotulo: 'Publicar', icone: Rocket },
]

/** Abas do dono da pizzaria: a operação do dia vem primeiro */
/** Abas de operação: a prévia do cardápio não ajuda nelas, então a coluna some */
const ABAS_SEM_PREVIA: Aba[] = ['mesas', 'cozinha', 'equipe', 'entregadores', 'relatorio']

/** Abas que só existem no plano premium; no normal ficam escondidas */
const ABAS_PREMIUM: Aba[] = ['mesas', 'equipe', 'cozinha', 'entregadores', 'relatorio']

const ABAS_DONO: Aba[] = ['pedidos', 'mesas', 'cozinha', 'entregadores', 'equipe', 'relatorio', 'cardapio', 'atendimento', 'horarios', 'loja']

type Estado = 'salvo' | 'pendente' | 'salvando' | 'erro'

/** Erro numa seção mostra a mensagem e não apaga o painel inteiro */
class LimiteErro extends Component<{ chave: string; children: ReactNode }, { erro: string | null }> {
  state = { erro: null as string | null }

  static getDerivedStateFromError(e: Error) {
    return { erro: e.message || 'Erro inesperado' }
  }

  componentDidUpdate(anterior: { chave: string }) {
    if (anterior.chave !== this.props.chave && this.state.erro) this.setState({ erro: null })
  }

  render() {
    if (!this.state.erro) return this.props.children
    return (
      <div className="flex flex-col items-start gap-3 rounded-xl bg-red-50 p-4">
        <p className="font-semibold text-red-700">Não foi possível mostrar esta tela.</p>
        <p className="break-words text-sm text-red-600">{this.state.erro}</p>
        <Botao variante="padrao" onClick={() => this.setState({ erro: null })}>
          Tentar de novo
        </Botao>
      </div>
    )
  }
}

function lembrar(chave: string, valor?: string) {
  try {
    if (valor === undefined) return localStorage.getItem(chave)
    localStorage.setItem(chave, valor)
  } catch {
    /* ignora */
  }
  return null
}

function NovaPizzaria({ clientes, onFechar, onCriar }: { clientes: ResumoCliente[]; onFechar: () => void; onCriar: (slug: string) => void }) {
  const [nome, setNome] = useState('')
  const [slug, setSlug] = useState('')
  const [editouSlug, setEditouSlug] = useState(false)
  const [copiarDe, setCopiarDe] = useState('exemplo')
  const [limpar, setLimpar] = useState(true)
  const [erro, setErro] = useState('')
  const [criando, setCriando] = useState(false)

  const slugFinal = editouSlug ? slug : slugify(nome)

  async function criar() {
    setErro('')
    if (!nome.trim() || !slugFinal) return setErro('Informe o nome da pizzaria.')
    setCriando(true)
    try {
      await api.criar(slugFinal, copiarDe)
      const atual = await api.carregar(slugFinal)
      const novo: Dados = {
        pizzaria: { ...atual.pizzaria, nome: nome.trim(), whatsapp: '', telefone: '', endereco: '', instagram: '', pedidos: { ...atual.pizzaria.pedidos, chavePix: '' } },
        cardapio: limpar ? { ...atual.cardapio, categorias: [] } : atual.cardapio,
      }
      await api.salvar(slugFinal, novo)
      onCriar(slugFinal)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao criar')
      setCriando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4" onClick={onFechar}>
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault()
          criar()
        }}
        className="my-6 w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-xl font-extrabold">Nova pizzaria</h2>
            <p className="text-sm text-stone-500">Cria uma pasta própria para esta empresa.</p>
          </div>
          <button type="button" onClick={onFechar} aria-label="Fechar" className="rounded-lg p-1 hover:bg-stone-100">
            <X className="size-5" />
          </button>
        </div>
        <Campo rotulo="Nome da pizzaria">
          <input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Pizzaria do Zé" className={entrada} />
        </Campo>
        <Campo rotulo="Código da pasta" dica="Só letras minúsculas, números e hífen. Não dá para mudar depois.">
          <input
            value={slugFinal}
            onChange={(e) => {
              setEditouSlug(true)
              setSlug(slugify(e.target.value))
            }}
            className={cn(entrada, 'font-mono')}
          />
        </Campo>
        <Campo rotulo="Começar a partir de">
          <select value={copiarDe} onChange={(e) => setCopiarDe(e.target.value)} className={entrada}>
            {clientes.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.nome} {c.slug === 'exemplo' ? '(modelo)' : ''}
              </option>
            ))}
          </select>
        </Campo>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={limpar} onChange={(e) => setLimpar(e.target.checked)} className="size-4 accent-[#d9480f]" />
          Começar com o cardápio vazio (mantém tamanhos, bordas e adicionais)
        </label>
        {erro && <p className="text-sm font-semibold text-red-600">{erro}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Botao onClick={onFechar}>Cancelar</Botao>
          <Botao type="submit" variante="primario" disabled={criando}>
            {criando && <Loader2 className="size-4 animate-spin" />} Criar
          </Botao>
        </div>
      </form>
    </div>
  )
}

function Painel({ usuario, admin, garcomSlug, onSair }: { usuario: string; admin: boolean; garcomSlug?: string; onSair: () => void }) {
  const [clientes, setClientes] = useState<ResumoCliente[]>([])
  const [slug, setSlug] = useState<string | null>(null)
  const [dados, setDados] = useState<Dados | null>(null)
  // Garçom vê só Mesas, na pizzaria dele
  const [plano, setPlano] = useState<Plano>('premium')
  const premium = plano !== 'normal'
  const abasDaConta = garcomSlug ? ABAS.filter((a) => a.id === 'mesas') : admin ? ABAS : ABAS_DONO.map((id) => ABAS.find((a) => a.id === id)!)
  const abasVisiveis = premium ? abasDaConta : abasDaConta.filter((a) => !ABAS_PREMIUM.includes(a.id))
  // Lembra a última aba aberta; se ela não estiver disponível para este usuário, abre a padrão
  const [aba, setAba] = useState<Aba>(() => {
    const salva = lembrar('painel:aba') as Aba | null
    if (salva && abasVisiveis.some((a) => a.id === salva)) return salva
    return garcomSlug ? 'mesas' : admin ? 'loja' : 'pedidos'
  })

  // Se a aba atual some (ex.: plano normal), vai para a primeira aba disponível
  useEffect(() => {
    if (!abasVisiveis.some((a) => a.id === aba)) setAba(abasVisiveis[0]?.id ?? 'pedidos')
  }, [plano])
  useEffect(() => {
    lembrar('painel:aba', aba)
  }, [aba])
  const [estado, setEstado] = useState<Estado>('salvo')
  const [previaUrl, setPreviaUrl] = useState<string | null>(null)
  const previaCarregando = false
  const [previaMovel, setPreviaMovel] = useState(false)
  const [telegramAberta, setTelegramAberta] = useState(false)
  const [novaAberta, setNovaAberta] = useState(false)
  const [erro, setErro] = useState('')

  // Barra de abas no celular rola na horizontal: mostra o degradê quando há mais abas à direita
  // e leva a aba ativa para a vista
  const navRef = useRef<HTMLElement>(null)
  const [maisAbas, setMaisAbas] = useState(false)
  useEffect(() => {
    const nav = navRef.current
    if (!nav) return
    const medir = () => setMaisAbas(nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 12)
    medir()
    nav.addEventListener('scroll', medir, { passive: true })
    window.addEventListener('resize', medir)
    return () => {
      nav.removeEventListener('scroll', medir)
      window.removeEventListener('resize', medir)
    }
  }, [abasVisiveis.length])
  useEffect(() => {
    const nav = navRef.current
    if (!nav) return
    nav.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
    // Mede de novo depois que a rolagem assenta, para o degradê refletir a posição final
    const quadro = requestAnimationFrame(() => setMaisAbas(nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 12))
    return () => cancelAnimationFrame(quadro)
  }, [aba])

  const sujo = useRef(false)
  const timer = useRef<number>(0)
  const dadosRef = useRef<Dados | null>(null)
  const slugRef = useRef<string | null>(null)

  const atualizarLista = useCallback(async () => setClientes(await api.clientes()), [])

  const salvarAgora = useCallback(async () => {
    window.clearTimeout(timer.current)
    if (!sujo.current || !slugRef.current || !dadosRef.current) return
    sujo.current = false
    setEstado('salvando')
    try {
      await api.salvar(slugRef.current, dadosRef.current)
      setEstado(sujo.current ? 'pendente' : 'salvo')
      atualizarLista()
    } catch {
      sujo.current = true
      setEstado('erro')
    }
  }, [atualizarLista])

  const alterar = useCallback(
    (novo: Dados) => {
      dadosRef.current = novo
      sujo.current = true
      setDados(novo)
      setEstado('pendente')
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(salvarAgora, 600)
    },
    [salvarAgora],
  )

  const abrir = useCallback(
    async (alvo: string) => {
      await salvarAgora()
      setErro('')
      setDados(null)
      setPreviaUrl(null)
      slugRef.current = alvo
      setSlug(alvo)
      lembrar('painel:cliente', alvo)
      try {
        const d = await api.carregar(alvo)
        dadosRef.current = { pizzaria: d.pizzaria, cardapio: d.cardapio }
        setDados(dadosRef.current)
        setPlano(d.plano ?? 'premium')
        setEstado('salvo')
      } catch (e) {
        setErro(e instanceof Error ? e.message : 'Falha ao abrir')
        return
      }
      setPreviaUrl(api.urlPublica(alvo))
    },
    [salvarAgora],
  )

  useEffect(() => {
    api
      .clientes()
      .then((lista) => {
        setClientes(lista)
        const salvo = lembrar('painel:cliente')
        const inicial = lista.find((c) => c.slug === salvo)?.slug ?? lista[0]?.slug
        if (inicial) abrir(inicial)
      })
      .catch((e) => setErro(String(e)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const aviso = (e: BeforeUnloadEvent) => {
      if (sujo.current) e.preventDefault()
    }
    window.addEventListener('beforeunload', aviso)
    return () => window.removeEventListener('beforeunload', aviso)
  }, [])

  const atual = clientes.find((c) => c.slug === slug)
  // A coluna da prévia só existe quando a prévia aparece; senão a área principal fica espremida
  const comPrevia = !garcomSlug && !ABAS_SEM_PREVIA.includes(aba) && (aba !== 'pedidos' || telegramAberta)

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-stone-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1700px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <img src={muvoLogo} alt="Muvo" className="size-9 shrink-0 rounded-xl bg-white object-contain p-1 ring-1 ring-stone-200" />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-extrabold">{admin ? 'Painel do Cardápio' : (atual?.nome ?? 'Painel do Cardápio')}</p>
              <p className="hidden truncate text-xs text-stone-500 sm:block">{admin ? 'Administração de pizzarias' : 'Painel do Cardápio'}</p>
            </div>
          </div>

          <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none sm:pl-2">
            <span className="size-3 shrink-0 rounded-full" style={{ background: atual?.cor ?? '#ccc' }} />
            {(admin || clientes.length > 1) && (
            <select
              value={slug ?? ''}
              onChange={(e) => abrir(e.target.value)}
              className={cn('h-10 min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 text-sm font-bold outline-none focus:border-acc sm:max-w-64 sm:flex-none', garcomSlug && 'hidden')}
              aria-label="Pizzaria"
            >
              {clientes.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.nome}
                  {c.slug === 'exemplo' ? ' (modelo)' : ''}
                </option>
              ))}
            </select>
            )}
            {admin && !garcomSlug && (
              <Botao onClick={() => setNovaAberta(true)} aria-label="Nova pizzaria" title="Nova pizzaria" className="shrink-0 px-3 sm:px-4">
                <Plus className="size-4" />
                <span className="hidden sm:inline">Nova pizzaria</span>
              </Botao>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2 text-sm font-semibold text-stone-500 sm:gap-3">
            {!garcomSlug && aba !== 'pedidos' && estado === 'salvo' && (
              <span className="flex items-center gap-1.5 text-green-700">
                <Check className="size-4" /> <span className="hidden sm:inline">Salvo</span>
              </span>
            )}
            {!garcomSlug && aba !== 'pedidos' && (estado === 'pendente' || estado === 'salvando') && (
              <span className="flex items-center gap-1.5">
                <Loader2 className="size-4 animate-spin" /> <span className="hidden sm:inline">Salvando…</span>
              </span>
            )}
            {!garcomSlug && aba !== 'pedidos' && estado === 'erro' && <span className="text-red-600">Erro ao salvar</span>}
            {!garcomSlug && !ABAS_SEM_PREVIA.includes(aba) && aba !== 'pedidos' && (
              <Botao className="xl:hidden" onClick={() => setPreviaMovel(true)}>
                <Eye className="size-4" /> Prévia
              </Botao>
            )}
            <span className="hidden text-xs text-stone-400 md:inline">{usuario}</span>
            <button type="button" onClick={onSair} aria-label="Sair" title="Sair" className="grid size-9 shrink-0 place-items-center rounded-lg text-stone-500 hover:bg-stone-200/70">
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </header>

      <div className={cn('mx-auto grid max-w-[1700px] gap-6 px-4 pb-40 pt-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:pb-6', comPrevia ? 'xl:grid-cols-[13rem_minmax(0,1fr)_26rem]' : 'xl:grid-cols-[13rem_minmax(0,1fr)]')}>
        <nav ref={navRef} className="no-scrollbar fixed inset-x-0 bottom-0 z-40 flex scroll-pr-12 items-stretch gap-1 overflow-x-auto border-t border-stone-200 bg-white/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur lg:sticky lg:top-24 lg:h-fit lg:flex-col lg:justify-start lg:gap-1 lg:overflow-visible lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
          {abasVisiveis.map(({ id, rotulo, icone: Icone }) => (
            <button
              key={id}
              type="button"
              onClick={() => setAba(id)}
              className={cn(
                'flex w-[4.75rem] shrink-0 flex-col items-center gap-0.5 rounded-xl px-1.5 py-1 text-[11px] font-bold transition lg:w-auto lg:flex-row lg:gap-2.5 lg:px-3.5 lg:py-2.5 lg:text-left lg:text-sm',
                aba === id ? 'text-acc lg:bg-acc lg:text-white lg:shadow-sm' : 'text-stone-500 hover:text-stone-800 lg:text-stone-700 lg:hover:bg-stone-200/70',
              )}
              aria-current={aba === id ? 'page' : undefined}
            >
              <Icone className="size-5 shrink-0 lg:size-[18px]" />
              <span className="max-w-full truncate">{rotulo}</span>
            </button>
          ))}
        </nav>
        {maisAbas && <div aria-hidden className="pointer-events-none fixed bottom-0 right-0 z-40 h-[4.25rem] w-12 bg-linear-to-l from-white to-transparent lg:hidden" />}

        <main className="min-w-0 pb-24">
          {erro && (
            <div className="flex flex-col items-start gap-3 rounded-xl bg-red-50 p-4">
              <p className="font-semibold text-red-700">{erro}</p>
              {slug && (
                <Botao variante="padrao" onClick={() => abrir(slug)}>
                  Tentar de novo
                </Botao>
              )}
            </div>
          )}
          {!dados && !erro && (
            <div className="grid h-64 place-items-center text-stone-500">
              <Loader2 className="size-6 animate-spin" />
            </div>
          )}
          {dados && slug && (
            <LimiteErro chave={aba}>
              {aba !== 'pedidos' && <h1 className="mb-5 text-2xl font-extrabold">{ABAS.find((a) => a.id === aba)?.rotulo}</h1>}
              {aba === 'loja' && <Loja slug={slug} pizzaria={dados.pizzaria} onChange={(pizzaria) => alterar({ ...dados, pizzaria })} />}
              {aba === 'relatorio' && slug && <Relatorio slug={slug} nome={dados?.pizzaria.nome ?? ''} />}
              {aba === 'pedidos' && slug && (
                <Pedidos slug={slug} cardapio={dados.cardapio} pizzaria={dados.pizzaria} onVerTelegram={() => setTelegramAberta(true)} premium={premium} />
              )}
              {aba === 'entregadores' && slug && <Entregadores slug={slug} />}
              {aba === 'cozinha' && slug && <Cozinha slug={slug} />}
              {aba === 'equipe' && slug && <Equipe slug={slug} />}
              {aba === 'mesas' && slug && <Mesas slug={slug} cardapio={dados.cardapio} pizzaria={dados.pizzaria} />}
              {aba === 'horarios' && (
                <div className="space-y-6">
                  <Horarios pizzaria={dados.pizzaria} onChange={(pizzaria) => alterar({ ...dados, pizzaria })} />
                  <DatasEspeciais pizzaria={dados.pizzaria} onChange={(pizzaria) => alterar({ ...dados, pizzaria })} />
                </div>
              )}
              {aba === 'atendimento' && slug && <Atendimento slug={slug} pizzaria={dados.pizzaria} onChange={(pizzaria) => alterar({ ...dados, pizzaria })} />}
              {aba === 'cardapio' && <CardapioEditor slug={slug} cardapio={dados.cardapio} onChange={(cardapio) => alterar({ ...dados, cardapio })} />}
              {aba === 'publicar' && <Publicar slug={slug} />}
            </LimiteErro>
          )}
        </main>

        {comPrevia && (
          <aside className="hidden xl:block">
            <div className="sticky top-24 h-[calc(100dvh-8rem)]">
              {aba === 'pedidos' && slug ? (
                <PreviaTelegram slug={slug} nome={dados?.pizzaria.nome ?? ''} onFechar={() => setTelegramAberta(false)} />
              ) : (
                <Previa url={previaUrl} carregando={previaCarregando} />
              )}
            </div>
          </aside>
        )}
      </div>

      {previaMovel && (
        <div className="fixed inset-0 z-50 bg-stone-100 p-4 xl:hidden">
          <div className="mx-auto flex h-full max-w-md flex-col">
            <div className="mb-3 flex justify-end">
              <Botao onClick={() => setPreviaMovel(false)}>
                <X className="size-4" /> Fechar prévia
              </Botao>
            </div>
            <div className="min-h-0 flex-1">
              <Previa url={previaUrl} carregando={previaCarregando} />
            </div>
          </div>
        </div>
      )}

      {novaAberta && (
        <NovaPizzaria
          clientes={clientes}
          onFechar={() => setNovaAberta(false)}
          onCriar={async (novo) => {
            setNovaAberta(false)
            await atualizarLista()
            await abrir(novo)
            setAba('loja')
          }}
        />
      )}
    </div>
  )
}

/** Arquivo do app que esta aba carregou (ex.: assets/index-abc.js); vazio no modo de desenvolvimento */
function arquivoCarregado(): string {
  const script = document.querySelector<HTMLScriptElement>('script[type="module"][src*="assets/index-"]')
  return script?.src.match(/assets\/index-[^/]+\.js/)?.[0] ?? ''
}

/**
 * O painel fica aberto o dia todo e não se atualiza sozinho. A cada 5 minutos, e quando a aba volta ao foco,
 * confere se há uma versão publicada mais nova e oferece recarregar. Não recarrega sozinho para não cortar quem está editando.
 */
function AvisoVersaoNova() {
  const [nova, setNova] = useState(false)
  useEffect(() => {
    const atual = arquivoCarregado()
    if (!atual) return
    const conferir = async () => {
      try {
        const html = await fetch(`./?v=${Date.now()}`, { cache: 'no-store' }).then((r) => r.text())
        const publicado = html.match(/assets\/index-[^"']+\.js/)?.[0]
        if (publicado && publicado !== atual) setNova(true)
      } catch {
        /* sem conexão: confere de novo depois */
      }
    }
    const timer = window.setInterval(conferir, 5 * 60 * 1000)
    const aoVoltar = () => document.visibilityState === 'visible' && conferir()
    document.addEventListener('visibilitychange', aoVoltar)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', aoVoltar)
    }
  }, [])
  if (!nova) return null
  return (
    <div role="status" className="fixed inset-x-4 top-3 z-[60] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-stone-900 px-4 py-3 text-sm text-white shadow-xl">
      <span className="font-semibold">Há uma versão nova do painel.</span>
      <Botao variante="primario" onClick={() => window.location.reload()} className="h-9 shrink-0">
        Atualizar
      </Botao>
    </div>
  )
}

export default function App() {
  const [sessao, setSessao] = useState<Sessao | null>(() => lerSessao())

  return (
    <>
      {!sessao ? (
        <Login onEntrou={(s) => setSessao(s)} />
      ) : (
        <Painel
          usuario={sessao.name}
          admin={sessao.isAdmin}
          garcomSlug={sessao.papel === 'garcom' ? sessao.slug : undefined}
          onSair={() => {
            api.sair()
            setSessao(null)
          }}
        />
      )}
      <AvisoVersaoNova />
    </>
  )
}
