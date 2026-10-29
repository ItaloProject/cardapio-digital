import { AtSign, MapPin, MessageCircle, Phone } from 'lucide-react'
import { pizzaria } from '@/lib/data'
import muvoLogo from '@/assets/muvo-logo.png'
import { resumoHorarios } from '@/lib/hours'
import { linkWhatsApp } from '@/lib/whatsapp'

export function Footer() {
  const horarios = resumoHorarios(pizzaria.horarios)
  return (
    <footer id="horarios" className="border-t border-line bg-card px-4 pb-32 pt-10">
      <div className="mx-auto grid max-w-6xl gap-8 sm:grid-cols-3 sm:px-6 lg:px-8">
        <div>
          <p className="font-display text-2xl font-extrabold">{pizzaria.nome}</p>
          <p className="mt-1 text-sm text-muted-foreground">{pizzaria.slogan}</p>
        </div>

        {horarios.length > 0 && (
          <div>
            <p className="mb-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">Horários</p>
            <ul className="space-y-1 text-[15px]">
              {horarios.map((h) => (
                <li key={h.dias} className="flex justify-between gap-4 sm:max-w-56">
                  <span className="font-semibold">{h.dias}</span>
                  <span className="tabular-nums text-muted-foreground">{h.horas}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="space-y-2 text-[15px]">
          <p className="mb-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">Contato</p>
          {pizzaria.endereco && (
            <a
              className="flex min-h-11 items-center gap-2 hover:text-brand"
              target="_blank"
              rel="noreferrer"
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(pizzaria.endereco)}`}
            >
              <MapPin className="mt-0.5 size-4 shrink-0" />
              {pizzaria.endereco}
            </a>
          )}
          {pizzaria.telefone && (
            <a className="flex min-h-11 items-center gap-2 hover:text-brand" href={`tel:${pizzaria.telefone.replace(/\D/g, '')}`}>
              <Phone className="size-4" />
              {pizzaria.telefone}
            </a>
          )}
          {pizzaria.instagram && (
            <a className="flex min-h-11 items-center gap-2 hover:text-brand" target="_blank" rel="noreferrer" href={`https://instagram.com/${pizzaria.instagram}`}>
              <AtSign className="size-4" />
              @{pizzaria.instagram}
            </a>
          )}
          <a className="flex min-h-11 items-center gap-2 hover:text-brand" target="_blank" rel="noreferrer" href={linkWhatsApp(`Olá! Vim pelo cardápio digital da ${pizzaria.nome}.`)}>
            <MessageCircle className="size-4" />
            Falar no WhatsApp
          </a>
        </div>
      </div>
      <p className="mt-10 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} {pizzaria.nome} · Preços e disponibilidade sujeitos a alteração.
      </p>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground/70">
        Cardápio digital por <img src={muvoLogo} alt="" className="size-3.5 object-contain opacity-70" /> Muvo
      </p>
    </footer>
  )
}
