import { useState } from 'react'
import { Check, Copy, ExternalLink } from 'lucide-react'
import { api } from '../api'
import { Botao, Cartao } from '../ui'

/** No modo online, as alterações já valem na hora: esta aba só entrega o link do cardápio. */
export function Publicar({ slug }: { slug: string }) {
  const url = api.urlPublica(slug)
  const [copiado, setCopiado] = useState(false)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(url)
      setCopiado(true)
      window.setTimeout(() => setCopiado(false), 2000)
    } catch {
      /* sem permissão de área de transferência: o link continua visível */
    }
  }

  return (
    <div className="space-y-5">
      <Cartao titulo="Link do cardápio" descricao="As alterações já aparecem no cardápio assim que você salva. Não é preciso publicar de novo.">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <code className="min-w-0 flex-1 truncate rounded-lg bg-stone-100 px-3 py-2.5 text-sm">{url}</code>
          <div className="flex gap-2">
            <Botao onClick={copiar}>
              {copiado ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copiado ? 'Copiado' : 'Copiar'}
            </Botao>
            <a href={url} target="_blank" rel="noreferrer">
              <Botao variante="primario">
                <ExternalLink className="size-4" /> Abrir
              </Botao>
            </a>
          </div>
        </div>
      </Cartao>
      <Cartao titulo="QR Code" descricao="Em breve: gerar o QR Code desta pizzaria para imprimir nas mesas e embalagens.">
        <p className="text-sm text-stone-500">Por enquanto, use o link acima para gerar o código com qualquer aplicativo de QR Code.</p>
      </Cartao>
    </div>
  )
}
