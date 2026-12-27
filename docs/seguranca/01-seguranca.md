# 01 — Norma de segurança do Largo

**Âmbito:** rede social não comercial, sem pagamentos, contas empresariais, marketplace ou plataforma de programadores. Este documento governa alterações futuras; não é certificação de produção. Revisão inicial: 25/12/2026, PR #53.

## Arquitetura e regras obrigatórias

- O browser é uma origem de pedidos não confiável. A API autentica no servidor, valida esquemas e aplica autorização de operação e de objeto antes de ler/escrever. Nenhuma decisão de segurança pode depender apenas de componentes React, de campos escondidos ou da rota.
- Segredos vivem no ambiente privado do servidor, nunca em Vite, `.env` público, logs, source maps, URL, artefactos Pages ou Git. Usar segredos distintos por ambiente e mínimo privilégio; rodar/revogar credenciais comprometidas no fornecedor. Nenhum segredo confirmado no scan anterior; não há revogação fictícia.
- Hash de palavra-passe: scrypt v2 com salt aleatório e parâmetros N=32768, r=8, p=3; formato legado migrado ao entrar. Argon2id é uma alternativa preferida pelo OWASP; não trocar um KDF validado sem testes de migração e recursos.
- TLS obrigatório em produção, proxy explicitamente confiável, cookies `__Host-contas` HttpOnly/Secure/SameSite=Lax, CSP, HSTS, no framing e no sniff. CORS exige origem exata; mutações JSON exigem origem autorizada. Identificadores não são credenciais.
- SQLite/PostgreSQL só através do servidor: parâmetros SQL, armazenamento privado, TLS verificado para PostgreSQL remoto. Largo não usa Supabase ou acesso SQL direto do browser. Se no futuro usar infraestrutura com RLS, políticas deny-by-default e testes cruzados passam a ser obrigatórios; não assumir isolamento por simples presença de RLS.
- Ficheiros têm validação de origem, tipo e tamanho, quotas concorrentes, autorização atual e janela temporal; links externos com SSRF-safe DNS e limites. Não servir pastas de dados, backups, .git, .env, source maps ou symlinks.
- Logs e respostas de erro não podem conter códigos, tokens, palavras-passe, conteúdo privado ou stack traces de produção. Auditoria administrativa tem acesso especializado.
- Não existem pagamentos a verificar, nem webhooks de pagamentos. Antes de introduzir qualquer webhook autorizado, exigir assinatura verificada no servidor, janela temporal, proteção replay e idempotência. OAuth usa state/nonce/PKCE; não é webhook.
- A publicação GitHub Pages é demonstração com dados fictícios ou locais; não é ambiente de utilizadores reais. O seu frontend é público por natureza.

## Evidência e procedimento

`server/app.ts`, `server/services.ts`, `server/webSecurity.ts`, `core/schema.ts`, `core/mediaAccess.ts`, `server/storageSecurity.ts`. Antes de integrar cada alteração, executar `npm run check`, `npm audit --audit-level=high`, scan de histórico e build backend. Testar abuso apenas numa instância local ou de ensaio autorizada; não correr scans de carga/ataque na produção pública sem janela e autorização específicas. Não enviar código, dados ou credenciais a scanners externos não autorizados.

