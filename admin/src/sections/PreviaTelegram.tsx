import { useCallback, useEffect, useState } from 'react'
import { api, type Pedido } from '../api'

const INTERVALO_MS = 20000
const PAINEL = 'painel-cardapio.pages.dev'

const moeda = (valor: string | number) => Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** Mostra, como num chat do Telegram, os alertas que o bot enviou para os pedidos mais recentes */
export function PreviaTelegram({ slug }: { slug: string }) {
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    try {
      const lista = await api.pedidos(slug)
      // A API devolve do mais novo para o mais antigo; no chat, o mais novo fica embaixo
      setPedidos(lista.slice(0, 8).reverse())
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

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-[2rem] border-8 border-stone-800 bg-[#17212b] text-white shadow-xl">
      <header className="flex items-center gap-3 bg-[#242f3d] px-4 py-3">
        <span className="grid size-10 place-items-center rounded-full bg-[#3390ec] font-bold">M</span>
        <div className="min-w-0">
          <p className="truncate font-bold">muvo_pedidos_cardapio_bot</p>
          <p className="text-xs text-stone-400">bot</p>
        </div>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {erro && <p className="text-center text-sm text-red-300">{erro}</p>}
        {!erro && pedidos.length === 0 && (
          <p className="pt-10 text-center text-sm text-stone-400">Nenhum pedido ainda. Os alertas aparecem aqui, como chegam no Telegram.</p>
        )}
        {pedidos.map((p) => (
          <div key={p.id} className="max-w-[92%] rounded-2xl rounded-tl-sm bg-[#182533] px-3 py-2 text-sm">
            <p>
              Novo pedido #{p.numero} · {moeda(p.total)} ({p.pagamento}). Acesse o painel para atender: {PAINEL}
            </p>
            <p className="mt-1 text-right text-[11px] text-stone-400">{hora(p.criado_em)}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
