import { AnimatePresence, motion } from 'motion/react'
import { ShoppingBag } from 'lucide-react'
import { useCarrinho } from '@/context/cart'
import { brl } from '@/lib/utils'

export function CartBar({ onAbrir }: { onAbrir: () => void }) {
  const { quantidade, subtotal } = useCarrinho()

  return (
    <AnimatePresence>
      {quantidade > 0 && (
        <motion.div
          className="fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
          initial={{ y: 120, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 120, opacity: 0 }}
          transition={{ type: 'spring', damping: 26, stiffness: 300 }}
        >
          <button
            onClick={onAbrir}
            className="mx-auto flex w-full max-w-lg items-center gap-3 rounded-2xl bg-brand px-4 py-3.5 text-on-brand shadow-2xl shadow-brand/40 transition active:scale-[0.98]"
          >
            <span className="relative grid size-10 place-items-center rounded-xl bg-on-brand/20">
              <ShoppingBag className="size-5" />
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={quantidade}
                  initial={{ scale: 0.3 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 600, damping: 14 }}
                  className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-on-brand text-[11px] font-extrabold text-brand"
                >
                  {quantidade}
                </motion.span>
              </AnimatePresence>
            </span>
            <span className="flex-1 text-left font-bold">Ver meu pedido</span>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={subtotal}
                initial={{ y: 12, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -12, opacity: 0 }}
                className="text-lg font-extrabold tabular-nums"
              >
                {brl(subtotal)}
              </motion.span>
            </AnimatePresence>
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
