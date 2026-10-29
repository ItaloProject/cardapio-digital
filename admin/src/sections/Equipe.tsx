import { useEffect, useState, type FormEvent } from 'react'
import { Loader2, Plus } from 'lucide-react'
import { api, type GarcomPizzaria } from '../api'
import { Botao, Campo, Cartao, Texto, cn } from '../ui'

/** Garçons desta pizzaria: cada um entra com o código da pizzaria, o próprio login e senha. */
export function Equipe({ slug }: { slug: string }) {
  const [garcons, setGarcons] = useState<GarcomPizzaria[] | null>(null)
  const [nome, setNome] = useState('')
  const [login, setLogin] = useState('')
  const [senha, setSenha] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  const recarregar = () => api.garcons(slug).then(setGarcons)

  useEffect(() => {
    let ativo = true
    api
      .garcons(slug)
      .then((lista) => ativo && setGarcons(lista))
      .catch((e) => ativo && setErro(e instanceof Error ? e.message : 'Não foi possível carregar os garçons'))
    return () => {
      ativo = false
    }
  }, [slug])

  async function criar(ev: FormEvent) {
    ev.preventDefault()
    setErro('')
    setOcupado(true)
    try {
      await api.criarGarcom(slug, { nome, login, senha })
      setNome('')
      setLogin('')
      setSenha('')
      await recarregar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível cadastrar o garçom')
    } finally {
      setOcupado(false)
    }
  }

  async function alternarAtivo(g: GarcomPizzaria) {
    setErro('')
    setOcupado(true)
    try {
      await api.atualizarGarcom(slug, g.id, { ativo: !g.ativo })
      await recarregar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível alterar o garçom')
    } finally {
      setOcupado(false)
    }
  }

  async function trocarSenha(g: GarcomPizzaria) {
    const nova = prompt(`Nova senha para ${g.nome} (mínimo 6 caracteres):`)
    if (!nova) return
    setErro('')
    setOcupado(true)
    try {
      await api.atualizarGarcom(slug, g.id, { senha: nova })
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível trocar a senha')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="space-y-5">
      <Cartao titulo="Código da pizzaria" descricao="O garçom digita este código na tela de entrada, em Sou garçom.">
        <div className="flex items-center justify-between gap-3">
          <p className="font-mono text-2xl font-extrabold">{slug}</p>
          <Botao variante="padrao" onClick={() => navigator.clipboard?.writeText(slug)}>
            Copiar código
          </Botao>
        </div>
      </Cartao>

      <Cartao titulo="Novo garçom" descricao="O garçom entra no painel com o código desta pizzaria, o login e a senha que você definir aqui. Não precisa de conta no Muvo.">
        <form onSubmit={criar} className="grid gap-4 sm:grid-cols-3">
          <Campo rotulo="Nome">
            <Texto valor={nome} onChange={setNome} placeholder="Ex.: Ana" maxLength={60} />
          </Campo>
          <Campo rotulo="Login" dica="3 a 30: letras minúsculas, números, ponto ou traço.">
            <Texto valor={login} onChange={(v) => setLogin(v.toLowerCase())} placeholder="ana.garcom" maxLength={30} />
          </Campo>
          <Campo rotulo="Senha inicial" dica="Mínimo 6 caracteres.">
            <Texto valor={senha} onChange={setSenha} type="password" maxLength={72} />
          </Campo>
          <div className="sm:col-span-3">
            <Botao type="submit" disabled={ocupado || !nome.trim() || !login.trim() || senha.length < 6}>
              {ocupado ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Cadastrar garçom
            </Botao>
          </div>
        </form>
        {erro && <p className="mt-3 text-sm font-semibold text-red-600">{erro}</p>}
      </Cartao>

      <Cartao titulo="Garçons">
        {garcons === null ? (
          <p className="text-sm text-stone-500">Carregando…</p>
        ) : garcons.length === 0 ? (
          <p className="text-sm text-stone-500">Nenhum garçom cadastrado.</p>
        ) : (
          <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200">
            {garcons.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className={cn('font-bold', !g.ativo && 'text-stone-400 line-through')}>{g.nome}</p>
                  <p className="text-xs text-stone-500">
                    login: {g.login} {g.ativo ? '' : '· desativado'}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Botao variante="fantasma" disabled={ocupado} onClick={() => trocarSenha(g)}>
                    Trocar senha
                  </Botao>
                  <Botao variante={g.ativo ? 'padrao' : 'primario'} disabled={ocupado} onClick={() => alternarAtivo(g)}>
                    {g.ativo ? 'Desativar' : 'Ativar'}
                  </Botao>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Cartao>
    </div>
  )
}
