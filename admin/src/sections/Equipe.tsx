import { useEffect, useState, type FormEvent } from 'react'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { api, type MembroEquipe } from '../api'
import { Botao, Campo, Cartao, Texto, entrada } from '../ui'

const PAPEL_ROTULO: Record<MembroEquipe['papel'], string> = { dono: 'Dono', garcom: 'Garçom' }

/** Quem trabalha nesta pizzaria. O garçom entra com a conta do Muvo de mesmo e-mail. */
export function Equipe({ slug }: { slug: string }) {
  const [voce, setVoce] = useState<'admin' | 'dono' | 'garcom' | null>(null)
  const [membros, setMembros] = useState<MembroEquipe[] | null>(null)
  const [email, setEmail] = useState('')
  const [papel, setPapel] = useState<'garcom' | 'dono'>('garcom')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  const podeGerenciar = voce === 'admin' || voce === 'dono'

  const recarregar = () =>
    api.equipe(slug).then((r) => {
      setVoce(r.voce)
      setMembros(r.membros)
    })

  useEffect(() => {
    let ativo = true
    api
      .equipe(slug)
      .then((r) => {
        if (!ativo) return
        setVoce(r.voce)
        setMembros(r.membros)
      })
      .catch((e) => ativo && setErro(e instanceof Error ? e.message : 'Não foi possível carregar a equipe'))
    return () => {
      ativo = false
    }
  }, [slug])

  async function adicionar(ev: FormEvent) {
    ev.preventDefault()
    setErro('')
    setOcupado(true)
    try {
      await api.adicionarMembro(slug, email, papel)
      setEmail('')
      await recarregar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível adicionar')
    } finally {
      setOcupado(false)
    }
  }

  async function remover(m: MembroEquipe) {
    setErro('')
    setOcupado(true)
    try {
      await api.removerMembro(slug, m.email)
      await recarregar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível remover')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="space-y-5">
      {podeGerenciar && (
        <Cartao titulo="Adicionar pessoa" descricao="O garçom precisa ter conta no Muvo com este mesmo e-mail.">
          <form onSubmit={adicionar} className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Campo rotulo="E-mail">
                <Texto valor={email} onChange={setEmail} placeholder="garcom@exemplo.com" type="email" />
              </Campo>
            </div>
            <Campo rotulo="Papel">
              <select value={papel} onChange={(e) => setPapel(e.target.value as 'garcom' | 'dono')} className={entrada}>
                <option value="garcom">Garçom</option>
                {voce === 'admin' && <option value="dono">Dono</option>}
              </select>
            </Campo>
            <div className="sm:col-span-3">
              <Botao type="submit" disabled={ocupado || !email.trim()}>
                {ocupado ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Adicionar
              </Botao>
            </div>
          </form>
          {erro && <p className="mt-3 text-sm font-semibold text-red-600">{erro}</p>}
        </Cartao>
      )}

      {!podeGerenciar && erro && <p className="text-sm font-semibold text-red-600">{erro}</p>}

      <Cartao titulo="Equipe">
        {membros === null ? (
          <p className="text-sm text-stone-500">Carregando…</p>
        ) : membros.length === 0 ? (
          <p className="text-sm text-stone-500">Ninguém além do administrador.</p>
        ) : (
          <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200">
            {membros.map((m) => (
              <li key={`${m.papel}-${m.email}`} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-bold">{m.email}</p>
                  <p className="text-xs text-stone-500">{PAPEL_ROTULO[m.papel]}</p>
                </div>
                {podeGerenciar && (
                  <button
                    type="button"
                    aria-label={`Remover ${m.email}`}
                    disabled={ocupado}
                    onClick={() => remover(m)}
                    className="shrink-0 text-stone-400 hover:text-red-600 disabled:opacity-50"
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Cartao>
    </div>
  )
}
