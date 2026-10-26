import { createRoot } from 'react-dom/client'
import App from './App'
import './admin.css'

createRoot(document.getElementById('root')!).render(<App />)

// Service worker: recebe as notificações de pedido novo
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined)
  })
}
