import { Banknote, Bike, FileUp, Receipt, Store, UtensilsCrossed, Wallet } from 'lucide-react'
import type { Pedido } from '../api'
import { resumoDoDia } from '../resumo'
import { Botao, Cartao, cn } from '../ui'

const moeda = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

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

/** Números do dia da pizzaria, no topo da aba Pedidos */
export function ResumoDia({ pedidos, agora, onConferirExtrato }: { pedidos: Pedido[]; agora: Date; onConferirExtrato: () => void }) {
  const r = resumoDoDia(pedidos, agora)
  const semVendas = r.pedidos === 0

  return (
    <Cartao
      titulo="Resumo de hoje"
      descricao={semVendas ? 'Nenhum pedido válido hoje até agora.' : `${r.pedidos} pedido(s) · ${r.cancelados} cancelado(s)`}
      acao={
        <Botao onClick={onConferirExtrato}>
          <FileUp className="size-4" /> Conferir extrato
        </Botao>
      }
    >
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador rotulo="Vendido" valor={moeda(r.valorVendido)} detalhe={semVendas ? undefined : `Ticket médio ${moeda(r.ticketMedio)}`} icone={Receipt} />
        <Indicador
          rotulo="Pix a confirmar"
          valor={moeda(r.pixAguardando.valor)}
          detalhe={`${r.pixAguardando.quantidade} pedido(s) aguardando o extrato`}
          icone={Wallet}
          destaque={r.pixAguardando.quantidade > 0}
        />
        <Indicador rotulo="Pix confirmado" valor={moeda(r.pixRecebido.valor)} detalhe={`${r.pixRecebido.quantidade} pagamento(s) hoje`} icone={Banknote} />
        <Indicador
          rotulo="Pedidos"
          valor={`${r.pedidos}`}
          detalhe={`${r.porModo.entrega} entrega · ${r.porModo.retirada} retirada · ${r.porModo.mesa} mesa`}
          icone={r.porModo.entrega >= r.porModo.retirada + r.porModo.mesa ? Bike : r.porModo.retirada >= r.porModo.mesa ? Store : UtensilsCrossed}
        />
      </div>
    </Cartao>
  )
}
