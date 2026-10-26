/** Crédito (entrada de dinheiro) lido de um extrato OFX */
export interface Credito {
  id: string
  /** Data do lançamento, no formato AAAA-MM-DD */
  data: string
  valor: number
  descricao: string
}

function campo(bloco: string, tag: string): string {
  const achado = bloco.match(new RegExp(`<${tag}>\\s*([^<\\r\\n]*)`, 'i'))
  return achado ? achado[1].trim() : ''
}

/** Lê os lançamentos de crédito de um extrato OFX (formato SGML do banco ou XML) */
export function lerOfx(texto: string): Credito[] {
  const creditos: Credito[] = []
  const blocos = texto.split(/<STMTTRN>/i).slice(1)

  blocos.forEach((bloco, indice) => {
    const corpo = bloco.split(/<\/STMTTRN>/i)[0]
    const valor = Number(campo(corpo, 'TRNAMT').replace(',', '.'))
    if (!Number.isFinite(valor) || valor <= 0) return

    const data = campo(corpo, 'DTPOSTED').match(/^(\d{4})(\d{2})(\d{2})/)
    const descricao = [campo(corpo, 'NAME'), campo(corpo, 'MEMO')].filter(Boolean).join(' · ')
    creditos.push({
      id: campo(corpo, 'FITID') || `linha-${indice}`,
      data: data ? `${data[1]}-${data[2]}-${data[3]}` : '',
      valor: Math.round(valor * 100) / 100,
      descricao,
    })
  })

  return creditos
}
