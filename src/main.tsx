import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import App from '@/App'
import { CarrinhoProvider } from '@/context/cart'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <CarrinhoProvider>
        <App />
      </CarrinhoProvider>
    </MotionConfig>
  </StrictMode>,
)
