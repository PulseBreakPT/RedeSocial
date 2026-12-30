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

- Botões e campos: `--vez`, 12 px. Cartões: `--carta`, 16 px. Pessoas em círculo, comunidades em quadrado redondo.
- Onde estás: linha azul direita de 3 px nos separadores e na barra de baixo, fundo azul no menu do lado e nas escolhas.
- Manrope nos títulos, DM Sans no resto, Barlow Condensed nos números.

## O que não entra

Postais, selos, andorinhas, ondas recortadas, cantos de balão e outros enfeites. Se um elemento só decora, sai.
