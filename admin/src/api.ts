import type { Cardapio, Pizzaria } from '@/types'

/** Endereço do Muvo (onde ficam as rotas /api/cardapio). Configure em VITE_MUVO_API no build. */
export const MUVO_API: string = (import.meta.env.VITE_MUVO_API as string | undefined) ?? 'http://localhost:3000'

/** Endereço público do cardápio. Cada pizzaria abre com ?loja=<slug>. */
export const SITE_URL = 'https://bella-massa-exemplo.pages.dev'

const CHAVE_SESSAO = 'painel:sessao'

/** A conta do Muvo já está aberta em outro dispositivo (o servidor permite uma sessão por conta) */
export class ContaEmUso extends Error {
  dispositivo: string
  constructor(dispositivo: string) {
    super('Esta conta já está conectada em outro dispositivo.')
    this.dispositivo = dispositivo
  }
}

export interface Sessao {
  token: string
  name: string
  isAdmin: boolean
  /** Garçom entra só numa pizzaria, pelo código dela */
  papel?: 'garcom'
  slug?: string
}

export interface ResumoCliente {
  slug: string
  nome: string
  cor: string
  logo: string
}

export type StatusPedido = "recebido" | "preparo" | "pronto" | "entrega" | "concluido" | "cancelado";

/** Pedido como o Muvo devolve: valores numéricos do banco chegam como texto */
export interface Pedido {
  id: string;
  numero: number;
  modo: "entrega" | "retirada" | "mesa";
  cliente: { nome: string; telefone: string; endereco: string; referencia: string; mesa: string };
  itens: { nome: string; variante: string | null; qtd: number; preco: number; detalhes: string[]; obs: string | null }[];
  subtotal: string | number;
  taxa: string | number;
  total: string | number;
  pagamento: string;
  troco: string;
  status: StatusPedido;
  pagamento_status: "pendente" | "informado" | "pago";
  pago_em: string | null;
  centavos_pix: number | null;
  criado_em: string;
  entregador_id: string | null;
  entregador_nome: string | null;
  /** "manual" para pedidos lançados pelo painel; "cardapio" para os feitos pelo cliente */
  origem?: "cardapio" | "manual";
  motivo_cancelamento?: string | null;
  /** Horário escolhido pelo cliente; vazio = pedido imediato */
  agendado_para?: string | null;
}

/** Uma linha do pedido lançado pelo painel. O preço não vai aqui: o servidor calcula a partir do cardápio. */
export interface EscolhaManual {
  categoriaId: string;
  itemId: string;
  varKey: string;
  qtd: number;
  meioItemId: string | null;
  borda: number;
  adicionais: number[];
  obs: string | null;
}

export interface DadosPedidoManual {
  slug: string;
  modo: 'entrega' | 'retirada' | 'mesa';
  cliente: { nome: string; telefone: string; endereco: string; referencia: string; mesa: string };
  escolhas: EscolhaManual[];
  pagamento: string;
  troco: string;
}

export interface PrevisaPedidoManual {
  subtotal: number;
  taxa: number;
  total: number;
}

export interface GarcomPizzaria {
  id: string;
  nome: string;
  login: string;
  ativo: boolean;
}

export interface MembroEquipe {
  email: string;
  papel: "dono" | "garcom";
  bloqueado: boolean;
}

export interface Comanda {
  id: string;
  mesa: string;
  /** Nome de quem está na mesa, quando informado */
  cliente_nome?: string | null;
  aberta_em: string;
  total: number;
  rodadas: number;
  status?: "aberta" | "fechada";
}

export interface RodadaComanda {
  id: string;
  numero: number;
  itens: { nome: string; variante: string | null; qtd: number; preco: number; detalhes: string[]; obs: string | null }[];
  subtotal: number;
  total: number;
  status: StatusPedido;
  criado_em: string;
}

export interface Entregador {
  id: string;
  nome: string;
  telefone: string | null;
  veiculo: 'moto' | 'bike' | 'carro' | null;
  ativo: boolean;
}

export interface DadosEntregador {
  nome: string;
  telefone: string;
  veiculo: string;
}

/** Pedido finalizado no relatório de vendas do mês */
export interface RelatorioPedido {
  numero: number;
  data: string;
  modo: "entrega" | "retirada" | "mesa";
  pagamento: string;
  /** Só para Pix: se o recebimento já foi confirmado; null nas outras formas */
  pix_confirmado: boolean | null;
  total: number;
}

