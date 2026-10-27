import { useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
import type { ModoAtendimento, Pizzaria } from '@/types'
import { Botao, Campo, Cartao, Chave, Numero, Texto, cn, entrada } from '../ui'
import { TelegramAlertas } from './TelegramAlertas'

const MODOS: { id: ModoAtendimento; rotulo: string; dica: string }[] = [
  { id: 'entrega', rotulo: 'Entrega', dica: 'Cliente informa o endereço' },
  { id: 'retirada', rotulo: 'Retirada no balcão', dica: 'Cliente busca na loja' },
  { id: 'mesa', rotulo: 'Consumo no local', dica: 'Cliente informa a mesa' },
]
const SUGESTOES = ['Pix', 'Dinheiro', 'Cartão de crédito', 'Cartão de débito', 'Vale-refeição']

interface Props {
  slug: string
  pizzaria: Pizzaria
  onChange: (p: Pizzaria) => void
}

export function Atendimento({ slug, pizzaria: p, onChange }: Props) {
  const ped = p.pedidos
  const set = (parcial: Partial<Pizzaria['pedidos']>) => onChange({ ...p, pedidos: { ...ped, ...parcial } })
  const [novo, setNovo] = useState('')
  const [mostrarOutra, setMostrarOutra] = useState(false)
  const outras = ped.pagamentos.filter((f) => !SUGESTOES.includes(f))

  // Avisos do que falta para o cardápio funcionar direito. Não impedem de salvar.
  const avisos: string[] = []
  if (ped.pagamentos.length === 0) avisos.push('Escolha pelo menos uma forma de pagamento.')
  if (ped.pagamentos.includes('Pix') && !(ped.chavePix ?? '').trim()) avisos.push('Pix está ativo, mas falta a chave Pix. Sem ela, o cliente não consegue pagar por Pix.')
  if (ped.pedidoMinimo > 0 && !ped.modos.includes('entrega')) avisos.push('O pedido mínimo só vale para entrega, e a entrega está desligada.')
  if (ped.modos.includes('entrega') && !ped.tempoEntrega.trim()) avisos.push('Informe o tempo de entrega.')

  const alternarPagamento = (f: string) => {
    const pagamentos = ped.pagamentos.includes(f) ? ped.pagamentos.filter((x) => x !== f) : [...ped.pagamentos, f]
    set({ pagamentos })
  }

  const alternarModo = (m: ModoAtendimento) => {
    const modos = ped.modos.includes(m) ? ped.modos.filter((x) => x !== m) : [...ped.modos, m]
    set({ modos })
  }
  const addPagamento = (nome: string) => {
    const n = nome.trim()
    if (n && !ped.pagamentos.includes(n)) set({ pagamentos: [...ped.pagamentos, n] })
    setNovo('')
  }

  return (
    <div className="space-y-5">
      <Cartao>
        <Chave
          ligado={ped.ativo}
          onChange={(v) => set({ ativo: v })}
          rotulo="Receber pedidos pelo cardápio"
          dica="Desligado = cardápio só para consulta (sem carrinho). Bom para QR Code de mesa."
        />
      </Cartao>

      {ped.ativo && avisos.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
          <p>Confira antes de atender pedidos:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {avisos.map((aviso) => (
              <li key={aviso}>{aviso}</li>
            ))}
          </ul>
        </div>
      )}

      <div className={cn('grid gap-5 transition lg:grid-cols-2', !ped.ativo && 'pointer-events-none opacity-40')}>
        <Cartao titulo="Como o cliente recebe" descricao="Marque o que a pizzaria atende.">
          <div className="grid gap-2 sm:grid-cols-3">
            {MODOS.map((m) => {
              const on = ped.modos.includes(m.id)
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => alternarModo(m.id)}
                  className={cn('rounded-xl border-2 p-3 text-left transition', on ? 'border-acc bg-acc-soft' : 'border-stone-200 hover:border-stone-300')}
                >
                  <span className="block text-sm font-bold">{m.rotulo}</span>
                  <span className="block text-xs text-stone-500">{m.dica}</span>
                </button>
              )
            })}
          </div>
          {ped.modos.length === 0 && <p className="mt-2 text-sm font-semibold text-red-600">Marque pelo menos uma opção.</p>}
        </Cartao>

        <Cartao titulo="Entrega e prazos">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Taxa de entrega" dica="0 = entrega grátis">
              <Numero prefixo="R$" valor={ped.taxaEntrega} onChange={(v) => set({ taxaEntrega: v ?? 0 })} />
            </Campo>
            <Campo rotulo="Pedido mínimo (entrega)" dica="0 = sem mínimo">
              <Numero prefixo="R$" valor={ped.pedidoMinimo} onChange={(v) => set({ pedidoMinimo: v ?? 0 })} />
            </Campo>
            <Campo rotulo="Tempo de entrega">
              <Texto valor={ped.tempoEntrega} onChange={(v) => set({ tempoEntrega: v })} placeholder="40-60 min" />
            </Campo>
            <Campo rotulo="Tempo de retirada">
              <Texto valor={ped.tempoRetirada} onChange={(v) => set({ tempoRetirada: v })} placeholder="25-35 min" />
            </Campo>
          </div>
        </Cartao>

        <Cartao titulo="Formas de pagamento">
          <div className="grid gap-2 sm:grid-cols-3">
            {SUGESTOES.map((f) => {
              const on = ped.pagamentos.includes(f)
              return (
                <button
                  key={f}
                  type="button"
                  aria-pressed={on}
                  onClick={() => alternarPagamento(f)}
                  className={cn('flex items-center justify-between rounded-xl border-2 px-3 py-2.5 text-left text-sm font-bold transition', on ? 'border-acc bg-acc-soft' : 'border-stone-200 hover:border-stone-300')}
                >
                  {f}
                  {on && <Check className="size-4 text-acc" />}
                </button>
              )
            })}
          </div>

          {outras.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {outras.map((f) => (
                <span key={f} className="inline-flex items-center gap-1 rounded-full bg-stone-100 py-1.5 pl-3.5 pr-1.5 text-sm font-bold">
                  {f}
                  <button type="button" aria-label={`Remover ${f}`} onClick={() => alternarPagamento(f)} className="grid size-5 place-items-center rounded-full hover:bg-stone-300">
                    <X className="size-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {mostrarOutra ? (
            <form
              className="mt-3 flex max-w-sm gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                addPagamento(novo)
                setMostrarOutra(false)
              }}
            >
              <input autoFocus value={novo} onChange={(e) => setNovo(e.target.value)} placeholder="Ex.: PIX parcelado, Crypto…" className={entrada} />
              <Botao type="submit">
                <Plus className="size-4" />
              </Botao>
            </form>
          ) : (
            <button type="button" onClick={() => setMostrarOutra(true)} className="mt-3 text-sm font-bold text-stone-600 hover:text-acc">
              + Outra forma de pagamento
            </button>
          )}
          <div className="mt-5 max-w-sm">
            <Campo rotulo="Chave Pix" dica="Mostrada ao cliente quando ele escolhe Pix (com botão de copiar).">
              <Texto valor={ped.chavePix ?? ''} onChange={(v) => set({ chavePix: v })} placeholder="CPF, CNPJ, e-mail ou telefone" />
            </Campo>
          </div>
        </Cartao>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Cartao titulo="Alerta por WhatsApp" descricao="Um aviso a cada pedido novo, em um número que você escolhe.">
          <Campo rotulo="Número para o alerta" dica="Com 55 e DDD, só números.">
            <Texto valor={ped.avisoWhatsapp ?? ''} onChange={(v) => set({ avisoWhatsapp: v.replace(/\D/g, '') })} placeholder="5511999999999" type="tel" />
          </Campo>
        </Cartao>
        <TelegramAlertas slug={slug} />
      </div>
    </div>
  )
}
