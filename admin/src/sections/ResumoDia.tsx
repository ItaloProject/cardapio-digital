import { useState } from 'react'
import { Banknote, Bike, ChevronDown, FileUp, Receipt, Store, UtensilsCrossed, Wallet } from 'lucide-react'
import type { Pedido } from '../api'
import { resumoDoDia } from '../resumo'
import { Botao, Cartao, cn } from '../ui'
import { moeda } from '../format'

function Indicador({ rotulo, valor, detalhe, icone: Icone, destaque }: { rotulo: string; valor: string; detalhe?: string; icone: typeof Bike; destaque?: boolean }) {
  return (
    <div className={cn('rounded-2xl border p-4', destaque ? 'border-amber-300 bg-amber-50' : 'border-stone-200 bg-white')}>
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-stone-500">
        <Icone className="size-4" /> {rotulo}
      </div>
      <p className="mt-2 text-2xl font-extrabold tabular-nums">{valor}</p>
      {detalhe && <p className="mt-0.5 text-xs text-stone-500">{detalhe}</p>}
    </div>
  )
}

/** Resumo do dia recolhido: uma faixa com o essencial; os detalhes abrem ao tocar */
export function ResumoDia({ pedidos, agora, onConferirExtrato, premium = true }: { pedidos: Pedido[]; agora: Date; onConferirExtrato: () => void; premium?: boolean }) {
  const [aberto, setAberto] = useState(false)
  const r = resumoDoDia(pedidos, agora)

  return (
    <Cartao compacto>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
          <p>
            <strong className="text-lg font-extrabold tabular-nums">{moeda(r.valorVendido)}</strong>{' '}
            <span className="text-stone-500">
              vendidos hoje · {r.finalizados} pedido(s)
              {r.emAndamento > 0 && ` · ${r.emAndamento} em andamento`}
            </span>
          </p>
          {premium && (
            <p className={cn(r.pixAguardando.quantidade > 0 && 'font-bold text-amber-800')}>
              Pix a confirmar <strong className="tabular-nums">{moeda(r.pixAguardando.valor)}</strong>
              <span className="text-stone-500"> ({r.pixAguardando.quantidade})</span>
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Botao variante="fantasma" onClick={() => setAberto((v) => !v)} aria-expanded={aberto}>
            Detalhes <ChevronDown className={cn('size-4 transition', aberto && 'rotate-180')} />
          </Botao>
          {premium && (
            <Botao onClick={onConferirExtrato}>
              <FileUp className="size-4" /> Conferir extrato
            </Botao>
          )}
        </div>
      </div>

      {aberto && (
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Indicador rotulo="Vendido" valor={moeda(r.valorVendido)} detalhe={r.finalizados > 0 ? `Ticket médio ${moeda(r.ticketMedio)}` : 'Só pedidos finalizados'} icone={Receipt} />
          {premium && (
            <>
              <Indicador
                rotulo="Pix a confirmar"
                valor={moeda(r.pixAguardando.valor)}
                detalhe={`${r.pixAguardando.quantidade} pedido(s) aguardando o extrato`}
                icone={Wallet}
                destaque={r.pixAguardando.quantidade > 0}
              />
              <Indicador rotulo="Pix confirmado" valor={moeda(r.pixRecebido.valor)} detalhe={`${r.pixRecebido.quantidade} pagamento(s) hoje`} icone={Banknote} />
            </>
          )}
          <Indicador
            rotulo="Pedidos"
            valor={`${r.pedidos}`}
            detalhe={`${r.emAndamento} em andamento · ${r.cancelados} cancelado(s) · ${r.porModo.entrega} entrega · ${r.porModo.retirada} retirada · ${r.porModo.mesa} mesa`}
            icone={r.porModo.entrega >= r.porModo.retirada + r.porModo.mesa ? Bike : r.porModo.retirada >= r.porModo.mesa ? Store : UtensilsCrossed}
          />
        </div>
      )}
    </Cartao>
  )
}
