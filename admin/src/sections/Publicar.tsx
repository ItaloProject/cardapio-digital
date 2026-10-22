import { useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Download, FolderOpen, Loader2, Rocket } from 'lucide-react'
import { api, type Dados, type ResultadoPublicacao } from '../api'
import { Botao, Cartao } from '../ui'

interface Aviso {
  ok: boolean
  texto: string
}

function conferir({ pizzaria: p, cardapio: c }: Dados): Aviso[] {
  const itens = c.categorias.flatMap((cat) => cat.itens.map((i) => ({ cat, i })))
  const semPreco = itens.filter(({ i }) => (typeof i.preco === 'number' ? i.preco <= 0 : !Object.values(i.preco).some((v) => v > 0)))
  const semNome = itens.filter(({ i }) => !i.nome.trim())
  const vazias = c.categorias.filter((cat) => cat.itens.length === 0)
  const wppOk = p.whatsapp.length >= 12 && p.whatsapp !== '5511999999999'
  return [
    { ok: !!p.nome.trim(), texto: 'Nome da pizzaria preenchido' },
    { ok: wppOk, texto: wppOk ? 'WhatsApp dos pedidos configurado' : 'WhatsApp ainda é o número de exemplo ou está incompleto (precisa de 55 + DDD + número)' },
    { ok: itens.length > 0, texto: itens.length > 0 ? `${itens.length} itens no cardápio` : 'Cardápio sem itens' },
    { ok: semPreco.length === 0, texto: semPreco.length ? `Itens sem preço: ${semPreco.slice(0, 4).map(({ i }) => i.nome || 'sem nome').join(', ')}${semPreco.length > 4 ? '…' : ''}` : 'Todos os itens têm preço' },
    { ok: semNome.length === 0, texto: semNome.length ? `${semNome.length} item(ns) sem nome` : 'Todos os itens têm nome' },
    { ok: vazias.length === 0, texto: vazias.length ? `Categorias vazias: ${vazias.map((v) => v.nome).join(', ')}` : 'Nenhuma categoria vazia' },
    { ok: !p.pedidos.ativo || p.pedidos.modos.length > 0, texto: 'Forma de atendimento definida (entrega, retirada ou local)' },
    { ok: p.horarios.length > 0, texto: p.horarios.length ? 'Horários de funcionamento definidos' : 'Sem horários: o cardápio sempre aparece como “Aberto”' },
  ]
}

function tamanho(bytes: number) {
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`
}

export function Publicar({ slug, dados, aoPublicar }: { slug: string; dados: Dados; aoPublicar: () => Promise<void> }) {
  const avisos = useMemo(() => conferir(dados), [dados])
  const pendentes = avisos.filter((a) => !a.ok).length
  const [gerando, setGerando] = useState(false)
  const [resultado, setResultado] = useState<ResultadoPublicacao | null>(null)
  const [erro, setErro] = useState('')

  async function gerar() {
    setGerando(true)
    setErro('')
    setResultado(null)
    try {
      await aoPublicar() // garante que tudo foi salvo
      setResultado(await api.publicar(slug))
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao gerar')
    } finally {
      setGerando(false)
    }
  }

  return (
    <div className="space-y-5">
      <Cartao titulo="Conferência" descricao="Revise antes de entregar para a pizzaria.">
        <ul className="space-y-2">
          {avisos.map((a, i) => (
            <li key={i} className="flex items-start gap-2.5 text-sm">
              {a.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-green-600" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />}
              <span className={a.ok ? 'text-stone-600' : 'font-semibold text-stone-900'}>{a.texto}</span>
            </li>
          ))}
        </ul>
      </Cartao>

      <Cartao titulo="Gerar o site" descricao="Cria uma pasta pronta para publicar (e um .zip para enviar ou arrastar na hospedagem).">
        <Botao variante="primario" onClick={gerar} disabled={gerando} className="h-12 px-6 text-base">
          {gerando ? <Loader2 className="size-5 animate-spin" /> : <Rocket className="size-5" />}
          {gerando ? 'Gerando…' : 'Gerar site para publicar'}
        </Botao>
        {pendentes > 0 && !gerando && <p className="mt-2 text-sm text-amber-700">Há {pendentes} ponto(s) de atenção acima. Você pode gerar mesmo assim.</p>}
        {erro && <p className="mt-3 text-sm font-semibold text-red-600">{erro}</p>}

        {resultado && (
          <div className="mt-5 space-y-3">
            {resultado.ok ? (
              <div className="rounded-xl border border-green-200 bg-green-50 p-4">
                <p className="flex items-center gap-2 font-extrabold text-green-800">
                  <CheckCircle2 className="size-5" /> Site gerado com sucesso
                </p>
                <p className="mt-1 break-all font-mono text-xs text-green-900/80">{resultado.pasta}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Botao onClick={() => api.abrirPasta(slug)}>
                    <FolderOpen className="size-4" /> Abrir pasta
                  </Botao>
                  {resultado.zip && (
                    <a href={api.urlZip(slug)} download>
                      <Botao>
                        <Download className="size-4" /> Baixar {resultado.zip} {resultado.tamanho ? `(${tamanho(resultado.tamanho)})` : ''}
                      </Botao>
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <p className="rounded-xl border border-red-200 bg-red-50 p-4 font-semibold text-red-700">A geração falhou. Veja o registro abaixo.</p>
            )}
            <details className="rounded-xl bg-stone-100 p-3 text-xs">
              <summary className="cursor-pointer font-bold">Registro técnico</summary>
              <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap">{resultado.log}</pre>
            </details>
          </div>
        )}
      </Cartao>

      <Cartao titulo="Como colocar no ar">
        <ol className="list-decimal space-y-2 pl-5 text-sm text-stone-700">
          <li>Gere o site acima e abra a pasta (ou baixe o .zip e descompacte).</li>
          <li>
            Hospedagem gratuita mais simples: <b>Netlify Drop</b> (app.netlify.com/drop) ou <b>Cloudflare Pages</b> — basta arrastar a pasta.
          </li>
          <li>Anote o endereço final (você pode ligar um domínio da pizzaria depois).</li>
          <li>Gere um QR Code com o endereço e entregue para imprimir nas mesas, balcão e embalagens.</li>
        </ol>
        <p className="mt-3 text-xs text-stone-500">Quando editar o cardápio depois, gere o site de novo e publique por cima do anterior.</p>
      </Cartao>
    </div>
  )
}
