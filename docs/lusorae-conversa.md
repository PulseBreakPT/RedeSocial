# A tua vez

A unidade de leitura do Início é a publicação com uma conversa à qual se pode responder. A comparação parte do main após a reversão #449. O conteúdo de teste pertence à demonstração local.

## Direções estudadas

Pontuações de projeto em 100. São estimativas de design, sem estudo com utilizadores. A média ponderada segue os pesos do cabeçalho.

| Direção | Identidade 25% | Social 20% | Uso 15% | Visual 15% | Familiaridade 10% | Desempenho 5% | Acesso 5% | Escala 5% | Total |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| A tua vez | 95 | 94 | 91 | 92 | 91 | 95 | 89 | 93 | 92,95 |
| Diário | 70 | 89 | 94 | 85 | 97 | 96 | 94 | 95 | 86,10 |
| Pares | 90 | 86 | 79 | 85 | 71 | 77 | 73 | 71 | 82,45 |
| Em direto | 76 | 80 | 81 | 92 | 88 | 60 | 67 | 75 | 79,85 |
| Bairros | 87 | 88 | 81 | 88 | 78 | 87 | 83 | 77 | 84,85 |

- **A tua vez** mantém a ordem do feed e aproxima a primeira resposta visível das ações. Um toque chama o editor no contexto certo. Mensagens fica ao alcance do polegar.
- **Diário** organiza os autores por hora e permite comentar no fim da publicação. Um seletor de data consome pouco espaço, mas enfraquece a descoberta de conversas antigas.
- **Pares** coloca uma pergunta e uma resposta lado a lado, com troca por gesto no telemóvel. Funciona mal com texto ampliado e com publicações sem resposta.
- **Em direto** dá o ecrã a um autor de cada vez, com navegação vertical e respostas numa folha. Favorece vídeo e dificulta a comparação de várias conversas.
- **Bairros** abre na comunidade, agrupa pessoas pelo lugar e permite lançar perguntas por tema. Depende de atividade local suficiente e pode esconder amigos de outras zonas.

## Decisões de produto

1. **Da ação à resposta.** A curva que parte da zona de comentários conduz à pessoa que falou. A prévia respeita o conteúdo oculto e recolhido. A ação Responder abre a conversa com o destinatário já escolhido. O rascunho distingue a conta, a publicação e a resposta inicial.
2. **Histórias com contexto.** Cada pessoa tem uma amostra e um traço por história. Espessura e estado acessível distinguem as vistas. Há uma estrela para amigos chegados. O resumo não mostra conteúdo de visualização única e evita pré-carregar vídeo.
3. **Pessoas disponíveis.** A faixa alterna entre histórias e amigos que a aplicação já pode mostrar online. A lista mantém os atalhos de conversa. Não se deduz presença a partir de atividade.
4. **Navegação estável.** Início, Explorar, Criar, Mensagens e Menu têm posição fixa. Os filtros menos frequentes ficam nas opções. A pesquisa e os avisos continuam no topo. No computador a caixa de criação partilha a linha das histórias.

## O que orientou a escolha

As ligações apontam para publicações, documentação e exemplos consultados. A amostra inclui versões anteriores a 2026. Não foi possível confirmar a versão de cada captura nem testar todas as aplicações em contas reais.

- [Instagram](https://about.fb.com/news/2025/08/new-instagram-features-help-you-connect/amp/), [Facebook](https://about.fb.com/news/2025/12/making-it-easier-to-create-discover-and-share-content-on-facebook/), [Threads](https://about.fb.com/news/2026/12/new-ways-to-find-start-and-join-communities-on-threads/). Comparei autoria, partilhas, respostas e entrada nas comunidades. Dei precedência ao conteúdo, seguido de ações com contagens e de uma resposta curta.
- [TikTok](https://newsroom.tiktok.com/tiktoks-new-features-to-help-you-control-your-scroll?lang=en-AU), [X](https://help.x.com/en/using-x/mentions-and-replies), [Bluesky](https://www.bsky.social/about/blog/08-28-2024-anti-toxicity-features), [Reddit](https://support.reddithelp.com/hc/en-us/articles/46960495326612-Changelog-March-10-2026). O controlo sobre o que aparece e quem participa tem de continuar acessível. Mantive os filtros, os controlos de moderação e a abertura da conversa completa.
- [Pinterest](https://newsroom.pinterest.com/news/pinterest-boards-get-ai-powered-upgrade-for-personalized-experience/), [Snapchat](https://newsroom.snap.com/snapchat-topic-chats), [Discord](https://discord.com/blog/improving-mobile-with-squircles-styles-and-spacing), [BeReal](https://help.bereal.com/hc/en-us/articles/11773264475933-Friends-of-Friends). Uma amostra de conteúdo ajuda a escolher, mas deve caber ao lado de uma identidade legível. Evitei uma grelha de capas grandes.
- [LinkedIn](https://news.linkedin.com/2026/ImprovingTheFeed?_bhlid=2db8faa1750ed490660fcd999e434c9ae988c029), [WhatsApp](https://about.fb.com/news/2026/08/were-upgrading-your-whatsapp-group-chats/?noamp=mobile), [Telegram](https://telegram.org/blog/crafting-android-design-and-more/be?setln=en), [Messenger](https://about.fb.com/news/2024/04/hd-photos-shared-albums-and-more-on-messenger/). Separei navegação persistente, autoria e ações contextuais. O acesso às mensagens não depende de um gesto escondido.
- [Mobbin](https://mobbin.com/explore/screens/a5c88fa6-6cbc-4b36-a083-e91b2a239b05), [Refero](https://refero.design/apps/search?app_id%5Bid%5D%5B%5D=143), [Awwwards](https://pwa-book.awwwards.com/chapter-6). Referências secundárias para comparar densidade, controlos e comportamento móvel. Page Flows, Screenlane e Figma Community não deram acesso suficiente para sustentar decisões.

## Verificação e limites

Comparar o mesmo cenário nos 320, 360, 390, 412, 430, 768, 1024, 1440 e 1920 px. No primeiro ecrã a 390 px, o início das ações do primeiro artigo passou de 545 para cerca de 395 px. O ganho depende do texto, dos controlos disponíveis e da dimensão de letra.

A sequência de revisão cobriu a hierarquia, a continuidade entre publicação e resposta, os alvos táteis e o foco, o alinhamento das páginas secundárias e por fim o carregamento e a acessibilidade. A verificação automatizada não substitui a utilização com TalkBack numa TWA real. O reconhecimento da marca sem logótipo continua a ser uma hipótese para testar com pessoas.
