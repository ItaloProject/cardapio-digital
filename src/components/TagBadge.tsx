import { TAGS } from '@/lib/data'
import type { Tag } from '@/types'

export function TagBadge({ tag }: { tag: Tag }) {
  const info = TAGS[tag]
  if (!info) return null
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand dark:text-foreground">
      <span aria-hidden>{info.emoji}</span>
      {info.rotulo}
    </span>
  )
}
