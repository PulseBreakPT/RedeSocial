# Ver sem conta: ligações abertas pelo autor

Por omissão nada muda: abrir `/p/…` ou `/perfil/…` continua a exigir conta. O autor pode, publicação a publicação ou para o próprio perfil, abrir uma ligação `/ver/<token>`.

## Rotas e dados

| Rota | Quem | O que faz |
| --- | --- | --- |
| `POST /api/auth/openDoor` | conta com sessão e termos aceites | cria ou renova por 30 dias a ligação de uma publicação própria ou do próprio perfil |
| `POST /api/auth/closeDoor` | conta com sessão | fecha uma ligação própria, ou todas |
| `POST /api/auth/doors` | conta com sessão | lista as ligações próprias abertas |
| `POST /api/auth/peek` | sem sessão, 60 por minuto e por IP | devolve o que está aberto nesse token |
| `GET /media/<id>?ver=<token>` | sem sessão, com o limite de `/media/` | entrega um ficheiro à vista nessa ligação |

O token tem 192 bits aleatórios. Guarda-se em `s_codes` com o prefixo `ver:`, o prazo, o autor e a publicação. Não há tabelas nem colunas novas e não se guarda quem abriu a ligação. A limpeza dos códigos expirados já existente apaga as linhas; apagar a conta também as apaga.

## O que o servidor confirma a cada pedido

- O prazo, a conta ativa, adulta, fora de memória e sem perfil privado.
- Publicação pública, publicada, elegível para recomendação e visível a um desconhecido sem papéis de equipa.
- Fora: comunidades, encontros, conteúdo sensível ou com aviso, exclusões de pessoas, coautores, pessoas marcadas, republicações, citações, duetos, sons de outros, fios e anexos.
- As menções no texto saem mascaradas. Local, ligações e nomes de quem reagiu ou comentou não são enviados.
- Com sessão iniciada, quem o autor bloqueou e as contas restringidas da beta não veem.

Token inválido, fechado e caducado dão a mesma resposta.

## Ameaças e riscos residuais

- **Reenvio da ligação:** quem a tiver pode passá-la a outros. É dito ao ligar; fechar tem efeito imediato.
- **Idade de quem abre:** sem conta não há idade declarada. Por isso só passa conteúdo público não sensível de adultos.
- **Cópias:** não se controla o que alguém gravou ou capturou.
- **Token no endereço:** pode ficar no histórico e nos registos de acesso. Só dá leitura do que está aberto, e a página não é indexada (`X-Robots-Tag: noindex`).
- **Bloqueados sem sessão:** quem sair da conta e tiver a ligação vê o mesmo que um desconhecido.
- **Política de privacidade:** o texto em vigor diz que é o autor quem escolhe a audiência. Convém nomear esta opção na próxima versão dos textos; não foi alterado aqui para não obrigar a nova aceitação sem decisão do responsável.

Testes: `core/porta.test.ts` e `server/porta.test.ts`.
