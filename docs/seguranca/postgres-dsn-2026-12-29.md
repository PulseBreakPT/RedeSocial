# Fronteira de configuração PostgreSQL — 29/12/2026

**Âmbito:** revisão de código na main `105a415cdb8d5c5248352fbd4454be944aa9e9f2`. Configuração do servidor não alterada; nenhuma ligação a bases reais nem manipulação de dados de utilizadores.

## Causa comprovada

O controlo existente de TLS decidia se um destino era loopback a partir da autoridade do URL, mas o parser efetivamente usado por node-postgres admite parâmetros de query que substituem o host, porta, utilizador e palavra-passe. Um objeto `pg.Client` construído com uma ligação sintética contendo `@localhost` e um parâmetro de host remoto apresentava como host efetivo o destino remoto e SSL desativado; a construção não abriu qualquer socket. Outro ensaio mostrou que uma porta ausente no URL recorria a `PGPORT` do ambiente. Parâmetros repetidos podem ser lidos de forma diferente pelos parsers (primeiro valor em `URLSearchParams.get`, último valor na interpretação do driver). É um risco de configuração, não evidência de intrusão ou de uma ligação insegura em produção.

## Correção

Antes de abrir a base, `postgresConnection` requer URL PostgreSQL com utilizador, host TCP e base explícitos, sem fragmento ou hostname percent-encoded que possa mudar de interpretação (por exemplo socket Unix escondido). O mesmo elemento de destino não pode aparecer também como parâmetro de query; parâmetros duplicados são recusados. Na falta de porta explícita normaliza para 5432, sem herdar `PGPORT` de outro serviço. Uma porta explícita válida é preservada. Mantém opções inequívocas como `application_name`, a seleção de TLS existente para loopback e a fixação `verify-full` para destinos remotos. Não troca motor, senha, role, base, schema, dependências ou política de transporte.

Dois novos testes de regressão em `server/storageSecurity.test.ts`: antes **2 falhas/6 aprovados** (host alternativo aceite e fallback de porta), depois **8/8 aprovados**, incluindo os testes originais do armazenamento. Foram construídos objetos reais do driver, sempre sem `connect()`. Os testes verificam host, utilizador, base, porta e SSL efetivos em cenários fictícios, recusa de formas alternativas, preservação da porta explícita, SSL remoto e loopback. TypeScript aprovado; CI completa obrigatória antes de integrar, incluindo PostgreSQL descartável.

## Operação e limites

- Antes de promover a versão no VPS, o operador confirma privadamente apenas a forma da configuração (sem mostrar DSN, nome do utilizador, password, endereço ou base): utilizador/host/base presentes, porta explícita se não for 5432, sem parâmetros alternativos/repetidos, SSL conforme destino. Se a configuração atual depender de um valor implícito ou de um parâmetro rejeitado, **não promover** até o destino canónico ser validado.
- Manter o isolamento, proteção de segredos, controlo estrutural do processo de deployment, CI, backup e verificações de saúde. Não contornar o gate, não reiniciar a base nem fazer ensaio contra produção por causa desta revisão.
- O controlo não avalia DNS real, firewall, gestão de credenciais, certificado efetivamente apresentado, privilégios ou esquema da base viva. A autenticação/identidade reais e o destino efetivo no VPS continuam dependentes da configuração e da validação operacional. Não afirmar prova de transporte de todos os dados por este teste.
- Reversão por PR testado e promoção através do procedimento aprovado, preservando dados; não requer migração nem restauro de dados.

**Fontes oficiais, 29/12/2026:** [node-postgres — Connecting](https://node-postgres.com/features/connecting), [SSL](https://node-postgres.com/features/ssl), [PostgreSQL 17 — Connection strings, parâmetros e verify-full](https://www.postgresql.org/docs/17/libpq-connect.html). O comportamento de precedência foi comprovado adicionalmente com o parser/driver da árvore de dependências bloqueada. Boa prática de isolamento e validação técnica, não conclusão regulamentar.
