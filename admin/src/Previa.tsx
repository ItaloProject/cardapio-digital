import { useEffect, useRef, useState } from 'react'
import { Loader2, Monitor, RefreshCw, Smartphone } from 'lucide-react'
import { cn } from './ui'

export function Previa({ url, carregando }: { url: string | null; carregando: boolean }) {
  const [modo, setModo] = useState<'celular' | 'pc'>('celular')
  const [versao, setVersao] = useState(0)
  const caixa = useRef<HTMLDivElement>(null)
  const [largura, setLargura] = useState(400)

  useEffect(() => {
    const el = caixa.current
    if (!el) return
    const medir = () => setLargura(el.clientWidth)
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const larguraVirtual = modo === 'celular' ? 390 : 1180
  const escala = Math.min(1, largura / larguraVirtual)
  const alturaVirtual = modo === 'celular' ? 800 : 740

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="inline-flex rounded-lg bg-stone-200/70 p-1">
          {(
            [
              ['celular', 'Celular', Smartphone],
              ['pc', 'Computador', Monitor],
            ] as const
          ).map(([id, nome, Icone]) => (
            <button
              key={id}
              type="button"
              onClick={() => setModo(id)}
              className={cn('inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-bold transition', modo === id ? 'bg-white shadow-sm' : 'text-stone-600')}
            >
              <Icone className="size-4" />
              {nome}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setVersao((v) => v + 1)} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-bold text-stone-600 hover:bg-stone-200/70">
          <RefreshCw className="size-4" /> Recarregar
        </button>
      </div>

      <div ref={caixa} className="relative min-h-0 flex-1 overflow-hidden">
        {url && !carregando ? (
          <div
            className="origin-top-left overflow-hidden rounded-[28px] border-[6px] border-stone-800 bg-white shadow-xl"
            style={{ width: larguraVirtual, height: alturaVirtual, transform: `scale(${escala})`, borderRadius: modo === 'celular' ? 36 : 14 }}
          >
            <iframe key={versao} src={url} title="Prévia do cardápio" className="size-full border-0" />
          </div>
        ) : (
          <div className="grid h-80 place-items-center rounded-2xl border border-dashed border-stone-300 text-stone-500">
            <span className="flex items-center gap-2 text-sm font-semibold">
              <Loader2 className="size-4 animate-spin" /> Iniciando prévia…
            </span>
          </div>
        )}
      </div>
      <p className="mt-2 text-center text-xs text-stone-500">A prévia atualiza sozinha enquanto você edita.</p>
    </div>
  )
}
