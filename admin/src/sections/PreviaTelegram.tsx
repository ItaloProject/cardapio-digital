import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowDown } from 'lucide-react'
import { api, type Pedido } from '../api'

const INTERVALO_MS = 20000
const PAINEL = 'painel-cardapio.pages.dev'
/** Distância do fim, em pixels, para considerar que a pessoa está lendo as mensagens antigas */
const LIMITE_FUNDO = 80

const moeda = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })

/** Monta as linhas do alerta com o mesmo conteúdo que o bot envia no Telegram */
function linhasDoAlerta(p: Pedido, nome: string): string[] {
  const total = Number(p.total)
  const linhas: string[] = []
  const modo = p.modo === 'entrega' ? '🛵 Entrega' : p.modo === 'retirada' ? '🏪 Retirada' : `🍽 Mesa ${p.cliente.mesa ?? ''}`.trim()

  linhas.push(`🍕 Novo pedido #${p.numero} · ${nome}`)
  linhas.push(`${modo} · ${hora(p.criado_em)}`)
  linhas.push('')

  if (p.cliente.nome) linhas.push(`👤 ${p.cliente.nome}${p.cliente.telefone ? ` · ${p.cliente.telefone}` : ''}`)
  if (p.modo === 'entrega' && p.cliente.endereco) {
    linhas.push(`📍 ${p.cliente.endereco}`)
    if (p.cliente.referencia) linhas.push(`   Ref.: ${p.cliente.referencia}`)
  }
  if (p.cliente.nome || (p.modo === 'entrega' && p.cliente.endereco)) linhas.push('')

  for (const i of p.itens) {
    linhas.push(`🧾 ${i.qtd}× ${i.nome}${i.variante ? ` (${i.variante})` : ''}`)
    if (i.obs) linhas.push(`   Obs.: ${i.obs}`)
  }
  linhas.push('')

  linhas.push(`Total: ${moeda(total)} (${p.pagamento})`)
  if (p.pagamento === 'Dinheiro' && p.troco) linhas.push(`Troco para ${p.troco}`)
  if (p.pagamento === 'Pix' && p.centavos_pix !== null) {
    const esperado = Math.round(total * 100 + p.centavos_pix) / 100
    linhas.push(`💰 Pix esperado: ${moeda(esperado)}. Confira no extrato.`)
  }
  linhas.push('')
  linhas.push(`👉 Atender: ${PAINEL}`)
  return linhas
}

/** Aplica a mesma formatação do alerta real: título, total e Pix esperado em negrito, link do painel colorido */
function destacar(linha: string, indice: number) {
  if (indice === 0) return <b>{linha}</b>
  const total = linha.match(/^(Total: )(R\$ [\d.,]+)(.*)$/)
  if (total) {
    return (
      <>
        {total[1]}
        <b>{total[2]}</b>
        {total[3]}
      </>
    )
  }
  const pix = linha.match(/^(💰 Pix esperado: )(R\$ [\d.,]+)(.*)$/)
  if (pix) {
    return (
      <>
        {pix[1]}
        <b>{pix[2]}</b>
        {pix[3]}
      </>
    )
  }
  if (linha.includes(PAINEL)) {
    const [antes, depois] = linha.split(PAINEL)
    return (
      <>
        {antes}
        <span className="text-[#6ab3f3] underline">{PAINEL}</span>
        {depois}
      </>
    )
  }
  return linha
}

/** Mostra, como num chat do Telegram, os alertas que o bot enviou para os pedidos mais recentes */
export function PreviaTelegram({ slug, nome, onFechar }: { slug: string; nome: string; onFechar?: () => void }) {
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [erro, setErro] = useState('')
  const [longe, setLonge] = useState(false)
  const conversa = useRef<HTMLDivElement>(null)

  const carregar = useCallback(async () => {
    try {
      const lista = await api.pedidos(slug)
      // A API devolve do mais novo para o mais antigo; no chat, o mais novo fica embaixo
      setPedidos(lista.slice(0, 6).reverse())
      setErro('')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível carregar os pedidos')
    }
  }, [slug])

  useEffect(() => {
    carregar()
    const timer = window.setInterval(carregar, INTERVALO_MS)
    return () => window.clearInterval(timer)
  }, [carregar])

  // Desce para a última mensagem, a não ser que a pessoa esteja lendo as anteriores
  useEffect(() => {
    const area = conversa.current
    if (area && !longe) area.scrollTop = area.scrollHeight
  }, [pedidos, longe])

  function aoRolar() {
    const area = conversa.current
    if (!area) return
    setLonge(area.scrollHeight - area.scrollTop - area.clientHeight > LIMITE_FUNDO)
  }

  function irParaFim() {
    const area = conversa.current
    if (area) area.scrollTo({ top: area.scrollHeight, behavior: 'smooth' })
    setLonge(false)
  }

  return (
    <div className="relative flex h-full flex-col overflow-hidden rounded-[2rem] border-8 border-stone-800 bg-[#17212b] text-white shadow-xl">
      <header className="flex items-center gap-3 bg-[#242f3d] px-4 py-3">
        <span className="grid size-10 place-items-center rounded-full bg-[#3390ec] font-bold">M</span>
        <div className="min-w-0">
          <p className="truncate font-bold">muvo_pedidos_cardapio_bot</p>
          <p className="text-xs text-stone-400">bot</p>
        </div>
        {onFechar && (
          <button type="button" onClick={onFechar} aria-label="Fechar prévia" className="ml-auto grid size-8 place-items-center rounded-full text-stone-300 hover:bg-white/10">
            ✕
          </button>
        )}
      </header>

      <div ref={conversa} onScroll={aoRolar} className="flex-1 space-y-3 overflow-y-auto p-4">
        {erro && <p className="text-center text-sm text-red-300">{erro}</p>}
        {!erro && pedidos.length === 0 && (
          <p className="pt-10 text-center text-sm text-stone-400">Nenhum pedido ainda. Os alertas aparecem aqui, como chegam no Telegram.</p>
        )}
        {pedidos.map((p) => (
          <div key={p.id} className="max-w-[92%] rounded-2xl rounded-tl-sm bg-[#182533] px-3 py-2 text-sm leading-relaxed">
            {linhasDoAlerta(p, nome).map((linha, i) => (
              <div key={i} className="min-h-[1em]">
                {destacar(linha, i)}
              </div>
            ))}
            <p className="mt-1 text-right text-[11px] text-stone-400">{hora(p.criado_em)}</p>
          </div>
        ))}
      </div>

      {longe && (
        <button
          onClick={irParaFim}
          className="absolute bottom-6 right-6 grid size-10 place-items-center rounded-full bg-[#3390ec] shadow-lg transition active:scale-95"
          aria-label="Ir para a última mensagem"
        >
          <ArrowDown className="size-5" />
        </button>
      )}
    </div>
  )
}
