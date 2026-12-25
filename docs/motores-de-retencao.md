# Motores de retenção

Voltar ao Largo tem de valer a pena por causa das pessoas. O ciclo é: descobrir, interagir, criar relações, participar, voltar.

**Fora disto, sempre:** sequências de dias, pontos, níveis, classificações, prémios e avisos feitos só para chamar. O que existia desse género (dias seguidos, níveis nas comunidades) foi retirado.

| # | Motor | O que faz | Onde |
|---|---|---|---|
| 1 | Primeiros passos | Interesses, terra, pessoas, comunidade e primeira conversa, um de cada vez. Salta-se e dispensa-se. (novo) | `core/ligar.ts`, Início |
| 2 | Início por pessoas e assuntos | A primeira publicação de quem chegou sobe até ter uma resposta, e diz porquê. (melhorado) | `core/posts.ts` |
| 3 | Descoberta | As comunidades aparecem pelos amigos, interesses e terra em comum, com a razão à vista. (melhorado) | `core/groups.ts` |
| 4 | Círculos | Espaços secretos para alguns amigos. Só quem os cria convida. (novo) | Comunidades, Círculos |
| 5 | Conversas a meio | Respostas e perguntas por continuar, três de cada vez, até responderes, reagires ou as tirares. (novo) | Início |
| 6 | Histórias do dia | Já existiam. | Início |
| 7 | Pergunta do dia | Mostra primeiro amigos e pessoas com um interesse em comum. (melhorado) | `/pergunta` |
| 8 | Memórias | Já existiam. Ganharam os álbuns e as cápsulas ao lado. | `/memorias` |
| 9 | Cápsulas do tempo | Fechadas até ao dia, também para quem as fez. A sós ou com amigos. (novo) | `/memorias?ver=capsulas` |
| 10 | Encontros | Já existiam. Um encontro novo da tua gente entra no que perdeste. | `/eventos` |
| 11 | Desafios | Uma ideia da comunidade, a que se responde publicando. Sem vencedores. (novo) | Comunidade, Desafios |
| 12 | Álbuns a várias mãos | De amigos ou de uma comunidade. Quem sai leva as suas fotografias. (novo) | `/memorias?ver=albuns` |
| 13 | Celebrações | Aos anos juntam-se as amizades que fazem anos. (melhorado) | Início, `/aniversarios` |
| 14 | O que perdeste | Depois de oito horas fora: respostas, anos, publicações, encontros e comunidades. Seis linhas, no máximo. (novo) | Início |
| 15 | Avisos com juízo | Gostos e afins interrompem cinco vezes por dia, no máximo; os outros ficam só na lista. O resumo diário só sai se houver novidades de pessoas. (melhorado) | `core/ctx.ts`, `core/tick.ts` |

## Como se mede
Em Moderação, «Saúde da rede»: quem voltou exatamente 1, 7 e 30 dias depois de entrar, quem fez a primeira amizade, quem teve resposta à primeira publicação, e as conversas, comunidades e amizades vivas nos últimos 30 dias.

São só somas, e nenhuma percentagem aparece com menos de dez pessoas. As contas apagadas não entram, por isso os números podem parecer um pouco melhores do que são. Estes números não alteram o que cada pessoa vê.

Os pesos e limites (sete pontos para a primeira publicação, cinco avisos leves, oito horas de ausência) são um ponto de partida, por ajustar quando houver gente a usar.