export interface Relatorio {
  mes: string;
  pedidos: RelatorioPedido[];
  resumo: { quantidade: number; total: number; ticket_medio: number; por_pagamento: { forma: string; quantidade: number; total: number }[] };
}

export interface Destino {
  id: string;
  nome: string;
  criado_em: string;
}

/** Plano da pizzaria: normal (cardápio digital) ou premium (completo). Ausente = premium. */
export type Plano = 'normal' | 'premium'

export interface Dados {
  pizzaria: Pizzaria
  cardapio: Cardapio
}

export function lerSessao(): Sessao | null {
  try {
    const bruto = localStorage.getItem(CHAVE_SESSAO)
    return bruto ? (JSON.parse(bruto) as Sessao) : null
  } catch {
    return null
  }
}

function gravarSessao(s: Sessao | null) {
  try {
    if (s) localStorage.setItem(CHAVE_SESSAO, JSON.stringify(s))
    else localStorage.removeItem(CHAVE_SESSAO)
  } catch {
    /* sem armazenamento: a sessão dura só nesta aba */
  }
}

async function chamar<T>(caminho: string, init: RequestInit = {}): Promise<T> {
  const sessao = lerSessao()
  const cabecalhos = new Headers(init.headers)
  if (sessao) cabecalhos.set('Authorization', `Bearer ${sessao.token}`)
  if (init.body && !(init.body instanceof FormData) && !cabecalhos.has('Content-Type')) {
    cabecalhos.set('Content-Type', 'application/json')
  }

  // Sem limite, uma conexão travada deixava a tela carregando para sempre; uploads ficam de fora
  const sinal = init.signal ?? (init.body instanceof FormData ? undefined : AbortSignal.timeout(20000))
  let r: Response
  try {
    r = await fetch(`${MUVO_API}${caminho}`, { ...init, headers: cabecalhos, signal: sinal })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'TimeoutError') throw new Error('A conexão demorou demais. Tente de novo.')
    throw e
  }
  const corpo = (await r.json().catch(() => ({}))) as { error?: string }
  if (r.status === 401 && sessao) {
    gravarSessao(null)
    throw new Error('Sua sessão expirou. Entre de novo.')
  }
  if (!r.ok) throw new Error(corpo.error ?? `Erro ${r.status}`)
  return corpo as T
}

const json = (metodo: string, corpo: unknown): RequestInit => ({ method: metodo, body: JSON.stringify(corpo) })

