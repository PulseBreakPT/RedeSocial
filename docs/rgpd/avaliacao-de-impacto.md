# Avaliação de impacto sobre a proteção de dados (RGPD, art. 35.º)

> **Rascunho.** Parte do [registo das atividades](registo-de-tratamento.md) e do que o código faz hoje. As notas de probabilidade e gravidade são uma primeira proposta, para discutir com um advogado. Tem de ficar fechada **antes** de a rede abrir a pessoas reais.

## É preciso fazê-la?

**Sim, pela nossa leitura.** O art. 35.º pede-a quando há risco elevado, e as orientações europeias apontam que, na maioria dos casos, dois critérios indicam necessidade de AIPD; não é uma regra automática. O Lusorae apresenta riscos que justificam uma avaliação antes do lançamento, distinguindo a beta 18+ da eventual abertura futura a menores:

| Critério | No Lusorae |
|---|---|
| Pessoas vulneráveis | A beta real destina-se a adultos (18+). A idade é declarada e não comprovada; continuam os riscos de falsa declaração, contas anteriores e de interação entre adultos vulneráveis. Uma eventual abertura a menores a partir dos 13 anos é uma decisão futura, não a configuração desta beta. |
| Dados muito pessoais | Mensagens privadas, posição partilhada, o que cada um conta sobre si |
| Avaliação de pessoas | A ordem do Início dá pontos a pessoas e assuntos; há sinais automáticos no texto do que se publica: burla, ameaça, ódio, ataques, perigo para menores, conteúdo sexual, spam e pessoa em risco |
| Grande escala | A escala é um cenário de crescimento, não uma dimensão atual comprovada |

