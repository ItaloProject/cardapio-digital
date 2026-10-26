import { useState } from 'react'
import { Loader2, LogIn } from 'lucide-react'
import { api, type Sessao } from './api'
import { Botao, Campo, Texto } from './ui'
import muvoLogo from '@/assets/muvo-logo.png'

/** Entrada com o mesmo usuário e senha do Muvo. */
export function Login({ onEntrou }: { onEntrou: (sessao: Sessao) => void }) {
  const [usuario, setUsuario] = useState('')
  const [senha, setSenha] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  async function entrar() {
    setErro('')
    if (!usuario.trim() || !senha) return setErro('Digite usuário e senha.')
    setOcupado(true)
    try {
      onEntrou(await api.entrar(usuario.trim(), senha))
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível entrar')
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
            <p className="text-sm text-stone-500">Entre com o seu usuário do Muvo</p>
          </div>
        </div>

        <Campo rotulo="Usuário">
          <Texto valor={usuario} onChange={setUsuario} placeholder="seu.usuario" />
        </Campo>
        <Campo rotulo="Senha">
          <Texto valor={senha} onChange={setSenha} type="password" />
        </Campo>

        {erro && <p className="text-sm font-semibold text-red-600">{erro}</p>}

        <Botao type="submit" variante="primario" disabled={ocupado} className="w-full">
          {ocupado ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />}
          Entrar
        </Botao>
      </form>
    </div>
  )
}
