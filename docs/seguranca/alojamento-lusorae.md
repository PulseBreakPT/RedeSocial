# Lusorae — preparação de infraestrutura privada

Estado em 27/12/2026, 00:16 (Europe/Lisbon): **NO-GO público; beta privada autorizada pelo proprietário**. O domínio e www resolvem para o VPS contratado; os subdomínios de serviços legados foram preservados. Sem autenticação de pré-visualização, o domínio devolve 401 e não permite aceder ao motor social. Após o gate, a aplicação real está disponível para testes. Pages continua a ser uma demonstração independente da VPS.

## Evidência nesta data

| Componente | Evidência | Estado |
|---|---|---|
| VPS | Hostinger KVM 1, França/Paris, Ubuntu 24.04 LTS, 1 vCPU / 4 GB / 50 GB | validado |
| DNS | Resolução de raiz e www confirmada pela VPS; HTTPS redireciona www ao domínio canónico; monitorização DNS periódica | validado |
| TLS | Let's Encrypt emitido para os dois nomes; renovação agendada; HTTP redirecionado; HTTPS validado sem ignorar certificado; HSTS de 7 dias em raiz e www, sem incluir outros subdomínios | validado; renovação real por comprovar |
| Firewall/SSH | UFW deny incoming, SSH limitado, HTTP/HTTPS; Fail2Ban ativo, autenticação por palavra-passe SSH desativada, segunda consola de recuperação confirmada | validado no servidor |
| PostgreSQL | 16 local, escuta loopback, papel não-superutilizador dedicado, segredos privados | validado |
| Aplicação | versão integrada #103, Node 24 LTS com soma SHA256, compilação backend/verificação HTTP local 200, dependências auditadas sem alertas conhecidos; serviço não privilegiado | staging privado, não produção pública |
| Backup | pg_dump cifrado diário (inclui tabela de media PostgreSQL), catálogo verificado, restauro isolado inicial bem-sucedido de 1 linha e 0 ficheiros; teste separado com 1.048.581 bytes de media sintéticos, em duas partes, com igualdade de comprimento e integridade; backup cifrado de configurações | parcial; recuperação integral, independente e após eliminação em falta |
| Monitorização | verificações locais de serviço/DB/HTTPS/certificado/backup/disco, resolução IPv4, redirecionamento www e HSTS, timer de 5 minutos; aviso de certificado a 21 dias; estado OK | local validado, alertas externos não configurados |
| Email/identidade/idade/contratos | não se consideram concluídos com o simples alojamento | bloqueado externamente / revisão humana |

## Domínio e prontidão para email

- A raiz e www permanecem operacionais. SPF provisório (softfail) e DMARC sem rejeição foram publicados; não constituem validação de remetentes, monitorização por relatórios ou entrega de correio. A política definitiva requer inventário dos remetentes, endereço de relatórios controlado, SPF e DKIM alinhados e ensaios de envio/receção; não ativar bloqueio DMARC antes de validar.
- O painel não apresenta um serviço de caixa de correio incluído e não há MX. O registo DKIM de um serviço anterior foi preservado; não configurar MX ou SMTP fictício nem publicar contactos não operacionais. Não contratar serviços nem ativar testes pagos.
- CAA em www restringe a emissão à Let's Encrypt. Não aplicar restrição no domínio raiz sem conhecer a renovação dos três subdomínios legados, que permanecem inalterados.
- DNSSEC: a zona não publica DNSKEY/DS; o formulário exige a chave real do fornecedor de DNS. Não publicar DS ou chaves inventadas sem assinatura ativa, pois pode inutilizar a resolução.
- IPv6 foi atribuído ao VPS: HTTPS e gate validados a partir do próprio servidor; falta testar acesso externo por IPv6 e regras de firewall antes de publicar AAAA.
- As notificações de segurança, estado do serviço e validade estão habilitadas no fornecedor; validade do domínio e certificado devem continuar em revisão, sem pagamentos automáticos autorizados por esta operação.
- A indexação pública/SEO fica bloqueada nesta fase. O estado local do serviço não prova disponibilidade externa contínua. A abertura pública continua dependente de segurança, RGPD, moderação, proteção de menores, recuperação e decisão do proprietário.

