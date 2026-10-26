// Service worker do painel: recebe as notificações de pedido novo, mesmo com o painel fechado.

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let dados = { title: 'Novo pedido', body: '', url: './' }
  try {
    dados = { ...dados, ...event.data.json() }
  } catch {
    /* mensagem sem JSON: mostra o aviso padrão */
  }
  event.waitUntil(
    self.registration.showNotification(dados.title, {
      body: dados.body,
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: 'novo-pedido',
      renotify: true,
      data: { url: dados.url },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const destino = event.notification.data?.url || './'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((janelas) => {
      const aberta = janelas.find((j) => 'focus' in j)
      if (aberta) return aberta.focus()
      return self.clients.openWindow(destino)
    }),
  )
})
