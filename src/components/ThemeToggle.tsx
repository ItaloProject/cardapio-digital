import { AnimatePresence, motion } from 'motion/react'
import { Moon, Sun } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Props {
  escuro: boolean
  alternar: () => void
  className?: string
}

export function ThemeToggle({ escuro, alternar, className }: Props) {
  return (
    <button
      onClick={alternar}
      aria-label={escuro ? 'Usar tema claro' : 'Usar tema escuro'}
      className={cn('grid size-10 place-items-center overflow-hidden rounded-full transition active:scale-90', className)}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={escuro ? 'sol' : 'lua'}
          initial={{ rotate: -90, scale: 0.4, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          exit={{ rotate: 90, scale: 0.4, opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          {escuro ? <Sun className="size-5" /> : <Moon className="size-5" />}
        </motion.span>
      </AnimatePresence>
    </button>
  )
}
