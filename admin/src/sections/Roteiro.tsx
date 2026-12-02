import { useState } from 'react'
import { Printer, X } from 'lucide-react'
import type { Entregador, Pedido } from '../api'
import { moeda } from '../format'
import { AVISO_BLOQUEIO, cupomRoteiro, imprimirCupom, nomePessoa } from '../impressao'
import { STATUS } from '../status'
import { Botao, BotaoIcone, Cartao, entrada } from '../ui'

const UM_DIA = 24 * 3600 * 1000

/** Pedidos de entrega que ainda podem sair: abertos, das últimas 24 horas ou já a caminho */
const podeSair = (p: Pedido) =>
  p.modo === 'entrega' && p.status !== 'concluido' && p.status !== 'cancelado' && (p.status !== 'recebido' || Date.now() - Date.parse(p.criado_em) < UM_DIA)

/** Folha única da saída do entregador: escolhe os pedidos e imprime endereços e valores a cobrar */
export function Roteiro({ pedidos, entregadores, loja, onFechar }: { pedidos: Pedido[]; entregadores: Entregador[]; loja: string; onFechar: () => void }) {
  const lista = pedidos.filter(podeSair).sort((a, b) => Date.parse(a.criado_em) - Date.parse(b.criado_em))
  const [marcados, setMarcados] = useState(() => new Set(lista.filter((p) => p.status === 'pronto' || p.status === 'entrega').map((p) => p.id)))
  const [entregadorId, setEntregadorId] = useState('')
  const [erro, setErro] = useState('')
  const ativos = entregadores.filter((e) => e.ativo)
  const escolhidos = lista.filter((p) => marcados.has(p.id))

  function escolherEntregador(id: string) {
    setEntregadorId(id)
    const dele = lista.filter((p) => p.entregador_id === id)
    if (id && dele.length > 0) setMarcados(new Set(dele.map((p) => p.id)))
  }

  function alternar(id: string) {
    setMarcados((atual) => {
      const novo = new Set(atual)
      if (!novo.delete(id)) novo.add(id)
      return novo
    })
  }

  function imprimir() {
    const nome = ativos.find((e) => e.id === entregadorId)?.nome ?? ''
    setErro(imprimirCupom('Roteiro de entrega', cupomRoteiro(escolhidos, loja, nome)) ? '' : AVISO_BLOQUEIO)
  }

  return (
    <Cartao
      titulo="Roteiro de entrega"
      descricao="Marque os pedidos que o entregador vai levar nesta saída."
      acao={
        <BotaoIcone rotulo="Fechar roteiro" onClick={onFechar}>
          <X className="size-4" />
        </BotaoIcone>
      }
    >
      {lista.length === 0 ? (
        <p className="text-sm text-stone-500">Nenhum pedido de entrega em aberto.</p>
      ) : (
        <div className="space-y-3">
          {ativos.length > 0 && (
            <select value={entregadorId} onChange={(e) => escolherEntregador(e.target.value)} aria-label="Entregador" className={entrada}>
              <option value="">Entregador (opcional)</option>
              {ativos.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nome}
                </option>
              ))}
            </select>
          )}
          <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200">
            {lista.map((p) => (
              <li key={p.id}>
                <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5 text-sm">
                  <input type="checkbox" checked={marcados.has(p.id)} onChange={() => alternar(p.id)} className="mt-0.5 size-5 shrink-0 accent-[#c2410c]" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-extrabold">
                      #{p.numero} · {nomePessoa(p) || 'Sem nome'}
                    </span>
                    <span className="block break-words text-stone-600">{p.cliente.endereco || 'Sem endereço'}</span>
                    <span className="text-xs text-stone-500">{STATUS[p.status].rotulo}</span>
                  </span>
                  <span className="font-extrabold tabular-nums">{moeda(p.total)}</span>
                </label>
              </li>
            ))}
          </ul>
          {erro && <p className="text-sm font-semibold text-red-600">{erro}</p>}
          <Botao variante="primario" disabled={escolhidos.length === 0} onClick={imprimir} className="w-full">
            <Printer className="size-4" /> Imprimir roteiro ({escolhidos.length})
          </Botao>
        </div>
      )}
    </Cartao>
  )
}
