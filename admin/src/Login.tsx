import { useState } from 'react'
import { Loader2, Mail } from 'lucide-react'
import { api } from './api'
import { Botao, Campo, Texto } from './ui'

/** Entrada por código enviado ao e-mail. Sem senha. */
export function Login({ onEntrou }: { onEntrou: (email: string) => void }) {
  const [email, setEmail] = useState('')
  const [codigo, setCodigo] = useState('')
  const [etapa, setEtapa] = useState<'email' | 'codigo'>('email')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  async function enviarCodigo() {
    setErro('')
    const limpo = email.trim().toLowerCase()
    if (!limpo.includes('@')) return setErro('Digite um e-mail válido.')
    setOcupado(true)
    try {
      await api.entrar(limpo)
      setEtapa('codigo')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao enviar o código')
    } finally {
      setOcupado(false)
    }
  }

  async function confirmar() {
    setErro('')
    setOcupado(true)
    try {
      const limpo = email.trim().toLowerCase()
      await api.confirmar(limpo, codigo)
      onEntrou(limpo)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Código inválido')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-stone-100 p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          etapa === 'email' ? enviarCodigo() : confirmar()
        }}
        className="w-full max-w-sm space-y-5 rounded-2xl bg-white p-6 shadow-lg"
      >
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-acc text-xl text-white">🍕</span>
          <div>
            <p className="font-extrabold">Painel do Cardápio</p>
            <p className="text-sm text-stone-500">Entre com o seu e-mail</p>
          </div>
        </div>

        {etapa === 'email' ? (
          <Campo rotulo="E-mail" dica="Você recebe um código de 6 números. Não precisa de senha.">
            <Texto valor={email} onChange={setEmail} placeholder="voce@email.com" type="email" />
          </Campo>
        ) : (
          <Campo rotulo="Código recebido por e-mail" dica={`Enviado para ${email.trim().toLowerCase()}`}>
            <Texto valor={codigo} onChange={setCodigo} placeholder="123456" maxLength={8} className="text-center text-lg tracking-widest" />
          </Campo>
        )}

        {erro && <p className="text-sm font-semibold text-red-600">{erro}</p>}

        <Botao type="submit" variante="primario" disabled={ocupado} className="w-full">
          {ocupado ? <Loader2 className="size-4 animate-spin" /> : <Mail className="size-4" />}
          {etapa === 'email' ? 'Enviar código' : 'Entrar'}
        </Botao>
        {etapa === 'codigo' && (
          <button type="button" onClick={() => setEtapa('email')} className="w-full text-sm font-semibold text-stone-500 hover:text-stone-800">
            Usar outro e-mail
          </button>
        )}
      </form>
    </div>
  )
}
