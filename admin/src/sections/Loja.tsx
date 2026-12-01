import type { Pizzaria } from '@/types'
import { Botao, Campo, Cartao, Imagem, Segmentado, Texto, cn } from '../ui'

const CORES = ['#d62d20', '#e8590c', '#c92a2a', '#2b8a3e', '#0b7285', '#862e9c', '#1c1917', '#b7791f']

interface Props {
  slug: string
  pizzaria: Pizzaria
  onChange: (p: Pizzaria) => void
}

export function Loja({ slug, pizzaria: p, onChange }: Props) {
  const set = <K extends keyof Pizzaria>(k: K, v: Pizzaria[K]) => onChange({ ...p, [k]: v })
  const logoImagem = /\.(png|jpe?g|svg|webp)$/i.test(p.logo)

  return (
    <div className="space-y-5">
      <Cartao titulo="Identidade" descricao="Nome, frase de destaque e logomarca.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Nome da pizzaria">
            <Texto valor={p.nome} onChange={(v) => set('nome', v)} placeholder="Ex: Pizzaria do Zé" />
          </Campo>
          <Campo rotulo="Slogan">
            <Texto valor={p.slogan} onChange={(v) => set('slogan', v)} placeholder="Ex: A melhor pizza da cidade" />
          </Campo>
        </div>

        <div className="mt-5 flex flex-wrap items-start gap-6">
          <div>
            <span className="mb-1 block text-[13px] font-bold text-stone-700">Logomarca</span>
            <Imagem slug={slug} tipo="logo" valor={logoImagem ? p.logo : undefined} onChange={(c) => set('logo', c ?? '')} maximo={512} tamanho="size-28" />
          </div>
          <div className="min-w-56 flex-1">
            <Campo rotulo="…ou use um emoji" dica="Aparece quando não há imagem de logo. Deixe em branco para não mostrar ícone.">
              <Texto valor={logoImagem ? '' : p.logo} onChange={(v) => set('logo', v.trim())} placeholder="Sem ícone" maxLength={4} className="max-w-28 text-xl" />
            </Campo>
            <p className="mt-3 text-xs text-stone-500">Dica: use uma logo quadrada (PNG com fundo transparente funciona bem). O painel reduz a imagem automaticamente.</p>
          </div>
        </div>
      </Cartao>

      <Cartao titulo="Cor e aparência" descricao="A cor da marca muda botões, destaques e o topo do cardápio.">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="color"
            value={p.tema.cor}
            onChange={(e) => set('tema', { ...p.tema, cor: e.target.value })}
            className="size-11 cursor-pointer rounded-lg border border-stone-300 bg-white p-1"
            aria-label="Cor da marca"
          />
          <Texto valor={p.tema.cor} onChange={(v) => set('tema', { ...p.tema, cor: v })} className="w-28 font-mono" maxLength={7} />
          <div className="flex flex-wrap gap-2">
            {CORES.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Usar ${c}`}
                onClick={() => set('tema', { ...p.tema, cor: c })}
                style={{ background: c }}
                className={cn('size-8 rounded-full ring-offset-2 transition hover:scale-110', p.tema.cor.toLowerCase() === c && 'ring-2 ring-stone-900')}
              />
            ))}
          </div>
        </div>
        <div className="mt-5">
          <span className="mb-1.5 block text-[13px] font-bold text-stone-700">Tema</span>
          <Segmentado
            valor={p.tema.modo}
            onChange={(m) => set('tema', { ...p.tema, modo: m })}
            opcoes={[
              { id: 'auto', rotulo: 'Automático' },
              { id: 'claro', rotulo: 'Sempre claro' },
              { id: 'escuro', rotulo: 'Sempre escuro' },
            ]}
          />
          <p className="mt-1 text-xs text-stone-500">Automático segue o modo claro/escuro do celular do cliente.</p>
        </div>
      </Cartao>

      <Cartao titulo="Contato" descricao="Deixe em branco o que não quiser mostrar.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="WhatsApp dos pedidos" dica="Só números, com 55 + DDD. Ex: 5511999999999">
            <Texto valor={p.whatsapp} onChange={(v) => set('whatsapp', v.replace(/\D/g, ''))} placeholder="5511999999999" type="tel" />
          </Campo>
          <Campo rotulo="Telefone (exibição)">
            <Texto valor={p.telefone ?? ''} onChange={(v) => set('telefone', v)} placeholder="(11) 99999-9999" type="tel" />
          </Campo>
          <Campo rotulo="Endereço" className="sm:col-span-2">
            <Texto valor={p.endereco ?? ''} onChange={(v) => set('endereco', v)} placeholder="Rua, número, bairro" />
          </Campo>
          <Campo rotulo="Instagram" dica="Só o usuário, sem @">
            <Texto valor={p.instagram ?? ''} onChange={(v) => set('instagram', v.replace(/^@/, ''))} placeholder="minhapizzaria" />
          </Campo>
        </div>
      </Cartao>

      <div className="flex justify-end">
        <Botao variante="fantasma" onClick={() => set('tema', { ...p.tema, cor: '#d62d20' })}>
          Restaurar cor padrão
        </Botao>
      </div>
    </div>
  )
}
