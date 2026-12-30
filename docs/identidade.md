# Identidade do Lusorae

Quem abre o Lusorae tem de o reconhecer sem ler o nome. A identidade nasce de duas coisas que há em qualquer rua portuguesa: a **calçada**, preta e branca, e o **azulejo**, azul e branco. O tom é sóbrio: linhas direitas, cantos discretos, pouca cor.

## Cores

| Papel | Cor | Onde |
| --- | --- | --- |
| Principal | Preto `#141414` e branco | Moldura preta (topo, menu, barra de baixo), folha branca, botão principal na cor contrária à do fundo |
| Segunda | Azul `#2a5cea` | O que está escolhido ou ativo, ligações, por ler, as tuas mensagens. Em cima do preto, `#7198ff` nos pormenores |
| Chão | Cinzento claro `#f0f0f2` | Por baixo dos cartões |
| Sentidos | Rosa, verde, âmbar, vermelho | Só gosto, está online, guardado e erro ou recusa |

O azul nunca é fundo de uma área grande. Os neutros não puxam para o azul.

## Texturas

- **Calçada.** Seis desenhos em `src/ui/floor.ts`, cortados em pedras por `--pedra`. Cada zona tem o seu: mar aberto por omissão, rosa dos ventos em Explorar, malmequer em Amigos, losangos em Comunidades, espinha em Eventos, corda em Mensagens. Branca sobre preto, muito leve, só nos cabeçalhos, nos encontros sem fotografia e na entrada.
- **Azulejo.** `--azulejo`, em friso de 20 px. Só remata os encontros sem fotografia e a coluna da entrada.

Nenhuma das duas passa por trás de texto corrido.

## Formas e letra

- **Cantaria.** Tudo em que se toca tem o canto cortado, como uma pedra lavrada: `corner-shape: bevel` com `--vez` (8 px). O navegador que não o conhece mostra um canto redondo de 12 px.
- **Filete.** O que é principal ou está escolhido leva um fio fino por dentro (`--filete`), como a moldura de um painel de azulejo.
- **Losango.** A pedra miúda da calçada diz «é aqui»: no meio da linha dos separadores e da barra de baixo (`--fio`) e nos avisos por ler.
- **O que se lê é liso.** Cartões, janelas e mensagens têm o canto redondo (`--carta`, 16 px). Pessoas em círculo, comunidades em pedra cortada.
- Manrope nos títulos, DM Sans no resto, Barlow Condensed nos números.

## Inventário

| Peça | Como é | Onde está |
| --- | --- | --- |
| Botão principal | Preto (branco na moldura), canto cortado e filete | `Button`, `GoButton` |
| Botão secundário | Branco com contorno, que escurece ao apontar | `Button` |
| Sim, não e apagar | A mesma forma; o vermelho é só para o que apaga ou recusa | `Button`, `HoldButton` |
| Botão de ícone | Sem fundo em repouso, canto cortado ao tocar | `IconButton` |
| Criar, na barra de baixo | Pedra branca com filete | `Shell` |
| Campos, listas e pesquisa | Canto cortado; com foco, contorno e filete azuis | `Field`, `Area`, `Select`, `SearchField` |
| Escolhas e respostas | Brancas; a escolhida fica azul com filete | `Chips`, `Segments` |
| Interruptor | Calha direita; ligado, o botão é um azulejo | `Switch` |
| Caixa de visto | Quadrado azul com visto branco | `CheckRow` |
| Separadores e barra de baixo | Fio azul com losango ao meio | `Page`, `Shell`, vídeos |
| Menu do lado | O sítio atual em azul com filete | `Shell` |
| Contadores | Quadrado pequeno de canto redondo | `Count` |
| Por ler | Losango azul | `Shell`, notificações |
| Progresso | Fila de pedras que se vão enchendo | `Progress` |
| Sítio vazio | Pedra preta com o ícone | `Empty` |
| Ícones de listas e atalhos | Pedra cinzenta de canto cortado | Definições, menus, publicar |
| Datas de encontros | Pedra branca sobre calçada e friso de azulejo | Eventos |
| Comunidades | Pedra cortada com as iniciais | `Avatar` com `square` |
| Cores | Azulejos quadrados | `Swatches` |
| Chamadas, histórias e fotografias | Os mesmos botões, sobre fundo escuro | `Calls`, `story.css`, `lightbox.css` |

## Como uma app

- A moldura fica presa e a folha clara encaixa nela por baixo, com os cantos de cima redondos.
- Ao toque, o cromo não se seleciona; o texto das pessoas sim. No computador seleciona-se tudo. Ligações e imagens não se arrastam.
- A barra de deslocar é fina. No telemóvel, menus e janelas sobem do fundo.

## O que não entra

Postais, selos, andorinhas, ondas recortadas, cantos de balão e outros enfeites. Se um elemento só decora, sai.
