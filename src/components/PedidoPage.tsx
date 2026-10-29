import { useEffect, useMemo, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { ArrowLeft, Bike, Check, Copy, Loader2, Store, UtensilsCrossed } from 'lucide-react'
import { pizzaria } from '@/lib/data'
import { buscarPedido, informarPagamento, reservarCentavosPix, type PedidoPublico } from '@/lib/pedidos'
import { pixCopiaECola } from '@/lib/pix'
import muvoLogo from '@/assets/muvo-logo.png'
import { brl, cn } from '@/lib/utils'

const ICONE_MODO = { entrega: Bike, retirada: Store, mesa: UtensilsCrossed }

/** Texto do aviso que aparece quando o status do pedido muda */
function textoStatus(p: PedidoPublico): string {
  switch (p.status) {
    case 'recebido':
      return 'Pedido recebido! A pizzaria vai começar o preparo.'
    case 'preparo':
      return 'Seu pedido está em preparo.'
    case 'pronto':
      return p.modo === 'entrega' ? 'Seu pedido está pronto e aguarda o entregador.' : 'Seu pedido está pronto!'
    case 'entrega':
      return 'Saiu para entrega! Chegando em breve.'
    case 'concluido':
      return p.modo === 'entrega' ? 'Pedido entregue. Bom apetite!' : p.modo === 'retirada' ? 'Pedido retirado. Bom apetite!' : 'Pedido servido. Bom apetite!'
    case 'cancelado':
      return 'Seu pedido foi cancelado.'
  }
}

/** Etapas do pedido. A última muda o rótulo conforme o modo de atendimento. */
function etapasDo(modo: PedidoPublico['modo']) {
  const final = modo === 'entrega' ? 'Entregue' : modo === 'retirada' ? 'Retirado' : 'Servido'
  const etapas = [
    { id: 'recebido', rotulo: 'Pedido recebido' },
    { id: 'preparo', rotulo: 'Em preparo' },
    { id: 'pronto', rotulo: 'Pronto' },
    ...(modo === 'entrega' ? [{ id: 'entrega', rotulo: 'Saiu para entrega' }] : []),
    { id: 'concluido', rotulo: final },
  ]
  return etapas
}

/** Página do pedido: acompanhamento e pagamento Pix. Abre pelo link ?pedido=<id>. */
export function PedidoPage({ id }: { id: string }) {
  const [pedido, setPedido] = useState<PedidoPublico | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const statusAnterior = useRef<string | null>(null)

  // Mostra o aviso quando o status muda (não no primeiro carregamento)
  useEffect(() => {
    if (!pedido) return
    const anterior = statusAnterior.current
    statusAnterior.current = pedido.status
    if (anterior === null || anterior === pedido.status) return
    setAviso(textoStatus(pedido))
    navigator.vibrate?.(200)
  }, [pedido])

  useEffect(() => {
    if (!aviso) return
    const fechar = window.setTimeout(() => setAviso(null), 10000)
    return () => window.clearTimeout(fechar)
  }, [aviso])
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'nao-encontrado'>('carregando')
  const [copiado, setCopiado] = useState(false)
  const [informando, setInformando] = useState(false)
  const [qr, setQr] = useState('')

  useEffect(() => {
    let ativo = true
    let tentativas = 0

    // Um pedido recém-enviado pode demorar alguns segundos para ser gravado
    async function carregar() {
      const p = await buscarPedido(id)
      if (!ativo) return
      if (p) {
        setPedido(p)
        setEstado('ok')
      } else if (tentativas < 3) {
        tentativas += 1
        window.setTimeout(carregar, 2500)
      } else {
        setEstado('nao-encontrado')
      }
    }
    carregar()

    const timer = window.setInterval(() => {
      buscarPedido(id).then((p) => {
        if (ativo && p) setPedido(p)
      })
    }, 15000)
    return () => {
      ativo = false
      window.clearInterval(timer)
    }
  }, [id])

  // Pedido Pix sem centavos reservados: reserva agora (idempotente) e recarrega
  const precisaCentavos = !!pedido && pedido.pagamento === 'Pix' && pedido.status !== 'cancelado' && pedido.pagamento_status !== 'pago' && pedido.centavos_pix === null
  useEffect(() => {
    if (!precisaCentavos) return
    let ativo = true
    reservarCentavosPix(id).then(async () => {
      const atual = await buscarPedido(id)
      if (ativo && atual) setPedido(atual)
    })
    return () => {
      ativo = false
    }
  }, [id, precisaCentavos])

  // Valor exato do Pix: total mais os centavos que identificam o pedido
  const chave = pizzaria.pedidos.chavePix
  const valorPix = pedido ? Number(pedido.total) + (pedido.centavos_pix ?? 0) / 100 : 0
  const codigoPix = useMemo(() => {
    if (!pedido || pedido.pagamento !== 'Pix' || pedido.status === 'cancelado' || !chave || pedido.centavos_pix === null) return ''
    return pixCopiaECola({ chave, nome: pizzaria.nome, cidade: 'BRASIL', valor: valorPix })
  }, [pedido, chave, valorPix])

  useEffect(() => {
    if (!codigoPix) {
      setQr('')
      return
    }
    let ativo = true
    QRCode.toDataURL(codigoPix, { margin: 1, width: 220 })
      .then((url) => ativo && setQr(url))
      .catch(() => ativo && setQr(''))
    return () => {
      ativo = false
    }
  }, [codigoPix])

  async function copiarPix() {
    if (!codigoPix) return
    try {
      await navigator.clipboard.writeText(codigoPix)
      setCopiado(true)
      window.setTimeout(() => setCopiado(false), 2000)
    } catch {
      /* ignora */
    }
  }

  async function jaPaguei() {
    if (!pedido) return
    setInformando(true)
    await informarPagamento(id)
    const atual = await buscarPedido(id)
    if (atual) setPedido(atual)
    setInformando(false)
  }

  const voltar = (() => {
    const url = new URL(window.location.href)
    url.searchParams.delete('pedido')
    return url.toString()
  })()

  return (
    <div className="mx-auto min-h-dvh max-w-md px-5 pb-10 pt-6">
      {aviso && (
        <div role="status" className="fixed inset-x-4 top-4 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-brand px-4 py-3 text-sm font-bold text-white shadow-xl">
          <span>{aviso}</span>
          <button type="button" aria-label="Fechar aviso" onClick={() => setAviso(null)} className="shrink-0 rounded-lg px-2 py-1 hover:bg-white/15">
            ×
          </button>
        </div>
      )}
      <a href={voltar} className="inline-flex items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Voltar ao cardápio
      </a>

      {estado === 'carregando' && (
        <p className="mt-10 flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Carregando seu pedido…
        </p>
      )}

      {estado === 'nao-encontrado' && (
        <div className="mt-10 text-center">
          <p className="font-bold">Não encontramos este pedido.</p>
          <p className="mt-1 text-sm text-muted-foreground">Confira o link ou faça um novo pedido pelo cardápio.</p>
        </div>
      )}

      {pedido && (
        <>
          <p className="mt-6 text-sm text-muted-foreground">{pizzaria.nome}</p>
          <h1 className="font-display text-3xl font-extrabold">Pedido #{pedido.numero}</h1>

          {pedido.status === 'cancelado' ? (
            <p className="mt-4 rounded-2xl bg-line px-4 py-3 font-bold">Este pedido foi cancelado.</p>
          ) : (
            <ol className="mt-5 space-y-3">
              {etapasDo(pedido.modo).map((etapa, idx, lista) => {
                const atual = lista.findIndex((e) => e.id === pedido.status)
                const feita = idx <= atual
                return (
                  <li key={etapa.id} className="flex items-center gap-3">
                    <span className={cn('grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold', feita ? 'bg-ok text-white' : 'bg-line text-muted-foreground')}>
                      {feita ? <Check className="size-4" strokeWidth={3} /> : idx + 1}
                    </span>
                    <span className={cn(feita ? 'font-bold' : 'text-muted-foreground')}>{etapa.rotulo}</span>
                  </li>
                )
              })}
            </ol>
          )}

          {pedido.pagamento === 'Pix' && pedido.status !== 'cancelado' && (
            <section className="mt-7 rounded-2xl border border-line bg-card p-4">
              {pedido.pagamento_status === 'pago' ? (
                <p className="flex items-center gap-2 font-bold text-ok">
                  <Check className="size-5" strokeWidth={3} /> Pagamento recebido. Obrigado!
                </p>
              ) : codigoPix ? (
                <>
                  <div className="flex items-center gap-4">
                    {qr && <img src={qr} alt="QR Code Pix do pedido" className="size-32 shrink-0 rounded-lg bg-white p-1" />}
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">Pix · valor do pedido</p>
                      <p className="text-2xl font-extrabold tabular-nums">{brl(valorPix)}</p>
                      <p className="mt-1 text-xs text-muted-foreground">Pague exatamente este valor, com os centavos. Eles identificam o seu pedido.</p>
                    </div>
                  </div>
                  <button onClick={copiarPix} className="mt-4 inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-brand-soft font-bold text-brand dark:text-foreground">
                    {copiado ? <Check className="size-4" /> : <Copy className="size-4" />}
                    {copiado ? 'Código copiado' : 'Copiar código Pix'}
                  </button>
                  {pedido.pagamento_status === 'informado' ? (
                    <p className="mt-3 text-center text-sm font-semibold text-muted-foreground">
                      Recebemos o seu aviso. A pizzaria confirma o pagamento em instantes.
                    </p>
                  ) : (
                    <button onClick={jaPaguei} disabled={informando} className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-line font-bold hover:bg-brand-soft disabled:opacity-60">
                      {informando && <Loader2 className="size-4 animate-spin" />}
                      Já paguei este Pix
                    </button>
                  )}
                </>
              ) : precisaCentavos ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" /> Preparando o código Pix…
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">Pix indisponível para este pedido. Combine a forma de pagamento com a pizzaria.</p>
              )}
            </section>
          )}

          {pedido.pagamento !== 'Pix' && (
            <p className="mt-6 text-sm text-muted-foreground">
              Pagamento: <span className="font-semibold text-foreground">{pedido.pagamento}</span>
            </p>
          )}

          <section className="mt-7 rounded-2xl border border-line bg-card p-4">
            <p className="mb-3 flex items-center gap-2 text-sm font-bold">
              {(() => {
                const Icone = ICONE_MODO[pedido.modo]
                return <Icone className="size-4 text-brand" />
              })()}
              {pedido.modo === 'entrega' ? 'Entrega' : pedido.modo === 'retirada' ? 'Retirada no balcão' : 'Consumo no local'}
            </p>
            <ul className="divide-y divide-line text-sm">
              {pedido.itens.map((i, idx) => (
                <li key={idx} className="py-2">
                  <p className="font-semibold">
                    {i.qtd}× {i.nome}
                    {i.variante ? ` (${i.variante})` : ''}
                  </p>
                  {i.detalhes.length > 0 && <p className="text-xs text-muted-foreground">{i.detalhes.join(' · ')}</p>}
                </li>
              ))}
            </ul>
            <div className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="tabular-nums">{brl(Number(pedido.subtotal))}</span>
              </div>
              {pedido.modo === 'entrega' && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Taxa de entrega</span>
                  <span className="tabular-nums">{Number(pedido.taxa) > 0 ? brl(Number(pedido.taxa)) : 'Grátis'}</span>
                </div>
              )}
              <div className="flex justify-between font-extrabold">
                <span>Total</span>
                <span className="tabular-nums">{brl(Number(pedido.total))}</span>
              </div>
            </div>
          </section>
        </>
      )}

      <footer className="mt-10 flex items-center justify-center gap-2 text-xs text-muted-foreground">
        Cardápio digital por
        <span className="grid size-6 place-items-center rounded-md bg-white p-0.5">
          <img src={muvoLogo} alt="Muvo" className="size-full object-contain" />
        </span>
        <span className="font-bold text-foreground">Muvo</span>
      </footer>
    </div>
  )
}
