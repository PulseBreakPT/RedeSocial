# Revisão de controlos de segurança — 27/12/2026

**Referência auditada:** main `63018b1ebcb5f5e563332589a85050f1bf32c38d`. Âmbito: código e documentação do Lusorae, não configuração operacional atual. As provas estão indicadas abaixo; um teste isolado não certifica o ambiente real. Conservar o gate **NO-GO** para utilizadores reais.

Legenda: **I** = implementado, com testes/documentação identificados; **P** = parcial ou requer prova adicional; **A** = em falta; **N/A** = fora do âmbito atual. O estado não significa cobertura de todas as rotas nem certificação.

| Controlo da checklist | Estado | Evidência / limite |
|---|---|---|
| Chaves apenas no servidor; .env, Git, mapas de código e ficheiros privados | I/P | `docs/auditoria-segredos-dependencias.md`, `scripts/security-scan.mjs`, build e scanner de histórico na CI. Rever valores efetivos, artefactos servidos, histórico acessível e fornecedores; padrões não detetam todos os segredos. Revogar apenas credenciais reais comprovadamente comprometidas. |
| JWT aleatório, forte | N/A | Sessões opacas, aleatórias, com hash de token no servidor, não JWT de sessão. Segredos de outras integrações devem ser protegidos individualmente. |
| Credenciais administrativas por defeito, debug e logs | I/P | `server/config.ts`, `server/webSecurity.ts`, `core/authSecurity.test.ts`; configuração efetiva, política de rotação e logs de todos os serviços precisam de verificação operacional. |
| Login, hash de palavras-passe e sessão autenticada | I/P | Scrypt com salt por conta e migração de formato legado; Argon2id é preferível para novos sistemas segundo OWASP, não se presume troca para bcrypt/Argon2id. Sessões opacas no servidor, cookies protegidos, MFA e WebAuthn. Verificar no domínio final, real entrega e recuperação de gestor. |
| Rate limit por conta/IP, IPv6 /64, concorrência | I/P | `core/authSecurity.test.ts`, `server/web-security.test.ts`. Processo único, sem garantia distribuída. |
| Código de seis dígitos, recuperação curta e única | I/P | `core/auth.ts`, `core/authSecurity.test.ts`: 10 minutos e 5 tentativas; consumo único; reset revoga sessões/códigos. Não é link reutilizável de 15 minutos. SMTP/SMS reais ainda exigem prova. |
| Papéis, privilégios, administração e autorização de objetos | I/P | `core/staffAccess.ts`, `core/staffAdmin.test.ts`, `core/mediaAccess.test.ts`, `server/server.test.ts`: permissões no servidor, audiência e provas reforçadas. Testar cada nova rota, revogação, contas cruzadas e media. |
| Supabase RLS | N/A | Stack SQLite/PostgreSQL atrás de API; não acesso SQL direto do browser. Autorização por objeto e privilégio mínimo continuam obrigatórios. |
| Proteção e cifra dos dados dos utilizadores | P | Armazenamento privado, TLS quando remoto, acesso por API, hash de credenciais, backups cifrados e conversas secretas. A cifra de todos os dados ativos em repouso e gestão independente de chaves não estão provadas por estas medidas. |
| Parametrização SQL, validação ingressos, XSS/CSRF/SSRF/CORS | I/P | `server/storage.ts`, `core/schema.ts`, `server/app.ts`, `server/services.ts`, `server/web-security.test.ts`; rever os fluxos efetivamente expostos e as fronteiras de confiança. |
| HTTPS, headers e uploads seguros | I/P | `server/webSecurity.ts`, `server/media-security.test.ts`, testes de metadados e ficheiros, configuração descrita em `alojamento-lusorae.md`; não substitui verificação autenticada externa. |
| Rate limit geral, alertas, atividade suspeita | I/P | Contadores de abuso e monitorização agregada na API; monitorização local e testes de sondas documentados. Encaminhamento independente de alertas, escala e resposta humana requerem prova operacional. |
| Preço, pagamentos, marketplace, webhooks financeiros | N/A | Rede social não comercial. Não acrescentar estes fluxos. Futuros webhooks não financeiros precisam de autenticação apropriada, proteção contra replay e idempotência. |
| Idempotency keys | P | Existem salvaguardas específicas, não um mecanismo geral de idempotency keys. Testes de concorrência em autenticação, transações PostgreSQL, supervisão repetida e diário de eliminação; futuras mutações sensíveis devem declarar e testar garantias de repetição e efeitos parciais. |
| Dependências, scanner e testes de segurança | I/P | `.github/workflows/site.yml`: histórico, auditoria npm, testes e build, testes de PostgreSQL descartável e scan de artefactos. Não confundir CI com teste de carga ou penetração independente do VPS; testes ativos apenas em ambiente e janela autorizados. |
| Backup lógico da aplicação | I | `server/backup.ts`, `server/backup.test.ts`: AES-256-GCM, ficheiro privado, validação isolada com autenticação criptográfica. Não inclui media, sessões, códigos ou subscrições push; a confirmação não restaura a aplicação. |
| Backup de produção, cópia independente e restauro integral | P | `server/recovery-postgres.test.ts` e `alojamento-lusorae.md`: pg_dump/pg_restore descartável, revogação e reaplicação de apagamentos, resultados operacionais anteriores de backups locais. Falta evidência de destino independente autorizado, custódia da chave, recuperação completa em infraestrutura isolada e RPO/RTO medidos. |
| Restauro respeita eliminações | P | `server/deletionJournal.ts`, testes e procedimentos: diário HMAC v2, preparação/confirmação, âncora independente, veto a intenção pendente e replay. Não integrado em todos os caminhos de produção; não executar restauro automático nem afirmar que dados eliminados nunca reaparecem. |
| SSH por chave e firewall | P | `alojamento-lusorae.md` documenta evidência operacional anterior. Confirmar acesso alternativo funcional, autenticação sem palavra-passe, firewall IPv4 e IPv6 e regras do fornecedor; nunca abrir a porta interna da aplicação por conveniência. |
| Cinco documentos de segurança e mapa de ameaças | I | `01-seguranca.md` a `05-checklist-lancamento.md`, ligados no README, e `scripts/security-governance.test.mjs`. Requisitos antigos não são automaticamente evidência; rever CIs e impactos por alteração. |
| Minimização, finalidade, direitos e eliminação | I/P | `core/auth.ts`, `core/people.ts`, `core/tick.ts`, `03-protecao-dados.md`, registo de tratamento e DPIA. Eliminação lógica e retenção implementadas por categoria, mas dados históricos, logs, operadores externos e ciclo de backups ainda exigem prova, política validada e auditoria contínua. RGPD aplicável; LGPD/CCPA só após análise específica de jurisdição. |

