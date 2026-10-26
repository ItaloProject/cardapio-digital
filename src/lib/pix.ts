/** Código Pix "copia e cola" (BR Code estático com valor), no formato do Banco Central */

function campo(id: string, valor: string) {
  return id + String(valor.length).padStart(2, '0') + valor
}

function semAcento(texto: string) {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '')
}

/** CRC16-CCITT (poly 0x1021, início 0xFFFF), exigido pelo padrão Pix */
export function crc16(texto: string): string {
  let crc = 0xffff
  for (let i = 0; i < texto.length; i++) {
    crc ^= texto.charCodeAt(i) << 8
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

interface DadosPix {
  chave: string
  nome: string
  cidade: string
  valor: number
}

export function pixCopiaECola({ chave, nome, cidade, valor }: DadosPix): string {
  const conta = campo('00', 'br.gov.bcb.pix') + campo('01', chave.trim())
  const base =
    campo('00', '01') +
    campo('01', '11') +
    campo('26', conta) +
    campo('52', '0000') +
    campo('53', '986') +
    campo('54', valor.toFixed(2)) +
    campo('58', 'BR') +
    campo('59', semAcento(nome).toUpperCase().slice(0, 25)) +
    campo('60', semAcento(cidade).toUpperCase().slice(0, 15)) +
    campo('62', campo('05', '***')) +
    '6304'
  return base + crc16(base)
}
