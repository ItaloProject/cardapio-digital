// Prévia de link (WhatsApp, Instagram, iMessage): cada pizzaria aparece com o próprio nome e logo.
// Os robôs de prévia não executam JavaScript, então as tags são inseridas aqui, antes da página sair.

const SUPABASE_URL = 'https://aaqncftmaopufegtpmkd.supabase.co'
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFhcW5jZnRtYW9wdWZlZ3RwbWtkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI3NjIyMTEsImV4cCI6MjEwODMzODIxMX0.Z7J5gjvZKqR0zNxRj6nmD6yshz6MewwX2_7SMDJJZT8'

const SLUG = /^[a-z0-9][a-z0-9-]{0,48}$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const cabecalhos = {
  apikey: SUPABASE_ANON,
  Authorization: `Bearer ${SUPABASE_ANON}`,
  'Content-Type': 'application/json',
}

async function buscarPizzaria(slug) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/pizzarias?slug=eq.${encodeURIComponent(slug)}&select=pizzaria&limit=1`, {
    headers: cabecalhos,
  })
  if (!r.ok) return null
  const [linha] = await r.json()
  return linha?.pizzaria ?? null
}

async function buscarPedido(id) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/pedido_publico`, {
    method: 'POST',
    headers: cabecalhos,
    body: JSON.stringify({ p_id: id }),
  })
  if (!r.ok) return null
  return (await r.json()) ?? null
}

const escapar = (texto) =>
  String(texto)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

export async function onRequest({ request, next }) {
  const resposta = await next()
  const tipo = resposta.headers.get('content-type') || ''
  if (request.method !== 'GET' || !tipo.includes('text/html')) return resposta

  const url = new URL(request.url)
  const slug = url.searchParams.get('loja') ?? 'exemplo'
  const pedido = url.searchParams.get('pedido')
  if (!SLUG.test(slug)) return resposta

  let pizzaria = null
  try {
    pizzaria = await buscarPizzaria(slug)
  } catch {
    pizzaria = null
  }
  if (!pizzaria?.nome) return resposta

  let titulo = pizzaria.nome
  let descricao = `${String(pizzaria.slogan ?? '').replace(/[.!?]+$/, '')}. Peça pelo cardápio digital.`
  if (pedido && UUID.test(pedido)) {
    try {
      const p = await buscarPedido(pedido)
      if (p?.numero) {
        titulo = `Pedido #${p.numero} · ${pizzaria.nome}`
        descricao = 'Acompanhe seu pedido e pague pelo Pix.'
      }
    } catch {
      /* sem pedido: prévia da pizzaria */
    }
  }

  // Logo enviada pela pizzaria (URL pública) ou o ícone do Muvo
  const logo = String(pizzaria.logo ?? '')
  const imagem = /^https?:\/\//.test(logo) ? logo : `${url.origin}/icon-512.png`

  const tags = [
    ['og:type', 'website'],
    ['og:site_name', 'Cardápio Digital'],
    ['og:title', titulo],
    ['og:description', descricao],
    ['og:image', imagem],
    ['og:url', url.toString()],
  ]
  const html = tags.map(([p, c]) => `<meta property="${p}" content="${escapar(c)}">`).join('')

  return new HTMLRewriter()
    .on('meta[property^="og:"]', {
      element(el) {
        el.remove()
      },
    })
    .on('title', {
      element(el) {
        el.setInnerContent(`${titulo} · Cardápio Digital`)
      },
    })
    .on('head', {
      element(el) {
        el.append(html, { html: true })
      },
    })
    .transform(resposta)
}
