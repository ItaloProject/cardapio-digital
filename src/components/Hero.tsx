import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { Bike, ShoppingBag } from 'lucide-react'
import { BlurReveal } from '@/components/spell/blur-reveal'
import { ShimmerText } from '@/components/spell/shimmer-text'
import { WordsStagger } from '@/components/spell/words-stagger'
import { ThemeToggle } from '@/components/ThemeToggle'
import { pizzaria } from '@/lib/data'
import { horariosDeHoje, resumoHorarios, statusAgora } from '@/lib/hours'
import { asset, brl } from '@/lib/utils'

// Mesmo degradê do fundo do vídeo (amostrado do quadro): mais claro no alto, mais escuro embaixo.
// Gradiente puro, sem repetição, então não aparecem faixas nem emendas.
/** Mistura a cor com outra: p = 0 mantém a cor, p = 1 vira a outra */
function mistura(hex: string, outra: [number, number, number], p: number): string {
  const n = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  const base = n ? [0, 2, 4].map((i) => parseInt(n[1].slice(i, i + 2), 16)) : [0xd6, 0x2d, 0x20]
  const cor = base.map((c, i) => Math.round(c + (outra[i] - c) * p))
  return `rgb(${cor[0]}, ${cor[1]}, ${cor[2]})`
}

/** Fundo do topo na cor da marca: mais claro no alto e mais escuro embaixo, para o texto branco ficar legível */
function fundoDaMarca(cor: string): string {
  const luz = mistura(cor, [255, 255, 255], 0.14)
  const meio = mistura(cor, [0, 0, 0], 0.12)
  const fundo = mistura(cor, [0, 0, 0], 0.55)
  return `radial-gradient(120% 90% at 35% 0%, ${mistura(cor, [255, 255, 255], 0.22)} 0%, rgba(0, 0, 0, 0) 70%), linear-gradient(to bottom, ${luz} 0%, ${meio} 45%, ${fundo} 100%)`
}


function Chip({ icone, children, href }: { icone: React.ReactNode; children: React.ReactNode; href?: string }) {
  const classe =
    'inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-[13px] font-medium text-white backdrop-blur transition hover:bg-white/25'
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" className={classe}>
      {icone}
      {children}
    </a>
  ) : (
    <span className={classe}>
      {icone}
      {children}
    </span>
  )
}

interface Props {
  escuro: boolean
  alternarTema: () => void
}

/** A logo é imagem (endereço ou arquivo) ou um emoji; a checagem roda a cada renderização, porque os dados chegam depois */
const ehImagem = (valor: string) => /^(https?:\/\/|\/|\.\/)|\.(png|jpe?g|webp|svg)$/i.test(valor)

