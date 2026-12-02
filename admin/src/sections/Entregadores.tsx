import { useEffect, useState, type FormEvent } from 'react'
import { Loader2, Plus } from 'lucide-react'
import { api, type DadosEntregador, type Entregador } from '../api'
import { Botao, Campo, Cartao, Texto, cn, entrada } from '../ui'

const VEICULOS: { id: string; rotulo: string }[] = [
  { id: '', rotulo: 'Não informar' },
  { id: 'moto', rotulo: 'Moto' },
  { id: 'bike', rotulo: 'Bike' },
  { id: 'carro', rotulo: 'Carro' },
]
const VAZIO: DadosEntregador = { nome: '', telefone: '', veiculo: '' }

/** Quem faz as entregas da pizzaria. Desativado some da lista de escolha, mas o histórico fica. */
export function Entregadores({ slug }: { slug: string }) {
  const [lista, setLista] = useState<Entregador[] | null>(null)
  const [form, setForm] = useState<DadosEntregador>(VAZIO)
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const [excluindoId, setExcluindoId] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    api
      .entregadores(slug)
      .then((l) => ativo && setLista(l))
      .catch((e) => ativo && setErro(e instanceof Error ? e.message : 'Não foi possível carregar os entregadores'))
    return () => {
      ativo = false
    }
  }, [slug])

  const recarregar = () => api.entregadores(slug).then(setLista)

  function editar(e: Entregador) {
    setEditandoId(e.id)
    setForm({ nome: e.nome, telefone: e.telefone ?? '', veiculo: e.veiculo ?? '' })
    setErro('')
  }

  function cancelar() {
    setEditandoId(null)
    setForm(VAZIO)
    setErro('')
  }

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    if (!form.nome.trim()) return setErro('Informe o nome do entregador.')
    setOcupado(true)
    setErro('')
    try {
      if (editandoId) await api.editarEntregador(slug, editandoId, form)
      else await api.criarEntregador(slug, form)
      cancelar()
      await recarregar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar')
    } finally {
      setOcupado(false)
    }
  }

  async function alternarAtivo(e: Entregador) {
    setOcupado(true)
    setErro('')
    try {
      await api.editarEntregador(slug, e.id, { ativo: !e.ativo })
      await recarregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível alterar o entregador')
    } finally {
      setOcupado(false)
    }
  }

  async function excluir(e: Entregador) {
    setOcupado(true)
    setErro('')
    try {
      await api.excluirEntregador(slug, e.id)
      if (editandoId === e.id) cancelar()
      setExcluindoId(null)
      await recarregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível excluir o entregador')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="space-y-5">
      <Cartao titulo={editandoId ? 'Editar entregador' : 'Novo entregador'} descricao="Quem sai com as entregas. Desativado não aparece para novos pedidos.">
        <form onSubmit={salvar} className="grid gap-4 sm:grid-cols-3">
          <Campo rotulo="Nome">
            <Texto valor={form.nome} onChange={(v) => setForm({ ...form, nome: v })} placeholder="Ex.: João" maxLength={60} />
          </Campo>
          <Campo rotulo="Telefone (WhatsApp)" dica="Opcional.">
            <Texto valor={form.telefone} onChange={(v) => setForm({ ...form, telefone: v })} placeholder="(11) 99999-9999" type="tel" />
          </Campo>
          <Campo rotulo="Veículo">
            <select value={form.veiculo} onChange={(e) => setForm({ ...form, veiculo: e.target.value })} className={entrada}>
              {VEICULOS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.rotulo}
                </option>
              ))}
            </select>
          </Campo>
          <div className="flex items-center gap-2 sm:col-span-3">
            <Botao type="submit" disabled={ocupado}>
              {ocupado && <Loader2 className="size-4 animate-spin" />}
              {editandoId ? 'Salvar' : (
                <>
                  <Plus className="size-4" /> Adicionar
                </>
              )}
            </Botao>
            {editandoId && (
              <Botao type="button" variante="fantasma" onClick={cancelar}>
                Cancelar
              </Botao>
            )}
          </div>
        </form>
        {erro && <p className="mt-3 text-sm font-semibold text-red-600">{erro}</p>}
      </Cartao>

      <Cartao titulo="Entregadores cadastrados">
        {lista === null ? (
          <p className="text-sm text-stone-500">Carregando…</p>
        ) : lista.length === 0 ? (
          <p className="text-sm text-stone-500">Nenhum entregador cadastrado.</p>
        ) : (
          <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200">
            {lista.map((e) => {
              const veiculo = VEICULOS.find((v) => v.id === (e.veiculo ?? ''))?.rotulo
              return (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className={cn('font-bold', !e.ativo && 'text-stone-400 line-through')}>{e.nome}</p>
                    <p className="text-xs text-stone-500">{[veiculo, e.telefone].filter(Boolean).join(' · ') || 'Sem veículo nem telefone'}</p>
                  </div>
                  {excluindoId === e.id ? (
                    <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
                      <span className="text-xs text-stone-600">Excluir de vez? Pedidos antigos ficam sem o nome.</span>
                      <Botao variante="fantasma" onClick={() => setExcluindoId(null)}>
                        Não
                      </Botao>
                      <Botao variante="perigo" disabled={ocupado} onClick={() => excluir(e)}>
                        Sim, excluir
                      </Botao>
                    </div>
                  ) : (
                    <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                      <Botao variante="fantasma" onClick={() => editar(e)}>
                        Editar
                      </Botao>
                      <Botao variante={e.ativo ? 'padrao' : 'primario'} disabled={ocupado} onClick={() => alternarAtivo(e)}>
                        {e.ativo ? 'Desativar' : 'Ativar'}
                      </Botao>
                      <Botao variante="perigo" disabled={ocupado} onClick={() => setExcluindoId(e.id)}>
                        Excluir
                      </Botao>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Cartao>
    </div>
  )
}
