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

export function PizzaArt({ seed = 1, className, recheio = 1 }: Props) {
  const uid = useId().replace(/:/g, '')
  const { pep, folhas, azeitonas, queijo } = useMemo(() => {
    const rand = mulberry32(seed)
    const pepperoni = espalhar(rand, 8 + Math.round(recheio * 2), 66, 24)
    return {
      pep: pepperoni,
      folhas: espalhar(rand, 5, 70, 22).map((p) => ({ ...p, rot: rand() * 360 })),
      azeitonas: espalhar(rand, 5, 72, 18),
      queijo: espalhar(rand, 7, 62, 16),
    }
  }, [seed, recheio])

  return (
    <svg viewBox="0 0 200 200" className={cn('drop-shadow-xl', className)} aria-hidden="true">
      <defs>
        <radialGradient id={`massa-${uid}`} cx="50%" cy="45%" r="55%">
          <stop offset="70%" stopColor="#e4a850" />
          <stop offset="100%" stopColor="#b9772a" />
        </radialGradient>
        <radialGradient id={`queijo-${uid}`} cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#fbdc82" />
          <stop offset="100%" stopColor="#f0b941" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="97" fill={`url(#massa-${uid})`} />
      <circle cx="100" cy="100" r="86" fill="#c4361f" />
      <circle cx="100" cy="100" r="82" fill={`url(#queijo-${uid})`} />
      {queijo.map((p, i) => (
        <ellipse key={i} cx={p.x} cy={p.y} rx={10 + p.r * 8} ry={6 + p.r * 5} fill="#fff1b8" opacity=".55" />
      ))}
      {pep.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r="11.5" fill="#b3261e" />
          <circle cx={p.x} cy={p.y} r="9" fill="#cf3a2c" />
          <circle cx={p.x - 3} cy={p.y - 2} r="1.6" fill="#8e1a14" opacity=".7" />
          <circle cx={p.x + 3} cy={p.y + 3} r="1.4" fill="#8e1a14" opacity=".7" />
        </g>
      ))}
      {azeitonas.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r="5.5" fill="#2b2a2a" />
          <circle cx={p.x} cy={p.y} r="2.2" fill="#f0b941" />
        </g>
      ))}
      {folhas.map((p, i) => (
        <path
          key={i}
          d="M0 0 C 6 -9 16 -9 20 0 C 16 9 6 9 0 0 Z"
          fill="#3f8f45"
          transform={`translate(${p.x - 10} ${p.y}) rotate(${p.rot} 10 0)`}
        />
      ))}
      {[0, 45, 90, 135].map((a) => (
        <line
          key={a}
          x1="100"
          y1="100"
          x2={100 + Math.cos((a * Math.PI) / 180) * 98}
          y2={100 + Math.sin((a * Math.PI) / 180) * 98}
          stroke="#000"
          strokeOpacity=".16"
          strokeWidth="1.2"
          transform="translate(0 0)"
        />
      ))}
      {[0, 45, 90, 135].map((a) => (
        <line
          key={`b${a}`}
          x1="100"
          y1="100"
          x2={100 - Math.cos((a * Math.PI) / 180) * 98}
          y2={100 - Math.sin((a * Math.PI) / 180) * 98}
          stroke="#000"
          strokeOpacity=".16"
          strokeWidth="1.2"
        />
      ))}
    </svg>
  )
}