Fontes: [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/), [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [relatório de auditoria](../relatorio-seguranca-2026-12-25.md).

### Idempotência e acesso ao histórico de mensagens

Uma repetição de envio com a mesma chave só devolve a projeção da mensagem se pertencer ao mesmo remetente/conversa e continuar visível para a sessão: ocultação, limpeza de histórico ou expiração não podem ser contornadas por repetição. Editar exige visibilidade atual e lugar ativo; reagendar ou enviar já exige lugar ativo e permissão de escrita atual. A autorização revogada não é tratada como sucesso de envio. O registo ainda existente mantém a deduplicação; após eliminação física uma chave antiga não constitui um diário durável de deduplicação, que permanece uma limitação distinta. Base técnica: [OWASP Authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) e [Business Logic Security](https://cheatsheetseries.owasp.org/cheatsheets/Business_Logic_Security_Cheat_Sheet.html).

### Denúncias de comentários e proteção de vítimas

O servidor verifica a publicação e toda a cadeia visível do comentário, incluindo restrições e bloqueios, antes de copiar a prova para a moderação. Uma resposta cujo ascendente está oculto não é reportável por adivinhação do identificador; ciclos e relações inconsistentes entre publicações são recusados. Quem publicou pode denunciar um comentário que ocultou e ainda vê; não precisa de o tornar público de novo. A denúncia da conta continua possível mesmo após bloqueio e as denúncias anteriores conservam o tratamento aplicável. Referência de boas práticas: [Better Internet for Kids — denúncia, bloqueio e restrição](https://better-internet-for-kids.europa.eu/en/dsaforyouth-toolkit/reporting-making-it-easy-speak-and-get-help).

### Atribuição e recuperação de denúncias

Uma denúncia só pode ficar atribuída a uma conta adulta ativa com capacidade de tratar casos, sem conflito de interesses e com autenticação reforçada configurada no ambiente real. Para casos da categoria de menores, exige também a capacidade específica de proteção de menores. Uma denúncia escalada, ou relativa a uma pessoa da equipa, requer administração. A escalação e a alteração de cargos libertam atribuições incompatíveis, mantendo rasto da revogação; a fila deixa de ficar presa a responsáveis que perderam autorizações. A validação é feita no servidor antes de escrever e o seletor apresenta as capacidades conhecidas, sem substituir a validação. Não implica que a equipa tenha cobertura operacional permanente. Referência: [EDPB — proteção de dados por conceção e por defeito](https://www.edpb.europa.eu/sme/be-compliant/be-compliant_en).


### Verificação de desvios do isolamento no VPS

Em 27/12/2026, 18h49 (Europe/Lisbon), a consulta autorizada ao VPS confirmou o serviço Lusorae com utilizador/grupo próprios, sem capacidades, `NoNewPrivileges=yes`, `ProtectSystem=strict`, `ProtectHome=yes`, `PrivateTmp=yes` e restantes restrições da baseline. A aplicação e PostgreSQL escutavam apenas em loopback; SSH e HTTP(S) nas portas esperadas. O teste externo da beta regressou 401, o interno 200; backup e deploy terminaram com sucesso. Às 19h02 foram novamente confirmadas as portas, a unidade carregada e em execução, conjunto de capacidades vazio e ausência de alterações pendentes de recarga do systemd.

`npm run vps:isolation` (ou `node scripts/lusorae-vps-isolation.mjs`) é uma verificação **local, só de leitura**, para o VPS Ubuntu atual, não para CI. Usa propriedades selecionadas por `systemctl --all show`, incluindo o estado ativo, a necessidade de recarregar e o conjunto vazio de capacidades; analisa sockets TCP por `ss -H -ltn` sem consultar dados de utilizadores, processos ou credenciais. A lista esperada é específica da arquitetura atual. Retorna 0 se a baseline corresponder, 2 em desvios, 3 se a consulta não for possível. Não reinicia, instala, altera firewalls, envia alertas ou efetua compras. A CI testa apenas saídas sintéticas. Qualquer alerta requer confirmação operacional; este controlo não prova regras de firewall, acesso externo, sockets UDP/Unix, inexistência de intrusão ou segurança absoluta. Só considerar monitorização recorrente após executar e validar o script real no VPS autorizado; preservar o monitor existente e não duplicar temporizadores.

Referências: [systemctl show](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html) (propriedades estruturadas) e [systemd.exec](https://freedesktop.org/software/systemd/man/latest/systemd.exec.html) (isolamento de unidades). A documentação do `ss` em Ubuntu Noble não abriu nesta consulta; o formato da listagem foi observado no VPS.