## Reforços no candidato desta revisão

- Códigos temporários autenticados por HMAC com chave dedicada, limite transversal por conta e revalidação das autorizações antes da remoção de MFA.
- Pré-visualizações com limite global de concorrência, deduplicação, cache limitada e prazos, sem redirecionamentos de HTTPS para HTTP; rejeição de caminhos HTTP ambíguos antes de normalização.
- Scanner reforçado para credenciais npm, ficheiros privados, source maps e mensagens históricas de commits. Nenhum sinal encontrado no histórico inspecionado da revisão base (450 commits, 4.162 blobs); a auditoria não cobre segredos arbitrários nem todas as configurações externas.
- A chave de OTP deve ser configurada em produção fora do repositório, e a integração em produção e os fluxos reais necessitam de validação.

## Resultado e próximos passos

- Não trocar a proteção de palavra-passe ou reescrever módulos sem comparar parâmetros, migração, consumo de memória e testes.
- Priorizar a cópia independente cifrada, com custódia exclusiva e prova de recuperação. A rotação de chaves deve preservar a capacidade de recuperar cópias ainda legítimas; não eliminar uma chave em uso sem um plano.
- Integrar o diário de eliminação com persistência, âncora independente, falhas de processo/disco e validação de todas as vias de eliminação; testar recuperação com dados sintéticos e revogar sessões e capacidades antigas antes de libertar o ambiente recuperado.
- Manter o lançamento público bloqueado até às provas operacionais, contactos legais, proteção de menores e requisitos do [registo de conformidade](../conformidade/registo.md). Nenhum teste desta ronda implicou custos ou acesso a dados reais.

## Referências primárias (consultadas em 27/12/2026)

- [RGPD — artigos 5, 17, 25 e 32](https://eur-lex.europa.eu/eli/reg/2016/679): retenção, apagamento sujeito a exceções, proteção desde a conceção, segurança proporcional, recuperação e avaliação regular das medidas.
- [CISA — StopRansomware Guide](https://www.cisa.gov/sites/default/files/2025-03/StopRansomware-Guide%20508.pdf): cópias cifradas e independentes/offline, com verificação regular de recuperação.
- [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/): referência técnica para avaliar autorização, lógica e restantes controlos; não constitui certificação jurídica.
- [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html): escolha e parametrização de funções de derivação de palavras-passe.

**Verificação local desta revisão:** 2 testes de governação, 16 testes de backup/diário/recuperação aprovados; 1 ensaio de PostgreSQL integral ignorado por não existir o contentor descartável da CI. O teste novo confirma que a cópia lógica retém credencial e chave pública de passkey, exclui sessões/códigos/subscrições push e rejeita uma chave de cifra diferente, sem alterar a base original. Não foi realizado novo restauro da VPS nesta revisão.