Verificar, perante os tratamentos efetivamente realizados, a [lista de tratamentos sujeitos a AIPD da CNPD](https://www.cnpd.pt/organizacoes/outras-obrigacoes/avaliacao-de-impacto/) (Regulamento n.º 798/2018). A consulta prévia do art. 36.º é distinta da elaboração da AIPD e exige decisão do responsável quando o risco residual elevado não possa ser mitigado.

## Evidência e alcance da idade na beta (28/12/2026)

- `server/config.ts` ativa o modo 18+ por defeito na configuração real, mas admite desativação explícita; confirmar o valor efetivo na infraestrutura antes de declarar o controlo operacional.
- `server/adult-beta.test.ts` especifica testes HTTP/WebSocket num servidor isolado: recusa menores e datas inválidas antes de criar conta/sessão; preserva acesso a apoio, segurança, exportação e apagamento em contas anteriores, sem funções sociais. Não comprova a idade real, a configuração instalada nem um ensaio num Android físico.
- O art. 8.º do RGPD e o art. 16.º da [Lei n.º 58/2019](https://diariodarepublica.pt/dr/detalhe/lei/58-2019-123815982) têm âmbito específico de consentimento, não estabelecendo uma idade geral de admissão à rede. Aplicar medidas de garantia da idade proporcionais e minimizadas, considerando a [declaração 1/2025 do CEPD](https://www.edpb.europa.eu/documents/statement/statement-12025-on-age-assurance_en). Nenhuma reabertura ou alteração de política de idade é autorizada por esta revisão documental.

## O que se faz com os dados

Uma pessoa cria conta, diz a idade, escreve, publica e conversa. O servidor guarda isso, mostra-o a quem ela escolheu, ordena o Início e avisa quem deve ser avisado. Uma equipa trata de denúncias. Não há publicidade, venda de dados, contas de empresa nem estatísticas de terceiros.

## É necessário e proporcional?

| Pergunta | Resposta |
|---|---|
| Pede-se só o que faz falta? | Obrigatórios: nome, data de nascimento e um contacto. O resto é opcional. |
| Porquê a data inteira e não só a idade? | Calcula o escalão etário declarado e permite lembrar os aniversários. Não comprova a idade real; deve avaliar-se se basta uma informação menos precisa por finalidade. Os amigos podem ver só o dia e o mês, conforme as definições. |
| Dá para usar sem ordem automática? | Sim, no separador Recente. Os pontos podem ser limpos. |
| Os sinais automáticos decidem alguma coisa? | Não. Chamam uma pessoa da equipa, que decide e tem de dar o motivo. Há recurso. |
| Como se exercem os direitos? | Exportar, corrigir, limitar quem vê e apagar a conta, tudo nas Definições. O restante, pelo contacto de privacidade publicado, sujeito a confirmação operacional atual. Na beta, há apoio interno autenticado, que não substitui esse contacto. |
| Quanto tempo ficam? | Prazos no registo. Há quatro por fixar. |

## Riscos

Probabilidade e gravidade de 1 (baixa) a 4 (muito alta). «Depois» é o que sobra com as medidas que já existem no código.

| # | O que pode correr mal | A quem dói | Antes | O que já existe | Depois |
|---|---|---|---|---|---|
| 1 | Alguém entra na conta de outra pessoa | A própria e quem fala com ela | 3 × 4 | scrypt, limite de tentativas, segundo passo, chaves de acesso, lista de sessões, confirmação da palavra-passe no que é sensível | 2 × 3 |
| 2 | Fuga da base de dados | Toda a gente | 2 × 4 | Permissões no servidor, cópias cifradas, conversas secretas cifradas entre aparelhos | 2 × 4 |
| 3 | A equipa lê o que não deve | Quem conversa em privado | 2 × 4 | A equipa não abre conversas; só vê o que foi denunciado; cargos com permissões; cada ação fica escrita e não se apaga | 1 × 3 |
| 4 | Um adulto aborda uma criança | Pessoas de 13 a 17 anos | 3 × 4 | Conta privada, mensagens só de amigos, bloqueio da publicação e conversa no servidor real até existir validação proporcional; nenhuma relação adulta sem prova concede poderes; apoio acessível, sinais de risco, denúncia em cada mensagem | 2 × 4 |
| 5 | Alguém mente na idade | Pessoas com menos de 18, incluindo crianças | 4 × 3 | Data de nascimento obrigatória; o servidor em modo de beta adulta recusa novos registos de menores e datas inválidas, limita contas anteriores e permite denúncia e exercício de direitos. Não comprova a maioridade real. | 3 × 3 |
| 6 | Perseguição pela posição ou pelos hábitos | Quem foge de alguém | 2 × 4 | Posição só quando se partilha, com fim; bloqueio total; «última vez» que se pode esconder; a meteorologia usa a terra escrita e não o aparelho | 1 × 4 |
| 7 | O IP fica à vista numa chamada | Quem liga a desconhecidos | 3 × 2 | Está dito na política de privacidade | 3 × 2 |
| 8 | O Início fecha as pessoas numa bolha ou prende-as | Toda a gente, mais os novos | 2 × 3 | Separador Recente, fim da lista, limites de tempo e descanso, sem sequências nem prémios | 1 × 2 |
| 9 | Uma denúncia falsa tira voz a alguém | Quem é denunciado | 3 × 2 | Decisão humana, motivo escrito, recurso visto por outra pessoa | 2 × 2 |
| 10 | Uma conta apagada volta numa cópia de segurança | Quem saiu | 2 × 3 | As cópias não levam sessões nem ficheiros; máximo de 20 | 2 × 3 |
| 11 | Dados seguem para fora da União sem base | Quem usa Google, Apple, chamadas ou IA | 3 × 2 | Só quando a pessoa usa essas funções; IA desligada de origem | 3 × 2 |
| 12 | Dados sensíveis ou de alegadas infrações são expostos numa denúncia | Denunciantes, denunciados e pessoas citadas | Por avaliar | #154 limita a equipa comunitária a sinais de possível spam sem provas, identificação de casos ou decisão; equipa da plataforma sujeita a permissões | Requer avaliação |

## O que ainda falta para baixar os riscos

| Risco | Medida | Quem | Até quando |
|---|---|---|---|
| 2 | Cifrar o disco e a ligação à base de dados no alojamento; ensaiar o aviso à CNPD em 72 horas | **Por preencher** | Antes de abrir |
| 4 e 5 | Definir confirmação de idade e responsabilidade parental proporcionais, alternativas, contestação e quem responde a sinais de abuso; #93 limita acessos; #107 impede poderes reais sem prova, mas não prova vínculo; validar apoio e revogação | **Por preencher** | Antes de abrir |
| 7 e 11 | Pôr um servidor de chamadas próprio na União Europeia, com a opção de esconder sempre o IP | **Por preencher** | Antes de abrir |
| 10 | Prazo das cópias e lista de contas a voltar a apagar depois de um restauro | **Por preencher** | Antes de abrir |
| 12 | Mapear categorias especiais e dados de infrações em conteúdo, provas, triagem e avisos; verificar fundamento específico dos arts. 9.º/10.º além do art. 6.º, necessidade e acesso; avaliar riscos residuais e testar preservação/eliminação. | **Por preencher** | Antes de abrir |
| Todos | Fixar os quatro prazos em falta no registo | **Por preencher** | Antes de abrir |

## Ouvir as pessoas

O art. 35.º, n.º 9, pede a opinião de quem vai usar, quando fizer sentido. Proposta: mostrar o resumo desta avaliação a um grupo pequeno de pessoas, com pais e jovens, e escrever aqui o que disserem.

## Conclusão provisória

Com o que já existe, os riscos 2, 4 e 5 continuam altos; o risco 12 ainda não foi formalmente avaliado. **Não abrir a pessoas reais** enquanto as medidas acima não estiverem feitas, o que é também o que diz a [lista de lançamento](../seguranca/05-checklist-lancamento.md). Se, mesmo com elas, um risco continuar elevado, é obrigatório consultar a CNPD antes de começar (art. 36.º).

| | |
|---|---|
| Feita por | **Por preencher** |
| Parecer do encarregado da proteção de dados | **Por preencher**, se houver |
| Decisão do responsável e data | **Por preencher** |
| Próxima revisão | Um ano depois de abrir, ou antes, se mudar o que se faz com os dados |
