import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { AnimatePresence, motion } from 'motion/react'
import { Bike, Check, Copy, Send, Store, Trash2, UtensilsCrossed } from 'lucide-react'
import { Sheet } from '@/components/Sheet'
import { Stepper } from '@/components/Stepper'
import { PopButton } from '@/components/spell/pop-button'
import { useCarrinho } from '@/context/cart'
import { SLUG, pizzaria } from '@/lib/data'
import { guardarNoHistorico, linkPedido, lerHistorico, registrarPedido } from '@/lib/pedidos'
import { pixCopiaECola } from '@/lib/pix'
import { linkWhatsApp, montarMensagem, ROTULO_MODO, type DadosPedido } from '@/lib/whatsapp'
import { brl, cn, popVerde } from '@/lib/utils'
import type { ModoAtendimento } from '@/types'

const CHAVE = `cardapio:${SLUG}:dados`
const ICONE_MODO = { entrega: Bike, retirada: Store, mesa: UtensilsCrossed }

function dadosIniciais(): DadosPedido {
  const base: DadosPedido = {
    modo: pizzaria.pedidos.modos[0] ?? 'retirada',
    nome: '',
    telefone: '',
    endereco: '',
    referencia: '',
    mesa: '',
    pagamento: pizzaria.pedidos.pagamentos[0] ?? '',
    troco: '',
  }
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Partial<DadosPedido> | null
    if (salvo) {
      const modo = salvo.modo && pizzaria.pedidos.modos.includes(salvo.modo) ? salvo.modo : base.modo
      return { ...base, nome: salvo.nome ?? '', telefone: salvo.telefone ?? '', endereco: salvo.endereco ?? '', referencia: salvo.referencia ?? '', modo }
    }
  } catch {
    /* ignora */
  }
  return base
}

function Campo({ rotulo, erro, children }: { rotulo: string; erro?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-bold">{rotulo}</span>
      {children}
      {erro && (
        <motion.span initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-1 block text-xs font-semibold text-red-500">
          {erro}
        </motion.span>
      )}
    </label>
  )
}

const entrada =
  'h-11 w-full rounded-xl border border-line bg-card px-3.5 text-[15px] outline-none placeholder:text-muted-foreground focus:border-brand focus:ring-4 focus:ring-brand-soft'

interface Props {
  aberto: boolean
  onFechar: () => void
}

