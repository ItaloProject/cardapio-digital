export type Tag = 'vegetariana' | 'picante' | 'mais-pedida' | 'novo' | 'promocao'

export type ModoAtendimento = 'entrega' | 'retirada' | 'mesa'

export interface Horario {
  /** 0 = domingo, 1 = segunda ... 6 = sábado */
  dias: number[]
  abre: string
  fecha: string
}

/** Data especial: fechado naquele dia, ou com horário próprio só para ele (AAAA-MM-DD) */
export interface Excecao {
  data: string
  fechado?: boolean
  abre?: string
  fecha?: string
  motivo?: string
}

export interface Pizzaria {
  nome: string
  slogan: string
  /** Emoji (ex: "🍕") ou caminho de imagem (ex: "/logo.png") */
  logo: string
  /** Só números, com DDI e DDD. Ex: 5511999999999 */
  whatsapp: string
  telefone?: string
  endereco?: string
  instagram?: string
  horarios: Horario[]
  /** Datas especiais: fechado num dia, ou horário diferente só naquele dia */
  excecoes?: Excecao[]
  avisos: string[]
  tema: {
    cor: string
    modo: 'auto' | 'claro' | 'escuro'
  }
  pedidos: {
    ativo: boolean
    modos: ModoAtendimento[]
    taxaEntrega: number
    pedidoMinimo: number
    tempoEntrega: string
    tempoRetirada: string
    pagamentos: string[]
    chavePix?: string
    /** Número com DDI e DDD que recebe um aviso a cada pedido novo */
    avisoWhatsapp?: string
  }
}

export interface Tamanho {
  id: string
  nome: string
  detalhe?: string
}

export interface Opcao {
  nome: string
  preco: number
}

export interface Item {
  id: string
  nome: string
  descricao?: string
  /** Um valor único ou preços por tamanho/variação. Ex: { "P": 32, "G": 62 } */
  preco: number | Record<string, number>
  imagem?: string
  tags?: Tag[]
  indisponivel?: boolean
}

export interface Categoria {
  id: string
  nome: string
  emoji: string
  descricao?: string
  /** Ativa meio a meio, bordas e adicionais, e usa a lista de tamanhos */
  pizza?: boolean
  itens: Item[]
}

export interface Cardapio {
  tamanhos: Tamanho[]
  bordas: Opcao[]
  adicionais: Opcao[]
  categorias: Categoria[]
}

export interface Variante {
  key: string
  label: string
  detalhe?: string
  preco: number
}
