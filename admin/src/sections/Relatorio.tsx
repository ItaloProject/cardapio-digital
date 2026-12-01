import { useEffect, useState } from 'react'
import { Download, Loader2, Printer } from 'lucide-react'
import { api, type Relatorio as RelatorioMes } from '../api'
import { Botao, Cartao } from '../ui'
import { moeda } from '../format'
const mesAtual = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).slice(0, 7)
const dataHora = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })
const MODO: Record<string, string> = { entrega: 'Entrega', retirada: 'Retirada', mesa: 'Mesa' }

/** Relatório de vendas do mês: todo pedido finalizado, em qualquer forma de pagamento */
export function Relatorio({ slug, nome }: { slug: string; nome: string }) {
  const [mes, setMes] = useState(mesAtual)
  const [dados, setDados] = useState<RelatorioMes | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let ativo = true
    setCarregando(true)
    setErro('')
    api
      .relatorio(slug, mes)
      .then((r) => ativo && setDados(r))
      .catch((e) => ativo && setErro(e instanceof Error ? e.message : 'Não foi possível carregar o relatório'))
      .finally(() => ativo && setCarregando(false))
    return () => {
      ativo = false
    }
  }, [slug, mes])

  function baixarCsv() {
    if (!dados) return
    const linhas = [
      ['Pedido', 'Data', 'Modo', 'Pagamento', 'Pix confirmado', 'Total'],
      ...dados.pedidos.map((p) => [
        String(p.numero),
        dataHora(p.data),
        MODO[p.modo] ?? p.modo,
        p.pagamento,
        p.pix_confirmado === null ? '' : p.pix_confirmado ? 'Sim' : 'Não',
        p.total.toFixed(2),
      ]),
      [],
      ['Pedidos finalizados', String(dados.resumo.quantidade)],
      ['Total vendido', dados.resumo.total.toFixed(2)],
      ['Ticket médio', dados.resumo.ticket_medio.toFixed(2)],
      [],
      ['Forma de pagamento', 'Pedidos', 'Total'],
      ...dados.resumo.por_pagamento.map((f) => [f.forma, String(f.quantidade), f.total.toFixed(2)]),
    ]
    const csv = '﻿' + linhas.map((l) => l.map((c) => `"${c.replace(/"/g, '""')}"`).join(';')).join('\r\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    link.download = `relatorio-${slug}-${mes}.csv`
    link.click()
    URL.revokeObjectURL(link.href)
  }

  return (
    <div className="space-y-4 print:space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <label className="flex items-center gap-2 text-sm font-bold">
          Mês
          <input
            type="month"
            value={mes}
            max={mesAtual()}
            onChange={(e) => e.target.value && setMes(e.target.value)}
            className="h-9 rounded-lg border border-stone-300 bg-white px-3 text-sm"
          />
        </label>
        <div className="flex items-center gap-2">
          <Botao onClick={baixarCsv} disabled={!dados}>
            <Download className="size-4" /> Baixar planilha
          </Botao>
          <Botao onClick={() => window.print()} disabled={!dados}>
            <Printer className="size-4" /> Imprimir
          </Botao>
        </div>
      </div>

      <div className="hidden print:block">
        <p className="text-lg font-extrabold">{nome}</p>
        <p className="text-sm">Relatório de vendas · {mes}</p>
      </div>

      {erro && <p className="text-sm font-semibold text-red-600">{erro}</p>}
      {carregando && (
        <p className="flex items-center gap-2 text-stone-500">
          <Loader2 className="size-4 animate-spin" /> Carregando…
        </p>
      )}

      {dados && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-stone-200 bg-white p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-stone-500">Pedidos finalizados</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">{dados.resumo.quantidade}</p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-stone-500">Total vendido</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">{moeda(dados.resumo.total)}</p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-stone-500">Ticket médio</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">{moeda(dados.resumo.ticket_medio)}</p>
            </div>
          </div>

          <Cartao titulo="Por forma de pagamento">
            {dados.resumo.por_pagamento.length === 0 ? (
              <p className="py-4 text-center text-sm text-stone-500">Nenhuma venda neste mês.</p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {dados.resumo.por_pagamento.map((f) => (
                  <li key={f.forma} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="font-bold">{f.forma}</span>
                    <span className="flex items-center gap-4">
                      <span className="text-stone-500">
                        {f.quantidade} {f.quantidade === 1 ? 'pedido' : 'pedidos'}
                      </span>
                      <span className="w-24 text-right font-extrabold tabular-nums">{moeda(f.total)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Cartao>

          <Cartao titulo="Pedidos finalizados no mês" descricao="Pedidos concluídos e contas de mesa fechadas. Cancelados não entram.">
            {dados.pedidos.length === 0 ? (
              <p className="py-6 text-center text-sm text-stone-500">Nenhum pedido finalizado neste mês.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-stone-500">
                    <tr className="border-b border-stone-200">
                      <th className="whitespace-nowrap py-2 pr-3">Pedido</th>
                      <th className="whitespace-nowrap py-2 pr-3">Data</th>
                      <th className="whitespace-nowrap py-2 pr-3">Pagamento</th>
                      <th className="whitespace-nowrap py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dados.pedidos.map((p) => (
                      <tr key={p.numero} className="border-b border-stone-100">
                        <td className="whitespace-nowrap py-2 pr-3 font-bold">#{p.numero}</td>
                        <td className="whitespace-nowrap py-2 pr-3">{dataHora(p.data)}</td>
                        <td className="py-2 pr-3">
                          {p.pagamento}
                          {p.pix_confirmado === false && <span className="ml-1.5 whitespace-nowrap text-xs font-bold text-amber-700">a confirmar</span>}
                        </td>
                        <td className="whitespace-nowrap py-2 text-right font-semibold tabular-nums">{moeda(p.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Cartao>
        </>
      )}
    </div>
  )
}
