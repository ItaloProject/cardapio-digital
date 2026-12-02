import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function brl(valor: number) {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

/** Minúsculas e sem acento, para busca */
export function normalizar(texto: string) {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Resolve caminhos de fotos/logos (ex: "/fotos/x.jpg") para funcionar em qualquer hospedagem */
export function asset(caminho: string) {
  return /^(https?:)?\/\//.test(caminho) ? caminho : `./${caminho.replace(/^\.?\/+/, '')}`
}

export function hash(texto: string) {
  let h = 0
  for (let i = 0; i < texto.length; i++) h = (h * 31 + texto.charCodeAt(i)) | 0
  return Math.abs(h)
}

/** Marca escura demais para o fundo do tema escuro (contraste abaixo de 2:1): botões nela sumiriam */
export function marcaSomeNoEscuro(cor: string): boolean {
  const hex = cor.trim().replace(/^#/, '')
  const cheio = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex
  if (!/^[0-9a-f]{6}$/i.test(cheio)) return false
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(cheio.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  const luz = 0.2126 * r + 0.7152 * g + 0.0722 * b
  const fundo = 0.0052 // #0f1011
  return (luz + 0.05) / (fundo + 0.05) < 2
}

/** Estilos do PopButton (precisam repetir as variantes dark: para sobrescrever o padrão) */
export const popMarca =
  'bg-brand hover:bg-brand-dark border-brand-dark text-on-brand dark:bg-brand dark:hover:bg-brand-dark dark:border-brand-dark dark:text-on-brand'
export const popVerde =
  'bg-[#25a244] hover:bg-[#1f8a3a] border-[#146a2b] text-white dark:bg-[#25a244] dark:hover:bg-[#1f8a3a] dark:border-[#146a2b] dark:text-white'