export const api = {
  // ---- acesso (usuário e senha do Muvo) ----
  /** forcar: entra mesmo com a conta aberta em outro dispositivo, que é desconectado */
  async entrar(username: string, password: string, forcar = false): Promise<Sessao> {
    const r = await fetch(`${MUVO_API}/api/cardapio/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, force: forcar }),
    })
    const corpo = (await r.json().catch(() => ({}))) as { token?: string; name?: string; isAdmin?: boolean; error?: string; code?: string; device?: string }
    if (r.status === 409 && corpo.code === 'SESSION_ACTIVE') throw new ContaEmUso(corpo.device ?? 'outro dispositivo')
    if (!r.ok || !corpo.token) throw new Error(corpo.error ?? 'Não foi possível entrar')
    const sessao: Sessao = { token: corpo.token, name: corpo.name ?? username, isAdmin: Boolean(corpo.isAdmin) }
    gravarSessao(sessao)
    return sessao
  },
  async entrarGarcom(slug: string, login: string, senha: string): Promise<Sessao> {
    const r = await fetch(`${MUVO_API}/api/cardapio/garcom/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug, login, senha }),
    })
    const corpo = (await r.json().catch(() => ({}))) as { token?: string; nome?: string; slug?: string; error?: string }
    if (!r.ok || !corpo.token) throw new Error(corpo.error ?? 'Não foi possível entrar')
    const sessao: Sessao = { token: corpo.token, name: corpo.nome ?? login, isAdmin: false, papel: 'garcom', slug: corpo.slug ?? slug }
    gravarSessao(sessao)
    return sessao
  },
  sair() {
    gravarSessao(null)
  },

  // ---- pizzarias ----
  async clientes(): Promise<ResumoCliente[]> {
    return chamar<ResumoCliente[]>('/api/cardapio/pizzarias')
  },
  async carregar(slug: string): Promise<Dados & { plano?: Plano }> {
    return chamar<Dados & { plano?: Plano }>(`/api/cardapio/pizzarias/${encodeURIComponent(slug)}`)
  },
  async salvar(slug: string, dados: Dados) {
    await chamar(`/api/cardapio/pizzarias/${encodeURIComponent(slug)}`, json('PUT', dados))
  },
  async criar(slug: string, copiarDe: string) {
    await chamar('/api/cardapio/pizzarias', json('POST', { slug, copiarDe }))
  },
  urlPublica(slug: string) {
    return `${SITE_URL}/?loja=${encodeURIComponent(slug)}`
  },

  // ---- pedidos ----
  async pedidos(slug: string): Promise<Pedido[]> {
    const r = await chamar<{ pedidos: Pedido[] }>(`/api/cardapio/pedidos?slug=${encodeURIComponent(slug)}`);
    return r.pedidos;
  },
  async mudarStatus(id: string, status: StatusPedido, motivo?: string) {
    await chamar(`/api/cardapio/pedidos/${encodeURIComponent(id)}`, json("PATCH", { status, motivo }));
  },
  async marcarPix(id: string, pagamento: "pago" | "pendente") {
    await chamar(`/api/cardapio/pedidos/${encodeURIComponent(id)}`, json("PATCH", { pagamento }));
  },

  // ---- garçons da pizzaria (login próprio) ----
  async garcons(slug: string): Promise<GarcomPizzaria[]> {
    const r = await chamar<{ garcons: GarcomPizzaria[] }>(`/api/cardapio/garcons?slug=${encodeURIComponent(slug)}`);
    return r.garcons;
  },
  async criarGarcom(slug: string, dados: { nome: string; login: string; senha: string }) {
    await chamar('/api/cardapio/garcons', json('POST', { slug, ...dados }));
  },
  async atualizarGarcom(slug: string, id: string, dados: { ativo?: boolean; senha?: string }) {
    await chamar('/api/cardapio/garcons', json('PATCH', { slug, id, ...dados }));
  },

  // ---- equipe da pizzaria ----
  async equipe(slug: string): Promise<{ voce: "admin" | "dono" | "garcom"; membros: MembroEquipe[] }> {
    return chamar<{ voce: "admin" | "dono" | "garcom"; membros: MembroEquipe[] }>(`/api/cardapio/equipe?slug=${encodeURIComponent(slug)}`);
  },
  async adicionarMembro(slug: string, email: string, papel: "garcom" | "dono") {
    await chamar("/api/cardapio/equipe", json("POST", { slug, email, papel }));
  },
  async removerMembro(slug: string, email: string) {
    await chamar("/api/cardapio/equipe", json("DELETE", { slug, email }));
  },

  // ---- comandas de mesa (garçom) ----
  async comandas(slug: string): Promise<Comanda[]> {
    const r = await chamar<{ comandas: Comanda[] }>(`/api/cardapio/comandas?slug=${encodeURIComponent(slug)}`);
    return r.comandas;
  },
  async abrirComanda(slug: string, mesa: string, nome: string): Promise<Comanda> {
    const r = await chamar<{ comanda: Comanda }>("/api/cardapio/comandas", json("POST", { slug, mesa, nome }));
    return r.comanda;
  },
  async nomearComanda(comandaId: string, nome: string): Promise<{ cliente_nome: string | null }> {
    return chamar<{ cliente_nome: string | null }>(`/api/cardapio/comandas/${encodeURIComponent(comandaId)}`, json("PATCH", { nome }));
  },
  async detalheComanda(id: string): Promise<{ comanda: Comanda; rodadas: RodadaComanda[] }> {
    return chamar<{ comanda: Comanda; rodadas: RodadaComanda[] }>(`/api/cardapio/comandas/${encodeURIComponent(id)}`);
  },
  async lancarRodada(comandaId: string, escolhas: EscolhaManual[]): Promise<{ id: string; numero: number; total: number }> {
    const r = await chamar<{ pedido: { id: string; numero: number; total: number } }>(`/api/cardapio/comandas/${encodeURIComponent(comandaId)}/rodadas`, json("POST", { escolhas }));
    return r.pedido;
  },
  async fecharComanda(comandaId: string, pagamento: string, troco: string): Promise<{ total: number }> {
    return chamar<{ total: number }>(`/api/cardapio/comandas/${encodeURIComponent(comandaId)}/fechar`, json("POST", { pagamento, troco }));
  },

  // ---- pedido manual (telefone, balcão, mesa) ----
  /** Totais do pedido antes de lançar, calculados pelo servidor com o cardápio salvo */
  async previaPedidoManual(slug: string, modo: string, escolhas: EscolhaManual[]): Promise<PrevisaPedidoManual> {
    return chamar<PrevisaPedidoManual>('/api/cardapio/pedidos/manual', json('POST', { slug, modo, escolhas, previa: true }));
  },
  async criarPedidoManual(dados: DadosPedidoManual): Promise<{ id: string; numero: number; total: number }> {
    return chamar<{ id: string; numero: number; total: number }>('/api/cardapio/pedidos/manual', json('POST', dados));
  },

  // ---- entregadores ----
  async entregadores(slug: string): Promise<Entregador[]> {
    const r = await chamar<{ entregadores: Entregador[] }>(`/api/cardapio/entregadores?slug=${encodeURIComponent(slug)}`);
    return r.entregadores;
  },
  async criarEntregador(slug: string, dados: DadosEntregador) {
    await chamar('/api/cardapio/entregadores', json('POST', { slug, ...dados }));
  },
  async editarEntregador(slug: string, id: string, dados: Partial<DadosEntregador> & { ativo?: boolean }) {
    await chamar('/api/cardapio/entregadores', json('PATCH', { slug, id, ...dados }));
  },
  async excluirEntregador(slug: string, id: string) {
    await chamar('/api/cardapio/entregadores', json('DELETE', { slug, id }));
  },
  async definirEntregador(pedidoId: string, entregadorId: string | null) {
    await chamar(`/api/cardapio/pedidos/${encodeURIComponent(pedidoId)}`, json('PATCH', { entregadorId }));
  },

  // ---- telegram ----
  async relatorio(slug: string, mes: string): Promise<Relatorio> {
    return chamar<Relatorio>(`/api/cardapio/relatorio?slug=${encodeURIComponent(slug)}&mes=${encodeURIComponent(mes)}`);
  },
  async telegramCodigo(slug: string): Promise<string> {
    const r = await chamar<{ link: string }>("/api/cardapio/telegram/codigo", json("POST", { slug }));
    return r.link;
  },
  async telegramDestinos(slug: string): Promise<Destino[]> {
    const r = await chamar<{ destinos: Destino[] }>(`/api/cardapio/telegram/destinos?slug=${encodeURIComponent(slug)}`);
    return r.destinos;
  },
  async telegramRemover(slug: string, id: string) {
    await chamar("/api/cardapio/telegram/destinos", json("DELETE", { slug, id }));
  },

  // ---- notificações ----
  async chavePush(): Promise<{ publicKey: string }> {
    return chamar<{ publicKey: string }>("/api/cardapio/push/chave");
  },
  async inscreverPush(slug: string, subscription: PushSubscriptionJSON) {
    await chamar("/api/cardapio/push/inscrever", json("POST", { slug, subscription }));
  },
  async cancelarPush(endpoint: string) {
    await chamar("/api/cardapio/push/cancelar", json("POST", { endpoint }));
  },

  // ---- fotos ----
  /** Reduz no navegador, envia pelo Muvo (que guarda no Storage) e devolve o endereço público */
  async enviarImagem(slug: string, tipo: 'logo' | 'foto', arquivo: File, maximo: number): Promise<string> {
    const blob = await redimensionar(arquivo, maximo)
    const r = await chamar<{ url: string }>(`/api/cardapio/upload?slug=${encodeURIComponent(slug)}&tipo=${tipo}`, {
      method: 'POST',
      body: blob,
      headers: { 'Content-Type': 'image/webp' },
    })
    return r.url
  },
}

/** Reduz a imagem no navegador (WebP) para o cardápio carregar rápido no celular */
async function redimensionar(arquivo: File, maximo: number): Promise<Blob> {
  if (arquivo.type === 'image/svg+xml' || arquivo.type === 'image/gif') return arquivo
  const bmp = await createImageBitmap(arquivo)
  const escala = Math.min(1, maximo / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * escala)
  canvas.height = Math.round(bmp.height * escala)
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b ?? arquivo), 'image/webp', 0.86))
}
