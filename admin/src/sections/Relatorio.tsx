import { useEffect, useState } from 'react'
import { Download, Loader2, Printer } from 'lucide-react'
import { api, type Relatorio as RelatorioMes } from '../api'
import { Botao, Cartao, cn } from '../ui'
import { moeda } from '../format'
const mesAtual = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).slice(0, 7)
const dataHora = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })

/** Relatório mensal dos Pix confirmados e da fatura dos centavos de identificação */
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
      ['Pedido', 'Pago em', 'Valor do pedido', 'Centavos de identificação', 'Recebido via Pix'],
      ...dados.pedidos.map((p) => [String(p.numero), dataHora(p.pago_em), p.total.toFixed(2), p.centavos.toFixed(2), p.valor_pix.toFixed(2)]),
      [],
      ['Pedidos pagos', String(dados.resumo.quantidade)],
      ['Recebido via Pix', dados.resumo.recebido.toFixed(2)],
      ['Fatura (centavos de identificação)', dados.resumo.fatura.toFixed(2)],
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
        <p className="text-sm">Relatório de Pix confirmados · {mes}</p>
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
              <p className="text-xs font-bold uppercase tracking-wide text-stone-500">Pedidos pagos</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">{dados.resumo.quantidade}</p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-stone-500">Recebido via Pix</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">{moeda(dados.resumo.recebido)}</p>
            </div>
            <div className={cn('rounded-2xl border p-4', 'border-acc/40 bg-acc-soft')}>
              <p className="text-xs font-bold uppercase tracking-wide text-stone-600">Fatura do mês</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">{moeda(dados.resumo.fatura)}</p>
              <p className="mt-1 text-xs text-stone-600">Soma dos centavos de identificação</p>
            </div>
          </div>

          <Cartao titulo="Pedidos pagos no mês" descricao="Cada linha é um Pix confirmado. O centavo extra identifica o pedido e forma a fatura.">
            {dados.pedidos.length === 0 ? (
              <p className="py-6 text-center text-sm text-stone-500">Nenhum Pix confirmado neste mês.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[30rem] text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-stone-500">
                    <tr className="border-b border-stone-200">
                      <th className="whitespace-nowrap py-2 pr-3">Pedido</th>
                      <th className="whitespace-nowrap py-2 pr-3">Pago em</th>
                      <th className="whitespace-nowrap py-2 pr-3 text-right">Total</th>
                      <th className="whitespace-nowrap py-2 pr-3 text-right">Centavos</th>
                      <th className="whitespace-nowrap py-2 text-right">Recebido</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dados.pedidos.map((p) => (
                      <tr key={p.numero} className="border-b border-stone-100">
                        <td className="whitespace-nowrap py-2 pr-3 font-bold">#{p.numero}</td>
                        <td className="whitespace-nowrap py-2 pr-3">{dataHora(p.pago_em)}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{moeda(p.total)}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{moeda(p.centavos)}</td>
                        <td className="py-2 text-right font-semibold tabular-nums">{moeda(p.valor_pix)}</td>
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
