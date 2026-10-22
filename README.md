# Cardápio Digital para Pizzarias

Cardápio digital em **React + Bun + Vite + Tailwind**, com animações do **[Spell UI](https://spell.sh)** (`motion`).
Funciona no celular do cliente via QR Code, com busca, filtros, meio a meio, borda, adicionais, carrinho e
**pedido enviado direto para o WhatsApp** da pizzaria.

Cada pizzaria é uma pasta dentro de `clientes/`. O código é o mesmo para todas: você só troca os dados.

```
clientes/
└── exemplo/                 ← modelo (Bella Massa)
    ├── pizzaria.json        ← nome, WhatsApp, horários, cor, taxa de entrega...
    ├── cardapio.json        ← categorias, sabores, preços, bordas, adicionais
    └── public/
        ├── favicon.svg
        └── fotos/           ← fotos dos itens (opcional)
```

## Painel de administração (jeito fácil)

```
bun run admin
```

Abre o painel em `http://localhost:5174`. Ele roda só no seu computador e grava direto nas pastas de `clientes/`.

- **Nova pizzaria**: cria a pasta da empresa (do zero ou copiando outra).
- **Loja**: nome, slogan, **logomarca** (envie a imagem ou use emoji), cor da marca, tema, WhatsApp, endereço, Instagram.
- **Horários**, **Atendimento** (entrega/retirada/mesa, taxa, mínimo, pagamentos, Pix) e **Promoções**.
- **Cardápio**: tamanhos, bordas, adicionais, categorias e itens (preço por tamanho, foto, etiquetas, indisponível, reordenar, duplicar).
- **Prévia ao vivo** (celular ou computador) ao lado, atualizando enquanto você edita. Tudo é salvo automaticamente.
- **Publicar**: confere pendências, gera `dist/<cliente>/` e um `.zip` pronto para hospedar.

Fotos e logo são reduzidos e convertidos para WebP automaticamente (carregam rápido no celular).

## Comandos

| Comando | O que faz |
| --- | --- |
| `bun install` | Instala as dependências (só na primeira vez) |
| `bun run admin` | Abre o painel de administração |
| `bun run novo pizzaria-do-ze` | Cria `clientes/pizzaria-do-ze` copiando o modelo |
| `bun run dev pizzaria-do-ze` | Abre o cardápio no navegador (atualiza ao salvar) |
| `bun run build pizzaria-do-ze` | Gera o site pronto em `dist/pizzaria-do-ze/` |
| `bun run preview pizzaria-do-ze` | Testa o site gerado |

Sem o nome, usa o cliente `exemplo`.

## Fluxo para uma nova pizzaria sem o painel (editando os arquivos)

1. `bun run novo nome-da-pizzaria`
2. Edite `clientes/nome-da-pizzaria/pizzaria.json` (dados e cor da marca).
3. Edite `clientes/nome-da-pizzaria/cardapio.json` (sabores e preços).
4. (Opcional) Ponha fotos em `clientes/nome-da-pizzaria/public/fotos/` e referencie nos itens.
5. `bun run dev nome-da-pizzaria` para conferir.
6. `bun run build nome-da-pizzaria` e publique a pasta `dist/nome-da-pizzaria` (veja "Publicar").

## `pizzaria.json` — dados da loja

| Campo | Para que serve |
| --- | --- |
| `nome`, `slogan` | Título e frase do topo |
| `logo` | Um emoji (`"🍕"`) **ou** imagem em `public` (`"/logo.png"`) |
| `whatsapp` | Número que recebe os pedidos. Só dígitos com DDI+DDD: `5511999999999` |
| `telefone`, `endereco`, `instagram` | Aparecem no topo e rodapé (apague a linha para esconder) |
| `horarios` | Lista de janelas. `dias`: 0=Dom, 1=Seg … 6=Sáb. Se `fecha` for menor que `abre`, vira a meia-noite (ex.: 18:00 → 00:30). O selo "Aberto/Fechado" é automático |
| `avisos` | Frases que rolam na faixa de promoções. Lista vazia = esconde a faixa |
| `tema.cor` | Cor da marca (hex). Botões, destaques e topo se adaptam sozinhos |
| `tema.modo` | `"auto"` (segue o celular), `"claro"` ou `"escuro"` |
| `pedidos.ativo` | `false` = **só cardápio**, sem carrinho (bom para QR Code de mesa) |
| `pedidos.modos` | `"entrega"`, `"retirada"`, `"mesa"` (use só os que a loja atende) |
| `pedidos.taxaEntrega` / `pedidoMinimo` | Valores em reais (`0` = grátis / sem mínimo) |
| `pedidos.pagamentos` | Formas de pagamento. "Pix" mostra a chave com botão de copiar; "Dinheiro" pergunta o troco |
| `pedidos.chavePix` | Chave Pix da loja (opcional) |

## `cardapio.json` — o que a loja vende

```jsonc
{
  "tamanhos":   [{ "id": "P", "nome": "Broto", "detalhe": "4 fatias" }, ...],   // usados nas pizzas
  "bordas":     [{ "nome": "Sem borda recheada", "preco": 0 }, { "nome": "Catupiry", "preco": 8 }],
  "adicionais": [{ "nome": "Bacon", "preco": 6 }],
  "categorias": [
    {
      "id": "tradicionais",           // único, sem espaços
      "nome": "Tradicionais",
      "emoji": "🍕",
      "descricao": "Os clássicos",    // opcional
      "pizza": true,                  // ativa tamanho + meio a meio + borda + adicionais
      "itens": [
        {
          "id": "calabresa",
          "nome": "Calabresa",
          "descricao": "Calabresa, cebola e mussarela",
          "preco": { "P": 34, "M": 50, "G": 64, "GG": 76 },   // um preço por tamanho
          "imagem": "/fotos/calabresa.jpg",                    // opcional
          "tags": ["mais-pedida"],                             // opcional
          "indisponivel": false                                // true = aparece "Indisponível hoje"
        }
      ]
    },
    {
      "id": "bebidas", "nome": "Bebidas", "emoji": "🥤",
      "itens": [
        { "id": "refri", "nome": "Refrigerante Lata", "preco": 6 },                       // preço único
        { "id": "suco",  "nome": "Suco", "preco": { "Copo 400ml": 9, "Jarra 1L": 18 } }   // opções livres
      ]
    }
  ]
}
```

- **Tags**: `vegetariana`, `picante`, `mais-pedida`, `novo`, `promocao`. Os filtros do topo aparecem sozinhos conforme as tags usadas.
- **Primeira borda** da lista é sempre "sem borda" (preço 0).
- **Meio a meio**: o cliente escolhe outro sabor do mesmo tamanho; vale o preço do mais caro.
- **Sem foto?** Pizzas ganham uma ilustração própria (diferente por sabor) e as demais categorias usam o emoji.
- **Fotos**: coloque em `clientes/<nome>/public/fotos/` e use `"imagem": "/fotos/arquivo.jpg"`. Prefira fotos quadradas, ~600×600 px.

## Publicar

`bun run build <cliente>` gera arquivos estáticos em `dist/<cliente>/`. Hospede essa pasta em qualquer lugar grátis:

- **Cloudflare Pages / Netlify / Vercel**: arraste a pasta `dist/<cliente>` no painel (ou conecte o repositório com comando `bun run build <cliente>` e saída `dist/<cliente>`).
- **GitHub Pages**: publique o conteúdo de `dist/<cliente>`.

Depois gere um **QR Code** com o endereço final e imprima nas mesas, balcão e embalagens.

## Animações Spell UI usadas

Os componentes ficam em `src/components/spell/` (copiados do registro oficial, sem dependência extra de CLI):
`BlurReveal` (nome da loja), `WordsStagger` (slogan), `ShimmerText` (selo "Aberto agora"), `SlideUpText` (títulos das seções),
`TiltCard` (cards dos itens), `PopButton` (botões de adicionar/enviar), `AnimatedCheckbox` (meio a meio e adicionais), `Marquee` (faixa de promoções).
Para adicionar outro: `curl https://spell.sh/r/<nome>.json` (ex.: `light-rays`) e copie o `content` para `src/components/spell/`.

## Estrutura do código

```
src/
├── App.tsx              página, busca, filtros e scroll-spy
├── components/          Hero, StickyNav, MenuSection, ItemCard, ItemSheet, CartSheet, CartBar...
├── context/cart.tsx     carrinho (salvo no aparelho do cliente)
├── lib/                 dados, horários, mensagem do WhatsApp
└── index.css            tema (claro/escuro) e cor da marca
admin/                   painel de administração (React) + API local (admin/api.ts)
scripts/cli.ts           comandos admin/novo/dev/build/preview
```
