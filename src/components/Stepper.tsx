import { AnimatePresence, motion } from 'motion/react'
import { Minus, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Props {
  valor: number
  onChange: (v: number) => void
  min?: number
  className?: string
  compacto?: boolean
}

export function Stepper({ valor, onChange, min = 1, className, compacto }: Props) {
  const tam = compacto ? 'size-8' : 'size-10'
  return (
    <div className={cn('inline-flex items-center gap-1 rounded-full border border-line bg-card p-1', className)}>
      <button
        type="button"
        aria-label="Diminuir"
        onClick={() => onChange(valor - 1)}
        disabled={valor <= min && min > 0}
        className={cn('grid place-items-center rounded-full transition active:scale-90 disabled:opacity-30', tam, 'hover:bg-brand-soft')}
      >
        <Minus className="size-4" />
      </button>
      <div className="relative grid h-8 min-w-7 place-items-center overflow-hidden font-bold tabular-nums">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={valor}
            initial={{ y: 14, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -14, opacity: 0 }}
            transition={{ duration: 0.16 }}
          >
            {valor}
          </motion.span>
        </AnimatePresence>
      </div>
      <button
        type="button"
        aria-label="Aumentar"
        onClick={() => onChange(valor + 1)}
        className={cn('grid place-items-center rounded-full bg-brand text-on-brand transition active:scale-90', tam)}
      >
        <Plus className="size-4" />
      </button>
    </div>
  )
}
