import { useId, useMemo } from 'react'
import { cn } from '@/lib/utils'

// Gerador pseudo-aleatório determinístico: cada sabor ganha uma pizza "diferente"
function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function espalhar(rand: () => number, n: number, raioMax: number, minDist: number) {
  const pts: { x: number; y: number; r: number }[] = []
  let tentativas = 0
  while (pts.length < n && tentativas++ < 400) {
    const ang = rand() * Math.PI * 2
    const dist = Math.sqrt(rand()) * raioMax
    const p = { x: 100 + Math.cos(ang) * dist, y: 100 + Math.sin(ang) * dist, r: rand() }
    if (pts.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > minDist)) pts.push(p)
  }
  return pts
}

interface Props {
  seed?: number
  className?: string
  /** Mais cobertura = pizza "especial" */
  recheio?: number
}

// Ilustração em traço preto, no mesmo estilo da logo Muvo: contorno e detalhes em currentColor
export function PizzaArt({ seed = 1, className, recheio = 1 }: Props) {
  const uid = useId().replace(/:/g, '')
  const { pep, folhas, azeitonas, queijo } = useMemo(() => {
    const rand = mulberry32(seed)
    return {
      pep: espalhar(rand, 8 + Math.round(recheio * 2), 66, 24),
      folhas: espalhar(rand, 5, 70, 22).map((p) => ({ ...p, rot: rand() * 360 })),
      azeitonas: espalhar(rand, 5, 72, 18),
      queijo: espalhar(rand, 7, 62, 16),
    }
  }, [seed, recheio])

  return (
    <svg viewBox="0 0 200 200" className={cn('text-foreground', className)} aria-hidden="true">
      <defs>
        <clipPath id={`disco-${uid}`}>
          <circle cx="100" cy="100" r="84" />
        </clipPath>
      </defs>
      {/* borda */}
      <circle cx="100" cy="100" r="94" className="fill-card" stroke="currentColor" strokeWidth="3" />
      <circle cx="100" cy="100" r="86" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2 4" />
      {/* massa e queijo */}
      <circle cx="100" cy="100" r="84" className="fill-card" stroke="currentColor" strokeWidth="2" />
      <g clipPath={`url(#disco-${uid})`}>
        {queijo.map((p, i) => (
          <ellipse
            key={i}
            cx={p.x}
            cy={p.y}
            rx={10 + p.r * 8}
            ry={6 + p.r * 5}
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            opacity="0.35"
          />
        ))}
      </g>
      {/* pepperoni: contorno com miolo */}
      {pep.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r="11" className="fill-card" stroke="currentColor" strokeWidth="2" />
          <circle cx={p.x} cy={p.y} r="2.2" fill="currentColor" />
        </g>
      ))}
      {/* azeitonas: anel e furo */}
      {azeitonas.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r="5.5" fill="currentColor" />
          <circle cx={p.x} cy={p.y} r="2" className="fill-card" />
        </g>
      ))}
      {/* manjericão: folhas só com contorno */}
      {folhas.map((p, i) => (
        <path
          key={i}
          d="M0 0 C 6 -9 16 -9 20 0 C 16 9 6 9 0 0 Z"
          className="fill-card"
          stroke="currentColor"
          strokeWidth="1.6"
          transform={`translate(${p.x - 10} ${p.y}) rotate(${p.rot} 10 0)`}
        />
      ))}
    </svg>
  )
}
