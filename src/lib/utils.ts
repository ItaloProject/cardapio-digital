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

/** Estilos do PopButton (precisam repetir as variantes dark: para sobrescrever o padrão) */
export const popMarca =
  'bg-brand hover:bg-brand-dark border-brand-dark text-white dark:bg-brand dark:hover:bg-brand-dark dark:border-brand-dark dark:text-white'
export const popVerde =
  'bg-[#25a244] hover:bg-[#1f8a3a] border-[#146a2b] text-white dark:bg-[#25a244] dark:hover:bg-[#1f8a3a] dark:border-[#146a2b] dark:text-white'
