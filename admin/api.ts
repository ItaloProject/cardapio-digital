// API local do painel: roda dentro do servidor Vite do admin (bun run admin).
// Só escuta em 127.0.0.1 e só mexe em clientes/<slug> e dist/<slug>.
import { spawn, type ChildProcess } from 'node:child_process'
import {
  cpSync,
  createReadStream,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { basename, extname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'

const raiz = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '')
const clientesDir = join(raiz, 'clientes')
const distDir = join(raiz, 'dist')
const PORTA_PREVIA = 5180
const SLUG = /^[a-z0-9][a-z0-9-]{0,48}$/
const EXT_IMAGEM = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif'])
const MODELO = 'exemplo'

const bun = 'bun' // o mesmo Bun usado para abrir o painel (está no PATH)
const viteBin = join(raiz, 'node_modules', 'vite', 'bin', 'vite.js')

class ErroHttp extends Error {
  status: number
  constructor(status: number, mensagem: string) {
    super(mensagem)
    this.status = status
  }
}

function pasta(slug: string) {
  if (!SLUG.test(slug)) throw new ErroHttp(400, 'Nome de cliente inválido (use letras minúsculas, números e hífen).')
  return join(clientesDir, slug)
}

function existente(slug: string) {
  const dir = pasta(slug)
  if (!existsSync(dir)) throw new ErroHttp(404, 'Cliente não encontrado.')
  return dir
}

function lerJson(arquivo: string) {
  return JSON.parse(readFileSync(arquivo, 'utf8')) as unknown
}

function gravarJson(arquivo: string, dados: unknown) {
  writeFileSync(arquivo, JSON.stringify(dados, null, 2) + '\n', 'utf8')
}

function listarClientes() {
  if (!existsSync(clientesDir)) return []
  return readdirSync(clientesDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && SLUG.test(d.name))
    .map((d) => {
      try {
        const p = lerJson(join(clientesDir, d.name, 'pizzaria.json')) as { nome?: string; logo?: string; tema?: { cor?: string } }
        return { slug: d.name, nome: p.nome ?? d.name, cor: p.tema?.cor ?? '#d62d20', logo: p.logo ?? '🍕' }
      } catch {
        return { slug: d.name, nome: d.name, cor: '#d62d20', logo: '🍕' }
      }
    })
    .sort((a, b) => (a.slug === MODELO ? -1 : b.slug === MODELO ? 1 : a.nome.localeCompare(b.nome)))
}

function lerCorpo(req: IncomingMessage, limite = 20 * 1024 * 1024) {
  return new Promise<Buffer>((resolve, reject) => {
    const partes: Buffer[] = []
    let total = 0
    req.on('data', (c: Buffer) => {
      total += c.length
      if (total > limite) {
        reject(new ErroHttp(413, 'Arquivo grande demais.'))
        req.destroy()
        return
      }
      partes.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(partes)))
    req.on('error', reject)
  })
}

function responder(res: ServerResponse, status: number, corpo: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(corpo))
}

function fotosDe(dir: string) {
  const f = join(dir, 'public', 'fotos')
  return existsSync(f) ? readdirSync(f).filter((n) => EXT_IMAGEM.has(extname(n).toLowerCase())) : []
}

// ---------- processos (prévia e build) ----------

let previa: { slug: string; proc: ChildProcess } | null = null

function matarPrevia() {
  previa?.proc.kill()
  previa = null
}

async function responde(url: string) {
  try {
    const r = await fetch(url)
    return r.status < 500
  } catch {
    return false
  }
}

