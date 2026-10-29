import { useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { ImagePlus, Loader2, X } from 'lucide-react'
import { api } from './api'

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

export function slugify(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}

export const entrada =
  'h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm outline-none transition placeholder:text-stone-500 focus:border-acc focus:ring-4 focus:ring-acc-soft'

export function Campo({ rotulo, dica, children, className }: { rotulo: string; dica?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1 block text-[13px] font-bold text-stone-700">{rotulo}</span>
      {children}
      {dica && <span className="mt-1 block text-xs text-stone-500">{dica}</span>}
    </label>
  )
}

interface TextoProps {
  valor: string
  onChange: (v: string) => void
  placeholder?: string
  className?: string
  type?: string
  maxLength?: number
  autoComplete?: string
}

export function Texto({ valor, onChange, placeholder, className, type = 'text', maxLength, autoComplete }: TextoProps) {
  return (
    <input
      type={type}
      value={valor}
      maxLength={maxLength}
      autoComplete={autoComplete}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={cn(entrada, className)}
    />
  )
}

export function Area({ valor, onChange, placeholder, linhas = 2 }: { valor: string; onChange: (v: string) => void; placeholder?: string; linhas?: number }) {
  return (
    <textarea
      value={valor}
      rows={linhas}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={cn(entrada, 'h-auto resize-y py-2')}
    />
  )
}

/** Campo numérico: vazio = undefined */
export function Numero({
  valor,
  onChange,
  placeholder,
  prefixo,
  className,
}: {
  valor: number | undefined
  onChange: (v: number | undefined) => void
  placeholder?: string
  prefixo?: string
  className?: string
}) {
  return (
    <div className={cn('relative', className)}>
      {prefixo && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-stone-400">{prefixo}</span>}
      <input
        type="number"
        inputMode="decimal"
        min={0}
        step="0.5"
        value={valor ?? ''}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)))}
        className={cn(entrada, prefixo && 'pl-9')}
      />
    </div>
  )
}

export function Chave({ ligado, onChange, rotulo, dica }: { ligado: boolean; onChange: (v: boolean) => void; rotulo: string; dica?: string }) {
  return (
    <button type="button" role="switch" aria-checked={ligado} onClick={() => onChange(!ligado)} className="flex w-full items-center gap-3 text-left">
      <span className={cn('relative h-6 w-11 shrink-0 rounded-full transition-colors', ligado ? 'bg-acc' : 'bg-stone-300')}>
        <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', ligado ? 'left-[22px]' : 'left-0.5')} />
      </span>
      <span>
        <span className="block text-sm font-bold">{rotulo}</span>
        {dica && <span className="block text-xs text-stone-500">{dica}</span>}
      </span>
    </button>
  )
}

export function Botao({
  variante = 'padrao',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: 'padrao' | 'primario' | 'perigo' | 'fantasma' }) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        'inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-bold transition outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-[#c2410c] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50',
        variante === 'primario' && 'bg-acc text-white hover:bg-acc-dark',
        variante === 'padrao' && 'border border-stone-300 bg-white hover:bg-stone-50',
        variante === 'perigo' && 'border border-red-200 bg-white text-red-600 hover:bg-red-50',
        variante === 'fantasma' && 'text-stone-600 hover:bg-stone-200/60',
        className,
      )}
    />
  )
}

export function BotaoIcone({ rotulo, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { rotulo: string }) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      title={rotulo}
      {...props}
      className={cn('grid size-8 shrink-0 place-items-center rounded-lg text-stone-500 outline-none transition hover:bg-stone-200/70 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-[#c2410c] disabled:opacity-30', className)}
    />
  )
}

export function Cartao({ titulo, descricao, acao, children, className, compacto }: { titulo?: string; descricao?: string; acao?: ReactNode; children: ReactNode; className?: string; compacto?: boolean }) {
  return (
    <section className={cn('rounded-2xl border border-stone-200 bg-white shadow-sm', compacto ? 'p-3' : 'p-5', className)}>
      {(titulo || acao) && (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {titulo && <h3 className="text-base font-extrabold">{titulo}</h3>}
            {descricao && <p className="text-sm text-stone-500">{descricao}</p>}
          </div>
          {acao}
        </header>
      )}
      {children}
    </section>
  )
}

export function Segmentado<T extends string>({ valor, opcoes, onChange }: { valor: T; opcoes: { id: T; rotulo: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex rounded-lg bg-stone-200/70 p-1">
      {opcoes.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={cn('rounded-md px-3.5 py-1.5 text-sm font-bold transition', valor === o.id ? 'bg-white shadow-sm' : 'text-stone-600 hover:text-stone-900')}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  )
}

/** Envio de imagem (logo ou foto de item) com miniatura */
export function Imagem({
  slug,
  tipo,
  valor,
  onChange,
  maximo,
  tamanho = 'size-24',
  arredondado,
}: {
  slug: string
  tipo: 'logo' | 'foto'
  valor?: string
  onChange: (caminho: string | undefined) => void
  maximo: number
  tamanho?: string
  arredondado?: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')

  async function enviar(arquivo: File | undefined) {
    if (!arquivo) return
    setEnviando(true)
    setErro('')
    try {
      onChange(await api.enviarImagem(slug, tipo, arquivo, maximo))
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha no envio')
    } finally {
      setEnviando(false)
      if (ref.current) ref.current.value = ''
    }
  }

  const src = valor ? valor : undefined

  return (
    <div>
      <div className="relative inline-block">
        <button
          type="button"
          onClick={() => ref.current?.click()}
          className={cn(
            'group grid place-items-center overflow-hidden border-2 border-dashed border-stone-300 bg-stone-50 text-stone-400 transition hover:border-acc hover:text-acc',
            tamanho,
            arredondado ?? 'rounded-xl',
          )}
        >
          {enviando ? (
            <Loader2 className="size-6 animate-spin" />
          ) : src ? (
            <img src={src} alt="" className="size-full object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} />
          ) : (
            <span className="flex flex-col items-center gap-1 text-[11px] font-bold">
              <ImagePlus className="size-5" />
              {tipo === 'logo' ? 'Enviar logo' : 'Foto'}
            </span>
          )}
        </button>
        {valor && !enviando && (
          <button
            type="button"
            aria-label="Remover imagem"
            onClick={() => onChange(undefined)}
            className="absolute -right-2 -top-2 grid size-6 place-items-center rounded-full bg-stone-800 text-white shadow hover:bg-red-600"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => enviar(e.target.files?.[0])} />
      {erro && <p className="mt-1 text-xs font-semibold text-red-600">{erro}</p>}
    </div>
  )
}