Referências: [Hostinger — DNSSEC](https://www.hostinger.com/support/3667267-how-to-use-dnssec-records-at-hostinger/), [Hostinger — DNS de email](https://www.hostinger.com/support/8671319-set-up-a-domain-for-hostinger-email-manually/), [Let's Encrypt — CAA](https://letsencrypt.org/docs/caa/).

## Verificação externa independente do VPS

Executar `npm run ops:beta:check` a partir de uma máquina externa com conectividade HTTP/HTTPS e curl. A sonda não usa credenciais, cookies, conteúdo da aplicação, payloads, redirecionamentos seguidos ou serviços pagos. Faz três pedidos HEAD de baixo impacto: HTTPS canónico (deve devolver 401, realm da beta, no-store, HSTS e noindex), www seguro (301/308, destino canónico, HSTS e noindex) e HTTP (301/308 para HTTPS). A validação TLS é mantida. Ignora frames CONNECT do proxy; timeout ou falha da sonda não prova falha da VPS. Saída JSON sem cabeçalhos sensíveis: 0 verificado, 1 investigar, 2 possível abertura indevida (confirmar imediatamente por uma segunda evidência independente). As cinco rondas existentes podem reutilizar a sonda; não acrescenta uma sexta tarefa nem uma rotina paga. A sonda deve deixar de exigir 401 apenas após decisão explícita de lançamento e revisão de segurança.

Evidência em 27/12/2026, 00:28: 8 testes sintéticos passaram; sonda externa observou 401/301/301 sem desvios. Isto não prova disponibilidade contínua nem acesso autenticado; combinar com monitorização local, verificação do SHA e testes isolados. Enviar alerta quando existir alteração relevante; não notificar cada verificação normal. [curl — documentação](https://curl.se/docs/manpage.html), [OWASP — HSTS](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Strict_Transport_Security_Cheat_Sheet).

## Configuração mínima reproduzível

Ubuntu LTS atualizado; utilizadores de compilação e execução distintos e não privilegiados; Node LTS obtido do fornecedor oficial com checksum verificado; PostgreSQL local com role própria e password aleatória; armazenamento de media na DB (não expor a porta); segredos num ficheiro de ambiente exclusivamente privado, nunca no repositório. Nginx com TLS válido/redirect canónico e gate de acesso à beta privada que deve negar acessos anónimos. Para servidor atrás de Nginx: `LARGO_BIND_HOST=127.0.0.1`, `PORT=8787`, `PUBLIC_URL=https://lusorae.pt`, `TRUST_PROXY=1`, `TRUST_PROXY_IPS=127.0.0.1,::1`; não aceitar cabeçalhos de proxy externos. Limite de upload e WebSockets devem ser validados com o reverse proxy antes de abrir o gate. Não ativar cookies, email, ferramentas externas ou novos fornecedores sem revisão. Nenhuma compra ou upgrade autorizado.

Entrega automática da beta privada validada em #103: verificar SHA exato da main e CI completa aprovada, compilar como utilizador não privilegiado, verificar artefacto e dependências, backup antes de promover, lock de deployment, trocar release de forma atómica, health check, rollback de código só quando compatível com dados; nunca restaurar automaticamente a DB ativa. Antes da abertura, realizar teste de carga proporcional e de autenticação/conversa/média entre duas contas de teste; testar recuperação com dados sintéticos e revogação/eliminação pós-restauro. Sem custos adicionais, sem alegar segurança absoluta.

Referências técnicas consultadas: [Hostinger — VPS](https://www.hostinger.com/tutorials/how-to-set-up-vps/), [Ubuntu — firewall](https://ubuntu.com/server/docs/firewalls/), [Ubuntu — atualizações](https://ubuntu.com/server/docs/how-to/software/automatic-updates/), [PostgreSQL 16 — ligações](https://www.postgresql.org/docs/16/runtime-config-connection.html), [Let's Encrypt — HTTP-01](https://letsencrypt.org/docs/challenge-types/), [NIST — contingência](https://csrc.nist.gov/pubs/sp/800/34/r1/upd1/final).

### Revisão estrutural explícita — proposta controlada (27/12/2026)

O publicador instalado recusa alterações de armazenamento, esquema, tipos ou migração antes de compilar. O PR #112 adiciona somente dois campos opcionais a uma linha JSON da conta, sem alterar DDL, índices ou conversão dos registos legados; o teste HTTP de reinício carrega uma linha antiga e uma nova e verifica que o histórico não vira uma aceitação. A CI deve executar o mesmo teste em PostgreSQL isolado. O carregamento, a gravação JSONB parametrizada e o patch preservam campos desconhecidos; rollback de código conserva os dados, não restaura a base automaticamente.

O verificador versionado `scripts/structural-review.mjs` é uma proposta para **revisão administrativa específica**, não uma alteração automática de produção. Só aceita uma autorização de root guardada fora do checkout com modo privado, prazo máximo de duas horas, SHA anterior e SHA candidato exatos, classificação de campos JSON opcionais e referência PR. Só pode validar `core/types.ts` como único caminho estrutural alterado; armazenamento, esquema e migrações continuam bloqueados. O publicador deve continuar a exigir CI completa do SHA, bloqueio exclusivo, backup, compilação segregada e saúde, sem alteração das garantias existentes. Nenhum código do checkout pode emitir a autorização ou instalar o verificador. Antes da instalação deve rever-se o helper, guardar a configuração anterior e testar sintaxe, casos de negação e reversão; aprovação do par exato só após revisão e preservação de dados. A versão atual da VPS mantém o gate original até esta avaliação e integração explícita.