export function CartSheet({ aberto, onFechar }: Props) {
  const { linhas, subtotal, alterarQtd, remover, limpar } = useCarrinho()
  const { pedidos } = pizzaria
  const [dados, setDados] = useState<DadosPedido>(dadosIniciais)
  const [tentou, setTentou] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [pedidoId, setPedidoId] = useState<string | null>(null)

  useEffect(() => {
    try {
      const { nome, telefone, endereco, referencia, modo } = dados
      localStorage.setItem(CHAVE, JSON.stringify({ nome, telefone, endereco, referencia, modo }))
    } catch {
      /* ignora */
    }
  }, [dados])

  useEffect(() => {
    if (aberto) setEnviado(false)
  }, [aberto])

  const set = <K extends keyof DadosPedido>(k: K, v: DadosPedido[K]) => setDados((d) => ({ ...d, [k]: v }))

  const taxa = dados.modo === 'entrega' ? pedidos.taxaEntrega : 0
  const total = subtotal + taxa
  const abaixoMinimo = dados.modo === 'entrega' && pedidos.pedidoMinimo > 0 && subtotal < pedidos.pedidoMinimo

  const erros: Partial<Record<keyof DadosPedido, string>> = {}
  if (!dados.nome.trim()) erros.nome = 'Informe seu nome'
  if (dados.modo === 'entrega' && !dados.endereco.trim()) erros.endereco = 'Informe o endereço de entrega'
  if (dados.modo === 'mesa' && !dados.mesa.trim()) erros.mesa = 'Informe o número da mesa'
  const temErro = Object.keys(erros).length > 0 || abaixoMinimo

  function enviar() {
    setTentou(true)
    if (temErro || !linhas.length) return
    const id = crypto.randomUUID()
    const msg = montarMensagem(linhas, dados, taxa, total, linkPedido(id))
    window.open(linkWhatsApp(msg), '_blank', 'noopener')
    void registrarPedido(id, linhas, dados, subtotal, taxa, total)
    guardarNoHistorico({ id, criadoEm: new Date().toISOString(), total })
    setPedidoId(id)
    setEnviado(true)
  }

  const historico = linhas.length === 0 && !enviado ? lerHistorico() : []

  // Código Pix com o valor do pedido, recalculado quando o total muda
  const codigoPix = dados.pagamento === 'Pix' && pedidos.chavePix && total > 0 ? pixCopiaECola({ chave: pedidos.chavePix, nome: pizzaria.nome, cidade: 'BRASIL', valor: total }) : ''
  const [qrPix, setQrPix] = useState('')

  useEffect(() => {
    if (!codigoPix) {
      setQrPix('')
      return
    }
    let ativo = true
    QRCode.toDataURL(codigoPix, { margin: 1, width: 220 })
      .then((url) => ativo && setQrPix(url))
      .catch(() => ativo && setQrPix(''))
    return () => {
      ativo = false
    }
  }, [codigoPix])

  async function copiarPix() {
    if (!codigoPix) return
    try {
      await navigator.clipboard.writeText(codigoPix)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      /* ignora */
    }
  }

  function novoPedido() {
    limpar()
    setEnviado(false)
    setPedidoId(null)
    setTentou(false)
    onFechar()
  }

  return (
    <Sheet
      aberto={aberto}
      onFechar={onFechar}
      titulo="Meu pedido"
      className="sm:max-w-xl"
      rodape={
        !enviado && linhas.length > 0 ? (
          <div className="space-y-2.5">
            {tentou && abaixoMinimo && (
              <p className="text-center text-sm font-semibold text-red-500">
                Pedido mínimo para entrega: {brl(pedidos.pedidoMinimo)} (faltam {brl(pedidos.pedidoMinimo - subtotal)})
              </p>
            )}
            <PopButton size="lg" onClick={enviar} className={cn('h-13 w-full gap-2 text-base font-bold', popVerde)}>
              <Send className="size-5" />
              Enviar pedido · {brl(total)}
            </PopButton>
          </div>
        ) : undefined
      }
    >
      <div className="px-5 pb-6 pt-5">
        <h2 className="pr-10 font-display text-3xl font-extrabold">Meu pedido</h2>

        {enviado ? (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="py-12 text-center">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', delay: 0.1, stiffness: 300, damping: 14 }}
              className="mx-auto grid size-20 place-items-center rounded-full bg-ok text-white"
            >
              <Check className="size-10" strokeWidth={3} />
            </motion.div>
            <h3 className="mt-5 font-display text-2xl font-extrabold">Pedido enviado!</h3>
            <p className="mx-auto mt-2 max-w-xs text-muted-foreground">
              Confirme o envio no WhatsApp e aguarde nosso retorno. Se a mensagem não abriu, toque no botão abaixo.
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <PopButton
                size="lg"
                onClick={() => window.open(linkWhatsApp(montarMensagem(linhas, dados, taxa, total, pedidoId ? linkPedido(pedidoId) : undefined)), '_blank', 'noopener')}
                className={cn('h-12', popVerde)}
              >
                Abrir WhatsApp novamente
              </PopButton>
              {pedidoId && (
                <a href={linkPedido(pedidoId)} className="inline-flex h-12 items-center justify-center rounded-xl border border-line bg-card font-bold hover:bg-brand-soft">
                  Acompanhar pedido e pagar
                </a>
              )}
              <button onClick={novoPedido} className="h-11 rounded-xl font-bold text-muted-foreground hover:text-foreground">
                Fazer novo pedido
              </button>
            </div>
          </motion.div>
        ) : linhas.length === 0 ? (
          <div className="py-16 text-center">
            <div className="text-6xl">🛒</div>
            <p className="mt-3 font-bold">Seu carrinho está vazio</p>
            <p className="text-sm text-muted-foreground">Escolha uma pizza no cardápio para começar.</p>
            {historico.length > 0 && (
              <div className="mt-8 text-left">
                <p className="mb-2 text-sm font-bold text-muted-foreground">Seus pedidos neste aparelho</p>
                <ul className="space-y-2">
                  {historico.map((h) => (
                    <li key={h.id}>
                      <a href={linkPedido(h.id)} className="flex items-center justify-between rounded-xl border border-line bg-card px-4 py-3 text-sm hover:bg-brand-soft">
                        <span>{new Date(h.criadoEm).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                        <span className="font-bold tabular-nums">{brl(h.total)}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <>
            <ul className="mt-4 divide-y divide-line">
              <AnimatePresence initial={false}>
                {linhas.map((l) => (
                  <motion.li
                    key={l.id}
                    layout
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0, x: -40 }}
                    className="overflow-hidden"
                  >
                    <div className="flex gap-3 py-3.5">
                      <div className="min-w-0 flex-1">
                        <p className="font-bold leading-tight">{l.nome}</p>
                        {l.variante && <p className="text-[13px] text-muted-foreground">{l.variante}</p>}
                        {l.detalhes.map((d) => (
                          <p key={d} className="text-[13px] text-muted-foreground">• {d}</p>
                        ))}
                        {l.obs && <p className="text-[13px] italic text-muted-foreground">“{l.obs}”</p>}
                        <p className="mt-1 font-extrabold tabular-nums">{brl(l.preco * l.qtd)}</p>
                      </div>
                      <div className="flex flex-col items-end justify-between">
                        <button onClick={() => remover(l.id)} aria-label={`Remover ${l.nome}`} className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-brand-soft hover:text-brand">
                          <Trash2 className="size-4" />
                        </button>
                        <Stepper compacto min={0} valor={l.qtd} onChange={(v) => alterarQtd(l.id, v)} />
                      </div>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>

            {/* tipo de atendimento */}
            <h3 className="mb-2.5 mt-6 font-display text-lg font-extrabold">Como você quer receber?</h3>
            <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${pedidos.modos.length}, minmax(0, 1fr))` }}>
              {pedidos.modos.map((m: ModoAtendimento) => {
                const Icone = ICONE_MODO[m]
                const on = dados.modo === m
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => set('modo', m)}
                    className={cn(
                      'relative flex flex-col items-center gap-1 rounded-2xl border-2 px-2 py-3 text-center text-[13px] font-bold transition-colors',
                      on ? 'border-brand bg-brand-soft text-brand dark:text-foreground' : 'border-line bg-card hover:border-brand/40',
                    )}
                  >
                    <Icone className="size-5" />
                    {ROTULO_MODO[m]}
                  </button>
                )
              })}
            </div>

            {/* dados */}
            <div className="mt-5 grid gap-3">
              <Campo rotulo="Seu nome" erro={tentou ? erros.nome : undefined}>
                <input className={entrada} value={dados.nome} onChange={(e) => set('nome', e.target.value)} placeholder="Como podemos te chamar?" autoComplete="name" />
              </Campo>
              <Campo rotulo="Telefone (opcional)">
                <input className={entrada} value={dados.telefone} onChange={(e) => set('telefone', e.target.value)} placeholder="(00) 00000-0000" inputMode="tel" autoComplete="tel" />
              </Campo>
              {dados.modo === 'entrega' && (
                <>
                  <Campo rotulo="Endereço de entrega" erro={tentou ? erros.endereco : undefined}>
                    <input className={entrada} value={dados.endereco} onChange={(e) => set('endereco', e.target.value)} placeholder="Rua, número, bairro" autoComplete="street-address" />
                  </Campo>
                  <Campo rotulo="Ponto de referência (opcional)">
                    <input className={entrada} value={dados.referencia} onChange={(e) => set('referencia', e.target.value)} placeholder="Ex: próximo à praça" />
                  </Campo>
                </>
              )}
              {dados.modo === 'mesa' && (
                <Campo rotulo="Número da mesa" erro={tentou ? erros.mesa : undefined}>
                  <input className={entrada} value={dados.mesa} onChange={(e) => set('mesa', e.target.value)} placeholder="Ex: 7" inputMode="numeric" />
                </Campo>
              )}
            </div>

            {/* pagamento */}
            <h3 className="mb-2.5 mt-6 font-display text-lg font-extrabold">Pagamento</h3>
            <div className="flex flex-wrap gap-2">
              {pedidos.pagamentos.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => set('pagamento', p)}
                  className={cn(
                    'rounded-full border-2 px-4 py-2 text-sm font-bold transition-colors',
                    dados.pagamento === p ? 'border-brand bg-brand text-white' : 'border-line bg-card hover:border-brand/40',
                  )}
                >
                  {p}
                </button>
              ))}
            </div>
            {dados.pagamento === 'Dinheiro' && (
              <div className="mt-3">
                <Campo rotulo="Troco para quanto? (opcional)">
                  <input className={entrada} value={dados.troco} onChange={(e) => set('troco', e.target.value)} placeholder="Ex: R$ 100,00" inputMode="decimal" />
                </Campo>
              </div>
            )}
            {codigoPix && (
              <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="mt-3 rounded-2xl border border-line bg-card p-3">
                <div className="flex items-center gap-3">
                  {qrPix && <img src={qrPix} alt="QR Code Pix do pedido" className="size-28 shrink-0 rounded-lg bg-white p-1" />}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted-foreground">Pix · valor do pedido</p>
                    <p className="text-xl font-extrabold tabular-nums">{brl(total)}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Escaneie o QR Code ou copie o código no app do seu banco.</p>
                  </div>
                </div>
                <button onClick={copiarPix} className="mt-3 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-brand-soft px-3 text-sm font-bold text-brand dark:text-foreground">
                  {copiado ? <Check className="size-4" /> : <Copy className="size-4" />}
                  {copiado ? 'Código copiado' : 'Copiar código Pix'}
                </button>
              </motion.div>
            )}

            {/* resumo */}
            <dl className="mt-6 space-y-1.5 rounded-2xl bg-brand-soft p-4 text-[15px]">
              <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular-nums">{brl(subtotal)}</dd></div>
              {dados.modo === 'entrega' && (
                <div className="flex justify-between"><dt>Taxa de entrega</dt><dd className="tabular-nums">{taxa > 0 ? brl(taxa) : 'Grátis'}</dd></div>
              )}
              <div className="flex justify-between border-t border-line pt-2 text-lg font-extrabold"><dt>Total</dt><dd className="tabular-nums">{brl(total)}</dd></div>
            </dl>
          </>
        )}
      </div>
    </Sheet>
  )
}
