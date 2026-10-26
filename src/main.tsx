import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import App from '@/App'
import { CarrinhoProvider } from '@/context/cart'
import { aplicarDados, CLIENTE, SLUG } from '@/lib/data'
import { buscarPizzaria, dadosValidos, type DadosPizzaria } from '@/lib/supabase'
import { pedidoDaUrl } from '@/lib/pedidos'
import { PedidoPage } from '@/components/PedidoPage'
import './index.css'

const CHAVE_CACHE = `cardapio:${SLUG}:menu`

function lerCache(): DadosPizzaria | null {
  try {
    const bruto = localStorage.getItem(CHAVE_CACHE)
    const dados = bruto ? (JSON.parse(bruto) as DadosPizzaria) : null
    return dadosValidos(dados) ? dados : null
  } catch {
    return null
  }
}

// Dados do build só valem para a pizzaria do build. Para outra loja (?loja=), só mostra depois de carregar.
const cache = lerCache()
const dadosDoBuild = SLUG === CLIENTE
if (cache) aplicarDados(cache)

function Raiz() {
  const [versao, setVersao] = useState(0)
  const [pronto, setPronto] = useState(Boolean(cache) || dadosDoBuild)
  const [naoEncontrado, setNaoEncontrado] = useState(false)

  useEffect(() => {
    let ativo = true
    buscarPizzaria(SLUG).then((dados) => {
      if (!ativo) return
      if (dados) {
        try {
          localStorage.setItem(CHAVE_CACHE, JSON.stringify(dados))
        } catch {
          /* sem armazenamento: tudo bem */
        }
        if (aplicarDados(dados)) setVersao((v) => v + 1)
      }
      if (!dados && !cache && !dadosDoBuild) setNaoEncontrado(true)
      setPronto(true)
    })
    return () => {
      ativo = false
    }
  }, [])

  if (naoEncontrado) {
    return <div className="grid h-dvh place-items-center p-6 text-center text-stone-600">Cardápio não encontrado.</div>
  }
  if (!pronto) {
    return <div className="grid h-dvh place-items-center text-stone-500">Carregando cardápio…</div>
  }
  const pedido = pedidoDaUrl()
  if (pedido) return <PedidoPage id={pedido} />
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
