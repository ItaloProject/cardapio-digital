import { useCallback, useEffect, useState } from 'react'
import { Loader2, Send, Trash2 } from 'lucide-react'
import { api, type Destino } from '../api'
import { Botao, Cartao } from '../ui'

/** Conecta o Telegram do dono para receber um aviso a cada pedido novo */
export function TelegramAlertas({ slug }: { slug: string }) {
  const [destinos, setDestinos] = useState<Destino[]>([])
  const [link, setLink] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    try {
      setDestinos(await api.telegramDestinos(slug))
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível carregar')
    }
  }, [slug])

  useEffect(() => {
    setLink('')
    carregar()
  }, [carregar])

  async function gerarLink() {
    setOcupado(true)
    setErro('')
    try {
      setLink(await api.telegramCodigo(slug))
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível gerar o link')
    } finally {
      setOcupado(false)
    }
  }

  async function remover(id: string) {
    setErro('')
    try {
      await api.telegramRemover(slug, id)
      await carregar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível remover')
    }
  }

  return (
    <Cartao titulo="Alertas no Telegram" descricao="Cada pedido novo manda uma mensagem para os chats conectados. É gratuito e não depende do WhatsApp.">
      {destinos.length === 0 ? (
        <p className="mb-4 text-sm text-stone-500">Nenhum chat conectado ainda.</p>
      ) : (
        <ul className="mb-4 divide-y divide-stone-100">
          {destinos.map((d) => (
            <li key={d.id} className="flex items-center justify-between py-2 text-sm">
              <span className="font-semibold">{d.nome || 'Chat conectado'}</span>
              <button onClick={() => remover(d.id)} aria-label="Remover chat" className="rounded-lg p-1.5 text-stone-500 hover:bg-red-50 hover:text-red-600">
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {link ? (
        <div className="space-y-2">
          <p className="text-sm text-stone-600">Abra o link no celular do dono e toque em Iniciar. O link vale 15 minutos e só funciona uma vez.</p>
          <a href={link} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-lg bg-acc px-4 text-sm font-bold text-white">
            <Send className="size-4" /> Abrir no Telegram
          </a>
        </div>
      ) : (
        <Botao onClick={gerarLink} disabled={ocupado}>
          {ocupado && <Loader2 className="size-4 animate-spin" />}
          Conectar Telegram
        </Botao>
      )}

      {erro && <p className="mt-3 text-sm font-semibold text-red-600">{erro}</p>}
    </Cartao>
  )
}