async function iniciarPrevia(slug: string) {
  const url = `http://127.0.0.1:${PORTA_PREVIA}/`
  if (previa?.slug === slug && !previa.proc.killed && (await responde(url))) return url
  matarPrevia()
  const proc = spawn(bun, ['--bun', viteBin, '--port', String(PORTA_PREVIA), '--strictPort', '--host', '127.0.0.1'], {
    cwd: raiz,
    env: { ...process.env, CLIENTE: slug },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })
  let saida = ''
  const guardar = (d: Buffer) => (saida = (saida + d.toString()).slice(-2000))
  proc.stdout?.on('data', guardar)
  proc.stderr?.on('data', guardar)
  proc.on('error', (e) => guardar(Buffer.from(String(e))))
  previa = { slug, proc }
  proc.on('exit', () => {
    if (previa?.proc === proc) previa = null
  })
  for (let i = 0; i < 60; i++) {
    if (await responde(url)) return url
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new ErroHttp(500, `Não foi possível iniciar a prévia. ${saida.replace(ANSI, '').trim().slice(-400)}`)
}

function executar(cmd: string, args: string[], env: NodeJS.ProcessEnv = process.env) {
  return new Promise<{ codigo: number; saida: string }>((resolve) => {
    const proc = spawn(cmd, args, { cwd: raiz, env, windowsHide: true })
    let saida = ''
    proc.stdout.on('data', (d: Buffer) => (saida += d.toString()))
    proc.stderr.on('data', (d: Buffer) => (saida += d.toString()))
    proc.on('error', (e) => resolve({ codigo: 1, saida: saida + String(e) }))
    proc.on('close', (codigo) => resolve({ codigo: codigo ?? 1, saida }))
  })
}

// eslint-disable-next-line no-control-regex
const ANSI = /\u001b\[[0-9;]*m/g

async function publicar(slug: string) {
  const dir = existente(slug)
  if (!existsSync(join(dir, 'pizzaria.json')) || !existsSync(join(dir, 'cardapio.json'))) {
    throw new ErroHttp(400, 'Cliente sem pizzaria.json/cardapio.json.')
  }
  const build = await executar(bun, ['--bun', viteBin, 'build'], { ...process.env, NODE_ENV: 'production', CLIENTE: slug })
  const log = build.saida.replace(ANSI, '').trim()
  if (build.codigo !== 0) return { ok: false, log }

  const saida = join(distDir, slug)
  const zip = join(distDir, `${slug}.zip`)
  rmSync(zip, { force: true })
  // tar (bsdtar no Windows 10+, Linux e macOS) consegue gerar .zip
  const z = await executar('tar', ['-a', '-cf', zip, '-C', saida, '.'])
  const tamanho = existsSync(zip) ? statSync(zip).size : 0
  return { ok: true, log, pasta: saida, zip: z.codigo === 0 && tamanho > 0 ? `${slug}.zip` : null, tamanho }
}

// ---------- rotas ----------

async function tratar(req: IncomingMessage, res: ServerResponse, slug: string, acao: string, consulta: URLSearchParams) {
  const metodo = req.method ?? 'GET'

  // /api/clientes
  if (!slug) {
    if (metodo === 'GET') return responder(res, 200, listarClientes())
    if (metodo === 'POST') {
      const { slug: novo, copiarDe } = JSON.parse((await lerCorpo(req)).toString() || '{}') as { slug?: string; copiarDe?: string }
      if (!novo) throw new ErroHttp(400, 'Informe o nome do cliente.')
      const destino = pasta(novo)
      if (existsSync(destino)) throw new ErroHttp(409, 'Já existe um cliente com esse nome.')
      cpSync(existente(copiarDe || MODELO), destino, { recursive: true })
      return responder(res, 201, { slug: novo })
    }
    throw new ErroHttp(405, 'Método não permitido.')
  }

  const dir = existente(slug)

  // /api/clientes/:slug
  if (!acao) {
    if (metodo === 'GET') {
      return responder(res, 200, {
        pizzaria: lerJson(join(dir, 'pizzaria.json')),
        cardapio: lerJson(join(dir, 'cardapio.json')),
        fotos: fotosDe(dir),
      })
    }
    if (metodo === 'PUT') {
      const corpo = JSON.parse((await lerCorpo(req)).toString()) as { pizzaria?: unknown; cardapio?: unknown }
      if (corpo.pizzaria) gravarJson(join(dir, 'pizzaria.json'), corpo.pizzaria)
      if (corpo.cardapio) gravarJson(join(dir, 'cardapio.json'), corpo.cardapio)
      return responder(res, 200, { ok: true })
    }
    if (metodo === 'DELETE') {
      if (slug === MODELO) throw new ErroHttp(400, 'O modelo "exemplo" não pode ser excluído.')
      if (previa?.slug === slug) matarPrevia()
      rmSync(dir, { recursive: true, force: true })
      rmSync(join(distDir, slug), { recursive: true, force: true })
      rmSync(join(distDir, `${slug}.zip`), { force: true })
      return responder(res, 200, { ok: true })
    }
  }

  // /api/clientes/:slug/upload?tipo=logo|foto&nome=arquivo.webp
  if (acao === 'upload' && metodo === 'POST') {
    const ext = extname(consulta.get('nome') ?? '').toLowerCase()
    if (!EXT_IMAGEM.has(ext)) throw new ErroHttp(400, 'Formato de imagem não suportado.')
    const corpo = await lerCorpo(req)
    const publica = join(dir, 'public')
    if (consulta.get('tipo') === 'logo') {
      mkdirSync(publica, { recursive: true })
      for (const n of readdirSync(publica)) if (/^logo-\d+\./.test(n)) rmSync(join(publica, n), { force: true })
      const nome = `logo-${Date.now()}${ext}`
      writeFileSync(join(publica, nome), corpo)
      return responder(res, 200, { caminho: `/${nome}` })
    }
    const base = basename(consulta.get('nome') ?? 'foto', ext).replace(/[^a-z0-9-]/gi, '-').toLowerCase().slice(0, 40) || 'foto'
    const nome = `${base}-${Date.now().toString(36)}${ext}`
    mkdirSync(join(publica, 'fotos'), { recursive: true })
    writeFileSync(join(publica, 'fotos', nome), corpo)
    return responder(res, 200, { caminho: `/fotos/${nome}` })
  }

  // /api/clientes/:slug/arquivo?c=/fotos/x.webp  (miniaturas do painel)
  if (acao === 'arquivo' && metodo === 'GET') {
    const publica = join(dir, 'public')
    const alvo = join(publica, (consulta.get('c') ?? '').replace(/^[\\/]+/, ''))
    const ext = extname(alvo).toLowerCase()
    if (!alvo.startsWith(publica + sep) || !EXT_IMAGEM.has(ext) || !existsSync(alvo)) throw new ErroHttp(404, 'Arquivo não encontrado.')
    res.setHeader('Content-Type', ext === '.svg' ? 'image/svg+xml' : `image/${ext === '.jpg' ? 'jpeg' : ext.slice(1)}`)
    return void createReadStream(alvo).pipe(res)
  }

  if (acao === 'previa' && metodo === 'POST') return responder(res, 200, { url: await iniciarPrevia(slug) })
  if (acao === 'publicar' && metodo === 'POST') return responder(res, 200, await publicar(slug))

  if (acao === 'zip' && metodo === 'GET') {
    const zip = join(distDir, `${slug}.zip`)
    if (!existsSync(zip)) throw new ErroHttp(404, 'Gere o site primeiro.')
    res.setHeader('Content-Type', 'application/zip')
    res.setHeader('Content-Disposition', `attachment; filename="${slug}.zip"`)
    return void createReadStream(zip).pipe(res)
  }

  if (acao === 'abrir-pasta' && metodo === 'POST') {
    const alvo = join(distDir, slug)
    if (!existsSync(alvo)) throw new ErroHttp(404, 'Gere o site primeiro.')
    const [cmd, args] =
      process.platform === 'win32' ? ['explorer', [alvo]] : process.platform === 'darwin' ? ['open', [alvo]] : ['xdg-open', [alvo]]
    spawn(cmd, args, { detached: true, stdio: 'ignore' }).unref()
    return responder(res, 200, { ok: true })
  }

  throw new ErroHttp(404, 'Rota não encontrada.')
}

export function painelApi(): Plugin {
  return {
    name: 'painel-api',
    configureServer(server) {
      server.httpServer?.on('close', matarPrevia)
      process.on('exit', matarPrevia)
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        if (!url.pathname.startsWith('/api/')) return next()
        const partes = url.pathname.split('/').filter(Boolean) // ['api', 'clientes', slug?, acao?]
        try {
          await tratar(req, res, partes[2] ?? '', partes[3] ?? '', url.searchParams)
        } catch (e) {
          if (e instanceof ErroHttp) return responder(res, e.status, { erro: e.message })
          console.error(e)
          responder(res, 500, { erro: e instanceof Error ? e.message : 'Erro inesperado' })
        }
      })
    },
  }
}
