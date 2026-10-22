import { useMemo } from 'react'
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

// Pizza em traço e chapado preto e branco, no estilo da logo Muvo.
// Preto = tinta (fill-foreground), branco = papel (fill-card): a leitura fica de pizza, não de placa de Petri.
export function PizzaArt({ seed = 1, className, recheio = 1 }: Props) {
  const { pep, folhas, azeitonas, queijo } = useMemo(() => {
    const rand = mulberry32(seed)
    return {
      pep: espalhar(rand, 6 + Math.round(recheio * 2), 60, 28),
      folhas: espalhar(rand, 4, 64, 30).map((p) => ({ ...p, rot: rand() * 360 })),
      azeitonas: espalhar(rand, 4, 66, 26),
      queijo: espalhar(rand, 6, 58, 22),
    }
  }, [seed, recheio])

  return (
    <svg viewBox="0 0 200 200" className={cn('text-foreground', className)} aria-hidden="true">
      {/* borda: anel escuro grosso, como a crosta */}
      <circle cx="100" cy="100" r="96" className="fill-foreground" />
      <circle cx="100" cy="100" r="86" className="fill-card" />
      {/* marcas da crosta */}
      {queijo.slice(0, 5).map((p, i) => (
        <circle key={`c${i}`} cx={100 + Math.cos(i * 1.3) * 91} cy={100 + Math.sin(i * 1.3) * 91} r="2.4" className="fill-card" />
      ))}
      {/* queijo derretido: manchas claras com contorno fino */}
      {queijo.map((p, i) => (
        <ellipse
          key={i}
          cx={p.x}
          cy={p.y}
          rx={9 + p.r * 7}
          ry={6 + p.r * 4}
          className="fill-card stroke-foreground"
          strokeWidth="1.2"
        />
      ))}
      {/* pepperoni: discos escuros com brilho */}
      {pep.map((p, i) => (
        <g key={`p${i}`}>
          <circle cx={p.x} cy={p.y} r="11" className="fill-foreground" />
          <circle cx={p.x - 3} cy={p.y - 3} r="2.4" className="fill-card" />
        </g>
      ))}
      {/* azeitonas: anel preto com miolo branco */}
      {azeitonas.map((p, i) => (
        <g key={`a${i}`}>
          <circle cx={p.x} cy={p.y} r="6" className="fill-foreground" />
          <circle cx={p.x} cy={p.y} r="2.4" className="fill-card" />
        </g>
      ))}
      {/* manjericão: folha com nervura */}
      {folhas.map((p, i) => (
        <g key={`f${i}`} transform={`translate(${p.x} ${p.y}) rotate(${p.rot})`}>
          <path d="M-11 0 C -5 -10 5 -10 11 0 C 5 10 -5 10 -11 0 Z" className="fill-card stroke-foreground" strokeWidth="2" />
          <line x1="-9" y1="0" x2="9" y2="0" className="stroke-foreground" strokeWidth="1.4" />
        </g>
      ))}
    </svg>
  )
}
