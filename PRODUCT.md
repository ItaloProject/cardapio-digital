# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary:** cliente final de pizzaria, no celular, que abre o cardápio pelo QR Code na mesa, na embalagem ou por um link, e escolhe o pedido.
- **Secundário (quem edita):** dono ou funcionário da pizzaria, que ajusta o cardápio pelo painel.
- **Operador:** a agência que monta e entrega um cardápio para cada empresa.

## Product Purpose

Cardápio digital para pizzarias, com pedido enviado direto ao WhatsApp da loja. Cada pizzaria recebe sua própria versão, com logo, cores, cardápio e horários próprios. Sucesso é o cliente terminar o pedido no celular sem fricção e a pizzaria receber o pedido sem pagar comissão por venda.

## Positioning

- Pedido vai direto para o WhatsApp da pizzaria, sem taxa por venda como em apps de delivery.
- A pizzaria edita tudo (logo, cores, cardápio, horários, pagamentos) por um painel, sem programar.
- Cada pizzaria tem identidade visual própria, não um template genérico.

## Operating Context

- Uso principal: celular, em ambiente de restaurante (mesa, balcão) ou em casa, com conexão variável.
- O cliente escolhe pizza por tamanho, pode fazer meio a meio, borda e adicionais, e confere o resumo antes de enviar.
- Pagamento combinado com a pizzaria (Pix, dinheiro, cartão).
- Hospedagem estática no Cloudflare Pages; um site por pizzaria.

## Capabilities and Constraints

- Sem backend: o carrinho fica no aparelho do cliente, o pedido sai pelo link `wa.me`.
- Pizzas com meio a meio, bordas, adicionais, tamanhos por preço, etiquetas (vegetariana, picante, mais pedida), itens indisponíveis.
- Horários com selo "Aberto/Fechado" calculado automaticamente.
- Modo só cardápio (sem pedidos), útil para QR de mesa.
- Terminologia em português do Brasil: "cardápio", "pedido", "sabor", "borda", "adicionais", "meio a meio".
- Preços em reais (BRL).

## Brand Commitments

- Cada pizzaria define o próprio nome, logo, cor da marca e tema claro/escuro. O visual do modelo ("Bella Massa") é provisório e não deve ser tratado como identidade fixa.
- A marca da agência, Muvo (logo do personagem), aparece no topo do cardápio, decisão do dono do projeto. Cada pizzaria continua com nome, cor e cardápio próprios.

## Evidence on Hand

- Dados do modelo "Bella Massa" são fictícios (endereço, WhatsApp `5511999999999`, preços e sabores). Não usar como fato.
- Nenhum depoimento, cliente, número de pedidos ou benchmark real foi informado. Não inventar.
- Fotos de pratos: ainda não há; o cardápio usa ilustração gerada por código quando não há foto.

## Product Principles

1. O cliente final decide em segundos: o cardápio precisa ser lido e pedido no celular com um polegar.
2. A pizzaria é dona do próprio cardápio: tudo editável sem código, com prévia antes de publicar.
3. Cada marca aparece como ela mesma; o sistema some por trás da identidade da pizzaria.
4. O pedido vai para o WhatsApp da loja, sem intermediário e sem comissão.
