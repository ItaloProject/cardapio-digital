import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { Excecao, Pizzaria } from '@/types'
import { Botao, BotaoIcone, Cartao, Chave, Texto, cn, entrada } from '../ui'

interface Props {
  pizzaria: Pizzaria
  onChange: (p: Pizzaria) => void
}

const dataBr = (iso: string) => {
  const [ano, mes, dia] = iso.split('-')
  return `${dia}/${mes}/${ano}`
}

/** Datas especiais: fechar num dia (feriado, manutenção) ou usar um horário só naquele dia */
export function DatasEspeciais({ pizzaria: p, onChange }: Props) {
  const excecoes = [...(p.excecoes ?? [])].sort((a, b) => a.data.localeCompare(b.data))
  const [data, setData] = useState('')
  const [fechado, setFechado] = useState(true)
  const [abre, setAbre] = useState('18:00')
  const [fecha, setFecha] = useState('23:00')
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState('')

  function adicionar() {
    if (!data) return setErro('Escolha a data.')
    if (!fechado && abre === fecha) return setErro('Abertura e fechamento não podem ser iguais.')
    const nova: Excecao = fechado
      ? { data, fechado: true, motivo: motivo.trim() || undefined }
      : { data, abre, fecha, motivo: motivo.trim() || undefined }
    // Uma data tem uma única exceção: a nova substitui a anterior
    onChange({ ...p, excecoes: [...excecoes.filter((e) => e.data !== data), nova] })
    setErro('')
    setData('')
    setMotivo('')
  }

  const remover = (d: string) => onChange({ ...p, excecoes: excecoes.filter((e) => e.data !== d) })

  return (
    <Cartao titulo="Datas especiais" descricao="Feriados ou dias diferentes. Não altera os horários normais da semana.">
      <div className="space-y-4">
        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-semibold text-stone-600">Data</span>
            <input type="date" value={data} onChange={(e) => setData(e.target.value)} className={cn(entrada, 'w-44')} />
          </label>
          <Chave ligado={fechado} onChange={setFechado} rotulo="Fechado neste dia" />
          {!fechado && (
            <div className="flex items-center gap-2 text-sm">
              <input type="time" value={abre} onChange={(e) => setAbre(e.target.value)} className={cn(entrada, 'w-28')} aria-label="Abre às" />
              <span className="text-stone-500">às</span>
              <input type="time" value={fecha} onChange={(e) => setFecha(e.target.value)} className={cn(entrada, 'w-28')} aria-label="Fecha às" />
            </div>
          )}
          <div className="min-w-40 flex-1">
            <Texto valor={motivo} onChange={setMotivo} placeholder="Motivo (opcional), ex.: Natal" maxLength={60} />
          </div>
          <Botao onClick={adicionar}>
            <Plus className="size-4" /> Adicionar
          </Botao>
        </div>
        {erro && <p className="text-sm font-semibold text-red-600">{erro}</p>}

        {excecoes.length === 0 ? (
          <p className="text-sm text-stone-500">Nenhuma data especial cadastrada.</p>
        ) : (
          <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200">
            {excecoes.map((e) => (
              <li key={e.data} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="font-bold">{dataBr(e.data)}</p>
                  <p className={cn('text-xs', e.fechado ? 'text-red-700' : 'text-stone-600')}>
                    {e.fechado ? 'Fechado' : `Horário especial: ${e.abre} às ${e.fecha}`}
                    {e.motivo ? ` · ${e.motivo}` : ''}
                  </p>
                </div>
                <BotaoIcone rotulo="Remover data especial" onClick={() => remover(e.data)} className="hover:text-red-600">
                  <Trash2 className="size-4" />
                </BotaoIcone>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Cartao>
  )
}
