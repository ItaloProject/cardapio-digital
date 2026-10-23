import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import App from '@/App'
import { CarrinhoProvider } from '@/context/cart'
import { aplicarDados, CLIENTE } from '@/lib/data'
import { buscarPizzaria, dadosValidos, type DadosPizzaria } from '@/lib/supabase'
import './index.css'

const CHAVE_CACHE = `cardapio:${CLIENTE}:menu`

function lerCache(): DadosPizzaria | null {
  try {
    const bruto = localStorage.getItem(CHAVE_CACHE)
    const dados = bruto ? (JSON.parse(bruto) as DadosPizzaria) : null
    return dadosValidos(dados) ? dados : null
  } catch {
    return null
  }
}

// Mostra logo o último cardápio conhecido (cache ou build) e atualiza com o do Supabase em seguida.
const cache = lerCache()
if (cache) aplicarDados(cache)

function Raiz() {
  const [versao, setVersao] = useState(0)

  useEffect(() => {
    let ativo = true
    buscarPizzaria(CLIENTE).then((dados) => {
      if (!ativo || !dados) return
      try {
        localStorage.setItem(CHAVE_CACHE, JSON.stringify(dados))
      } catch {
        /* sem armazenamento: tudo bem */
      }
      if (aplicarDados(dados)) setVersao((v) => v + 1)
    })
    return () => {
      ativo = false
    }
  }, [])

  return <App key={versao} />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <CarrinhoProvider>
        <Raiz />
      </CarrinhoProvider>
    </MotionConfig>
  </StrictMode>,
)