export function Hero({ escuro, alternarTema }: Props) {
  const logoImagem = ehImagem(pizzaria.logo)
  const [status, setStatus] = useState(() => statusAgora(pizzaria.horarios, new Date(), pizzaria.excecoes))
  const [verHorarios, setVerHorarios] = useState(false)
  useEffect(() => {
    const id = setInterval(() => setStatus(statusAgora(pizzaria.horarios, new Date(), pizzaria.excecoes)), 30_000)
    return () => clearInterval(id)
  }, [])

  const { pedidos } = pizzaria

  return (
    <header
      className="relative isolate overflow-hidden text-white"
      style={{ background: fundoDaMarca(pizzaria.tema?.cor ?? '#d62d20') }}
    >
      {/* manchas de luz animadas */}
      <motion.div
        aria-hidden
        className="absolute -left-24 -top-24 -z-10 size-72 rounded-full bg-white/15 blur-3xl"
        animate={{ x: [0, 40, 0], y: [0, 30, 0] }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        aria-hidden
        className="absolute -bottom-32 right-10 -z-10 size-80 rounded-full bg-black/25 blur-3xl"
        animate={{ x: [0, -30, 0], y: [0, -20, 0] }}
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
      />

      <div className="mx-auto max-w-6xl px-4 pb-6 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6 sm:pb-14 lg:px-8">
        <div className="relative flex flex-col items-center sm:static sm:flex-row sm:items-start">
          {/* logo da pizzaria: canto superior esquerdo (o Muvo fica no rodapé). Sem logo nem emoji, não mostra nada */}
          {pizzaria.logo?.trim() && (
            <div className="absolute left-0 top-0 grid size-20 place-items-center sm:static sm:size-24">
              {logoImagem ? (
                <img src={asset(pizzaria.logo)} alt={pizzaria.nome} className="size-full object-contain" />
              ) : (
                <span role="img" aria-label={pizzaria.nome} className="text-6xl leading-none">
                  {pizzaria.logo}
                </span>
              )}
            </div>
          )}
          {/* pizza girando: no celular fica grande e centralizada, com o nome sobreposto; no computador flutua à direita */}
          {/* o posicionamento fica no contêiner, e a animação no interior, para o centro vertical não ser sobrescrito */}
          <div
            aria-hidden
            className="pointer-events-none relative -mb-12 w-[min(52vw,13rem)] sm:absolute sm:-right-10 sm:top-1/2 sm:mb-0 sm:w-[22rem] sm:-translate-y-1/2 sm:-z-10 lg:right-16 lg:w-[26rem]"
          >
          <motion.div
            className="size-full"
            initial={{ scale: 0.6, rotate: -40 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* WebM com transparência; o MP4 é o reserva para navegadores sem suporte */}
            <video
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              poster={asset('videos/poster-pizza.webp')}
              className="aspect-square w-full drop-shadow-[0_30px_30px_rgba(0,0,0,0.35)]"
            >
              <source src={asset('videos/pizza-girando.webm')} type="video/webm" />
              <source src={asset('videos/pizza-girando.mp4')} type="video/mp4" />
            </video>
          </motion.div>
          </div>
          <ThemeToggle escuro={escuro} alternar={alternarTema} className="absolute right-0 top-0 bg-white/15 text-white backdrop-blur hover:bg-white/25 sm:static sm:ml-auto" />
        </div>

        <div className="relative z-10 mx-auto mt-2 flex max-w-xl flex-col items-center text-center sm:mx-0 sm:mt-10 sm:items-start sm:text-left">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm font-bold shadow-lg shadow-black/10"
          >
            <span className={`size-2.5 rounded-full ${status.aberto ? 'live-dot bg-ok' : 'bg-red-500'}`} />
            {status.aberto ? (
              <ShimmerText variant="green" delay={3}>
                {status.texto}
              </ShimmerText>
            ) : (
              <span className="text-neutral-700">{status.texto}</span>
            )}
          </motion.div>

          {pizzaria.horarios.length > 0 && (
            <div className="mt-2 flex flex-col items-center gap-2 sm:items-start">
              <button
                type="button"
                onClick={() => setVerHorarios((v) => !v)}
                aria-expanded={verHorarios}
                className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-white/90 underline-offset-4 hover:underline"
              >
                {horariosDeHoje(pizzaria.horarios, new Date(), pizzaria.excecoes).length > 0 ? `Hoje: ${horariosDeHoje(pizzaria.horarios, new Date(), pizzaria.excecoes).join(' e ')}` : 'Fechado hoje'}
                {' · '}
                {verHorarios ? 'ocultar horários' : 'ver horários'}
              </button>
              {verHorarios && (
                <ul className="w-full max-w-xs rounded-2xl bg-white p-3 text-left text-sm text-neutral-800 shadow-lg">
                  {resumoHorarios(pizzaria.horarios).map((h) => (
                    <li key={h.dias + h.horas} className="flex justify-between gap-4 py-0.5">
                      <span className="font-bold">{h.dias}</span>
                      <span className="tabular-nums">{h.horas}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <BlurReveal as="h1" delay={0.25} className="mt-4 font-display text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-7xl">
            {pizzaria.nome}
          </BlurReveal>

          <WordsStagger delay={0.9} stagger={0.045} className="mt-4 max-w-md justify-center text-base leading-relaxed text-white/90 sm:justify-start sm:text-lg">
            {pizzaria.slogan}
          </WordsStagger>

          <motion.div
            className="mt-4 flex flex-wrap justify-center gap-2 sm:mt-6 sm:justify-start"
            initial="oculto"
            animate="visivel"
            transition={{ staggerChildren: 0.07, delayChildren: 1.4 }}
          >
            {[
              pedidos.ativo && pedidos.modos.includes('entrega') && (
                <Chip key="e" icone={<Bike className="size-4" />}>
                  {pedidos.tempoEntrega} · {pedidos.taxaEntrega > 0 ? brl(pedidos.taxaEntrega) : 'Entrega grátis'}
                </Chip>
              ),
              pedidos.ativo && pedidos.modos.includes('retirada') && (
                <Chip key="r" icone={<ShoppingBag className="size-4" />}>
                  Retirada {pedidos.tempoRetirada}
                </Chip>
              ),
            ]
              .filter(Boolean)
              .map((chip, i) => (
                <motion.div key={i} variants={{ oculto: { opacity: 0, y: 12 }, visivel: { opacity: 1, y: 0 } }}>
                  {chip}
                </motion.div>
              ))}
          </motion.div>
        </div>
      </div>
    </header>
  )
}
