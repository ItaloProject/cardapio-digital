import type { Excecao, Horario } from '@/types'

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
export const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

const SEMANA = 7 * 1440

function minutos(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + (m || 0)
}

interface Janela {
  inicio: number
  fim: number
  fecha: string
  abre: string
}

function janelas(horarios: Horario[]): Janela[] {
  const lista: Janela[] = []
  for (const h of horarios) {
    const abre = minutos(h.abre)
    let fecha = minutos(h.fecha)
    if (fecha <= abre) fecha += 1440 // passa da meia-noite
    for (const d of h.dias) {
      lista.push({ inicio: d * 1440 + abre, fim: d * 1440 + fecha, abre: h.abre, fecha: h.fecha })
    }
  }
  return lista
}

export interface StatusLoja {
  aberto: boolean
  texto: string
}

const FUSO = 'America/Sao_Paulo'
const DIA_INGLES: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }

/** Dia da semana e horário no fuso da pizzaria, independentemente do fuso do aparelho do cliente */
export function horarioNoFuso(agora: Date): { dia: number; hora: number; minuto: number } {
  const partes = new Intl.DateTimeFormat('en-US', { timeZone: FUSO, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(agora)
  const valor = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? ''
  return {
    dia: DIA_INGLES[valor('weekday')] ?? 0,
    hora: Number(valor('hour')) % 24,
    minuto: Number(valor('minute')),
  }
}

/** Data de hoje no fuso da pizzaria, no formato AAAA-MM-DD */
export function dataNoFuso(agora: Date): string {
  return agora.toLocaleDateString('en-CA', { timeZone: FUSO })
}

/** Horários com a data especial de hoje aplicada: fechado remove o dia; horário próprio substitui o dia */
export function horariosEfetivos(horarios: Horario[], excecoes: Excecao[] = [], agora = new Date()): Horario[] {
  const excecao = excecoes.find((e) => e.data === dataNoFuso(agora))
  if (!excecao) return horarios
  const { dia } = horarioNoFuso(agora)
  const semHoje = horarios.map((h) => ({ ...h, dias: h.dias.filter((d) => d !== dia) })).filter((h) => h.dias.length > 0)
  if (excecao.fechado) return semHoje
  if (!excecao.abre || !excecao.fecha) return horarios
  return [...semHoje, { abre: excecao.abre, fecha: excecao.fecha, dias: [dia] }]
}

export function statusAgora(horarios: Horario[], agora = new Date(), excecoes: Excecao[] = []): StatusLoja {
  const excecao = excecoes.find((e) => e.data === dataNoFuso(agora))
  if (excecao?.fechado) return { aberto: false, texto: excecao.motivo ? `Fechado hoje · ${excecao.motivo}` : 'Fechado hoje' }
  if (!horarios.length) return { aberto: true, texto: 'Aberto' }
  const { dia, hora, minuto } = horarioNoFuso(agora)
  const t = dia * 1440 + hora * 60 + minuto
  const lista = janelas(horariosEfetivos(horarios, excecoes, agora))

  for (const j of lista) {
    for (const offset of [0, SEMANA]) {
      if (t + offset >= j.inicio && t + offset < j.fim) {
        return { aberto: true, texto: `Aberto agora · até ${j.fecha}` }
      }
    }
  }

  let melhor: { delta: number; janela: Janela } | null = null
  for (const j of lista) {
    let delta = j.inicio - t
    if (delta <= 0) delta += SEMANA
    if (!melhor || delta < melhor.delta) melhor = { delta, janela: j }
  }
  if (!melhor) return { aberto: false, texto: 'Fechado' }

  const diaAbertura = Math.floor(((t + melhor.delta) % SEMANA) / 1440)
  const hoje = dia
  const quando =
    diaAbertura === hoje && melhor.delta < 1440
      ? 'hoje'
      : diaAbertura === (hoje + 1) % 7
        ? 'amanhã'
        : DIAS[diaAbertura]
  return { aberto: false, texto: `Fechado · abre ${quando} às ${melhor.janela.abre}` }
}

/** Resumo para o rodapé: "Ter a Dom · 18:00 às 23:00" */
export function resumoHorarios(horarios: Horario[]) {
  return horarios.map((h) => {
    const dias = [...h.dias].sort((a, b) => a - b)
    const seguidos = dias.every((d, i) => i === 0 || d === dias[i - 1] + 1)
    const rotulo =
      dias.length === 1
        ? DIAS_CURTOS[dias[0]]
        : seguidos && dias.length > 2
          ? `${DIAS_CURTOS[dias[0]]} a ${DIAS_CURTOS[dias[dias.length - 1]]}`
          : dias.map((d) => DIAS_CURTOS[d]).join(', ')
    return { dias: rotulo, horas: `${h.abre} às ${h.fecha}` }
  })
}

/** Faixas de horário de hoje (no fuso da pizzaria), ex.: ["18:00 às 23:00"]. Lista vazia = fechado hoje. */
export function horariosDeHoje(horarios: Horario[], agora = new Date(), excecoes: Excecao[] = []): string[] {
  const { dia } = horarioNoFuso(agora)
  return horariosEfetivos(horarios, excecoes, agora)
    .filter((h) => h.dias.includes(dia))
    .map((h) => `${h.abre} às ${h.fecha}`)
}

/** Horários que o cliente pode agendar: a cada 30 minutos, nos próximos `dias` dias, com a loja aberta e pelo menos 30 min à frente */
export function horariosAgendaveis(horarios: Horario[], excecoes: Excecao[] = [], agora = new Date(), dias = 7): { valor: string; rotulo: string }[] {
  const FUSO_BR = 'America/Sao_Paulo'
  const minimo = agora.getTime() + 30 * 60_000
  const hoje = Date.parse(`${dataNoFuso(agora)}T00:00:00-03:00`)
  const opcoes: { valor: string; rotulo: string }[] = []

  for (let d = 0; d < dias; d++) {
    const inicioDia = hoje + d * 86_400_000
    const data = new Date(inicioDia + 12 * 3_600_000).toLocaleDateString('en-CA', { timeZone: FUSO_BR })
    const diaSemana = horarioNoFuso(new Date(inicioDia + 12 * 3_600_000)).dia
    const excecao = excecoes.find((e) => e.data === data)
    if (excecao?.fechado) continue
    const janelas = excecao?.abre && excecao?.fecha ? [{ abre: excecao.abre, fecha: excecao.fecha }] : horarios.filter((h) => h.dias.includes(diaSemana))
    // Sem horário cadastrado, a loja está sempre aberta: oferece o dia inteiro
    const faixas = horarios.length === 0 && !excecao ? [{ abre: '00:00', fecha: '24:00' }] : janelas

    for (const f of faixas) {
      const ini = minutos(f.abre)
      let fim = minutos(f.fecha)
      if (fim <= ini) fim += 1440
      for (let t = ini; t < fim; t += 30) {
        const instante = inicioDia + t * 60_000
        if (instante < minimo) continue
        const rotulo = new Date(instante).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: FUSO_BR })
        opcoes.push({ valor: new Date(instante).toISOString(), rotulo: rotulo.replace(',', '') })
      }
    }
  }
  return opcoes.filter((o, i, lista) => lista.findIndex((x) => x.valor === o.valor) === i).sort((a, b) => a.valor.localeCompare(b.valor))
}
