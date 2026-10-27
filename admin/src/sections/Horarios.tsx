import { Plus, Trash2 } from 'lucide-react'
import type { Horario, Pizzaria } from '@/types'
import { Botao, BotaoIcone, Cartao, cn, entrada } from '../ui'

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

interface Props {
  pizzaria: Pizzaria
  onChange: (p: Pizzaria) => void
}

export function Horarios({ pizzaria: p, onChange }: Props) {
  const setLista = (horarios: Horario[]) => onChange({ ...p, horarios })
  const alterar = (i: number, parcial: Partial<Horario>) => setLista(p.horarios.map((h, j) => (j === i ? { ...h, ...parcial } : h)))
  const alternarDia = (i: number, d: number) => {
    const h = p.horarios[i]
    const dias = h.dias.includes(d) ? h.dias.filter((x) => x !== d) : [...h.dias, d].sort((a, b) => a - b)
    alterar(i, { dias })
  }

  const cobertos = new Set(p.horarios.flatMap((h) => h.dias))
  const fechados = DIAS.filter((_, d) => !cobertos.has(d))

  return (
    <Cartao
      titulo="Horário de funcionamento"
      descricao="O selo Aberto / Fechado é automático. Para fechar depois da meia-noite, use o horário, por exemplo 18:00 às 00:30."
      acao={
        <Botao onClick={() => setLista([...p.horarios, { dias: [], abre: '18:00', fecha: '23:00' }])}>
          <Plus className="size-4" /> Adicionar faixa
        </Botao>
      }
    >
      {p.horarios.length === 0 && <p className="rounded-lg bg-stone-100 p-4 text-sm text-stone-600">Nenhum horário definido: o cardápio aparece sempre como “Aberto”.</p>}

      <div className="space-y-3">
        {p.horarios.map((h, i) => (
          <div key={i} className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border border-stone-200 bg-stone-50 p-3">
            <div className="grid w-full grid-cols-7 gap-1 sm:flex sm:w-auto">
              {DIAS.map((nome, d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => alternarDia(i, d)}
                  aria-pressed={h.dias.includes(d)}
                  className={cn('h-10 min-w-0 rounded-lg text-xs font-bold transition sm:h-9 sm:w-11', h.dias.includes(d) ? 'bg-acc text-white' : 'border border-stone-300 bg-white text-stone-600 hover:bg-stone-100')}
                >
                  {nome}
                </button>
              ))}
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 text-sm sm:w-auto">
              <span className="text-stone-500">das</span>
              <input type="time" value={h.abre} onChange={(e) => alterar(i, { abre: e.target.value })} className={cn(entrada, 'w-28')} />
              <span className="text-stone-500">às</span>
              <input type="time" value={h.fecha} onChange={(e) => alterar(i, { fecha: e.target.value })} className={cn(entrada, 'w-28')} />
            </div>
            <BotaoIcone rotulo="Remover faixa" onClick={() => setLista(p.horarios.filter((_, j) => j !== i))} className="ml-auto hover:text-red-600">
              <Trash2 className="size-4" />
            </BotaoIcone>
          </div>
        ))}
      </div>

      {p.horarios.length > 0 && fechados.length > 0 && <p className="mt-3 text-sm text-stone-600">Fechado em: <b>{fechados.join(', ')}</b></p>}
    </Cartao>
  )
}
