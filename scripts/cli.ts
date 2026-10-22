// Uso:
//   bun run dev [cliente]        -> servidor de desenvolvimento
//   bun run build [cliente]      -> gera dist/<cliente>/ pronto para publicar
//   bun run preview [cliente]    -> testa o build localmente
//   bun run novo <cliente>       -> cria clientes/<cliente> a partir do modelo "exemplo"
//   bun run admin                -> abre o painel de administração (editar tudo e publicar)
import { cpSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const raiz = join(import.meta.dirname, '..')
const [comando, argSlug] = process.argv.slice(2)
const slug = (argSlug ?? process.env.CLIENTE ?? 'exemplo').trim()

function listarClientes() {
  return readdirSync(join(raiz, 'clientes'), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
}

function ajuda() {
  console.log(`
Cardápio Digital

  bun run dev [cliente]       Abre o cardápio no navegador
  bun run build [cliente]     Gera dist/<cliente>/ para publicar
  bun run preview [cliente]   Testa o build gerado
  bun run novo <cliente>      Cria uma nova pizzaria (copia o modelo "exemplo")
  bun run admin               Painel de administração (editar, pré-visualizar e publicar)

Clientes existentes: ${listarClientes().join(', ') || '(nenhum)'}
`)
}

if (comando === 'novo') {
  if (!argSlug || !/^[a-z0-9-]+$/.test(argSlug)) {
    console.error('Informe um nome simples, só com letras minúsculas, números e hífen. Ex: bun run novo pizzaria-do-ze')
    process.exit(1)
  }
  const destino = join(raiz, 'clientes', argSlug)
  if (existsSync(destino)) {
    console.error(`A pasta clientes/${argSlug} já existe.`)
    process.exit(1)
  }
  cpSync(join(raiz, 'clientes', 'exemplo'), destino, { recursive: true })
  console.log(`\n✔ Criado clientes/${argSlug}\n`)
  console.log('Próximos passos:')
  console.log(`  1. Edite clientes/${argSlug}/pizzaria.json  (nome, WhatsApp, horários, cor)`)
  console.log(`  2. Edite clientes/${argSlug}/cardapio.json  (categorias, sabores e preços)`)
  console.log(`  3. Coloque as fotos em clientes/${argSlug}/public/fotos`)
  console.log(`  4. bun run dev ${argSlug}   (ver no navegador)`)
  console.log(`  5. bun run build ${argSlug} (gerar o site em dist/${argSlug})\n`)
  process.exit(0)
}

if (comando === 'admin') {
  const proc = Bun.spawn(['bunx', '--bun', 'vite', '--config', 'admin/vite.config.ts', '--open'], {
    cwd: raiz,
    stdio: ['inherit', 'inherit', 'inherit'],
  })
  process.exit(await proc.exited)
}

if (!['dev', 'build', 'preview'].includes(comando ?? '')) {
  ajuda()
  process.exit(comando ? 1 : 0)
}

if (!existsSync(join(raiz, 'clientes', slug))) {
  console.error(`Cliente "${slug}" não encontrado em clientes/.`)
  console.error(`Disponíveis: ${listarClientes().join(', ')}`)
  process.exit(1)
}

const args =
  comando === 'build'
    ? ['bunx', '--bun', 'vite', 'build']
    : ['bunx', '--bun', 'vite', comando!]

console.log(`→ cliente: ${slug}`)
const proc = Bun.spawn(args, {
  cwd: raiz,
  env: { ...process.env, CLIENTE: slug },
  stdio: ['inherit', 'inherit', 'inherit'],
})
process.exit(await proc.exited)
