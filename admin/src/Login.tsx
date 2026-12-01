import { useState } from 'react'
import { Loader2, LogIn } from 'lucide-react'
import { api, ContaEmUso, type Sessao } from './api'
import { Botao, Campo, Texto } from './ui'
import muvoLogo from '@/assets/muvo-logo.png'

/** Entrada do dono e do admin (usuário do Muvo) ou do garçom (código da pizzaria, login e senha dele). */
export function Login({ onEntrou }: { onEntrou: (sessao: Sessao) => void }) {
  const [modo, setModo] = useState<'muvo' | 'garcom'>('muvo')
  const [usuario, setUsuario] = useState('')
  const [senha, setSenha] = useState('')
  const [codigo, setCodigo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  // Conta do Muvo já aberta em outro dispositivo: nome do dispositivo, para confirmar a troca
  const [conflito, setConflito] = useState<string | null>(null)

  async function entrar(forcar = false) {
    setErro('')
    setConflito(null)
    setOcupado(true)
    try {
      if (modo === 'garcom') {
        if (!codigo.trim() || !usuario.trim() || !senha) throw new Error('Digite o código da pizzaria, seu login e sua senha.')
        onEntrou(await api.entrarGarcom(codigo.trim().toLowerCase(), usuario.trim(), senha))
      } else {
        if (!usuario.trim() || !senha) throw new Error('Digite seu e-mail ou usuário e a senha.')
        onEntrou(await api.entrar(usuario.trim(), senha, forcar))
      }
    } catch (e) {
      if (e instanceof ContaEmUso) setConflito(e.dispositivo)
      else setErro(e instanceof Error ? e.message : 'Não foi possível entrar')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-stone-100 p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          entrar()
        }}
        className="w-full max-w-sm space-y-5 rounded-2xl bg-white p-6 shadow-lg"
      >
        <div className="flex items-center gap-3">
          <img src={muvoLogo} alt="Muvo" className="size-11 rounded-xl bg-white object-contain p-1 ring-1 ring-stone-200" />
          <div>
            <p className="font-extrabold">Painel do Cardápio</p>
            <p className="text-sm text-stone-500">{modo === 'garcom' ? 'Entrada do garçom' : 'Entre com seu e-mail ou usuário'}</p>
          </div>
        </div>

        {modo === 'garcom' && (
          <Campo rotulo="Código da pizzaria" dica="Ex.: exemplo">
            <Texto valor={codigo} onChange={setCodigo} placeholder="codigo-da-pizzaria" />
          </Campo>
        )}
        <Campo rotulo={modo === 'garcom' ? 'Login do garçom' : 'E-mail ou usuário'}>
          <Texto valor={usuario} onChange={setUsuario} placeholder={modo === 'garcom' ? 'seu.login' : 'dono@pizzaria.com'} autoComplete="username" />
        </Campo>
        <Campo rotulo="Senha">
          <Texto valor={senha} onChange={setSenha} type="password" autoComplete="current-password" />
        </Campo>

        {erro && <p className="text-sm font-semibold text-red-600">{erro}</p>}

        {conflito && (
          <div role="alertdialog" aria-live="polite" className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4">
            <p className="text-sm font-bold text-stone-900">Esta conta já está conectada em outro dispositivo</p>
            <p className="text-xs text-stone-600">
              Aberta em: {conflito}. Se continuar, esse dispositivo será desconectado e você entra aqui.
            </p>
            <div className="flex flex-col gap-2">
              <Botao variante="primario" disabled={ocupado} onClick={() => entrar(true)} className="w-full">
                {ocupado && <Loader2 className="size-4 animate-spin" />}
                Desconectar o outro e entrar aqui
              </Botao>
              <Botao variante="padrao" disabled={ocupado} onClick={() => setConflito(null)} className="w-full">
                Cancelar
              </Botao>
            </div>
          </div>
        )}

        <Botao type="submit" variante="primario" disabled={ocupado} className="w-full">
          {ocupado ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />}
          Entrar
        </Botao>

        <button
          type="button"
          onClick={() => {
            setErro('')
            setModo(modo === 'garcom' ? 'muvo' : 'garcom')
          }}
          className="w-full text-center text-sm font-bold text-stone-500 hover:text-stone-900"
        >
          {modo === 'garcom' ? 'Sou dono ou admin: entrar com e-mail' : 'Sou garçom: entrar com o código da pizzaria'}
        </button>
      </form>
    </div>
  )
}
