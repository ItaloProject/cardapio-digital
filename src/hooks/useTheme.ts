import { useCallback, useEffect, useState } from 'react'
import { pizzaria } from '@/lib/data'

const CHAVE = 'cardapio:tema'

function lerSalvo() {
  try {
    return localStorage.getItem(CHAVE)
  } catch {
    return null
  }
}

export function useTheme() {
  const [escuro, setEscuro] = useState(() => document.documentElement.classList.contains('dark'))

  // Tema fixo definido pela pizzaria (se o cliente nunca escolheu)
  useEffect(() => {
    const modo = pizzaria.tema.modo
    if (lerSalvo() || modo === 'auto') return
    setEscuro(modo === 'escuro')
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', escuro)
  }, [escuro])

  const alternar = useCallback(() => {
    setEscuro((atual) => {
      const novo = !atual
      try {
        localStorage.setItem(CHAVE, novo ? 'escuro' : 'claro')
      } catch {
        /* sem armazenamento: tudo bem */
      }
      return novo
    })
  }, [])

  return { escuro, alternar }
}
