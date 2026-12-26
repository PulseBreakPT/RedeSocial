# Lusorae — preparação de infraestrutura privada

Estado em 26/12/2026, 23:42 (Europe/Lisbon): **NO-GO público**. O domínio lusorae.pt e www resolvem para o VPS contratado; não se alteraram os outros subdomínios nem os registos de email. O serviço público responde em modo manutenção, sem acesso ao motor social. A demonstração Pages é independente da VPS.

## Evidência nesta data

| Componente | Evidência | Estado |
|---|---|---|
| VPS | Hostinger KVM 1, França/Paris, Ubuntu 24.04 LTS, 1 vCPU / 4 GB / 50 GB | validado |
| DNS | Resolução de raiz e www confirmada pela VPS; HTTPS redireciona www ao domínio canónico | validado |
| TLS | Let's Encrypt emitido para os dois nomes; renovação agendada; HTTP redirecionado; HTTPS validado sem ignorar certificado | validado; renovação real por comprovar |
| Firewall/SSH | UFW deny incoming, SSH limitado, HTTP/HTTPS; Fail2Ban ativo, autenticação por palavra-passe SSH desativada, segunda consola de recuperação confirmada | validado no servidor |
| PostgreSQL | 16 local, escuta loopback, papel não-superutilizador dedicado, segredos privados | validado |
| Aplicação | versão integrada #100, Node 24 LTS com soma SHA256, compilação backend/verificação HTTP local 200, dependências auditadas sem alertas conhecidos; serviço não privilegiado | staging privado, não produção pública |
| Backup | pg_dump cifrado diário (inclui tabela de media PostgreSQL), catálogo verificado, restauro isolado inicial bem-sucedido de 1 linha e 0 ficheiros, sem dados reais | parcial; ensaio com media e recuperação integral/independente em falta |
| Monitorização | verificações locais de serviço/DB/HTTPS/certificado/backup/disco e estado OK, timer periódico | local validado, alertas externos não configurados |
| Email/identidade/idade/contratos | não se consideram concluídos com o simples alojamento | bloqueado externamente / revisão humana |

## Configuração mínima reproduzível

Ubuntu LTS atualizado; utilizadores de compilação e execução distintos e não privilegiados; Node LTS obtido do fornecedor oficial com checksum verificado; PostgreSQL local com role própria e password aleatória; armazenamento de media na DB (não expor a porta); segredos num ficheiro de ambiente exclusivamente privado, nunca no repositório. Nginx com TLS válido/redirect canónico e gate público de manutenção. Para servidor atrás de Nginx: `LARGO_BIND_HOST=127.0.0.1`, `PORT=8787`, `PUBLIC_URL=https://lusorae.pt`, `TRUST_PROXY=1`, `TRUST_PROXY_IPS=127.0.0.1,::1`; não aceitar cabeçalhos de proxy externos. Limite de upload e WebSockets devem ser validados com o reverse proxy antes de abrir o gate. Não ativar cookies, email, ferramentas externas ou novos fornecedores sem revisão. Nenhuma compra ou upgrade autorizado.

Entrega: verificar SHA exato da main e CI completa aprovada, compilar como utilizador não privilegiado, verificar artefacto e dependências, backup antes de promover, lock de deployment, trocar release de forma atómica, health check, rollback de código só quando compatível com dados; nunca restaurar automaticamente a DB ativa. Antes da abertura, realizar teste de carga proporcional e de autenticação/conversa/média entre duas contas de teste; testar recuperação com dados sintéticos e revogação/eliminação pós-restauro. Sem custos adicionais, sem alegar segurança absoluta.

Referências técnicas consultadas: [Hostinger — VPS](https://www.hostinger.com/tutorials/how-to-set-up-vps/), [Ubuntu — firewall](https://ubuntu.com/server/docs/firewalls/), [Ubuntu — atualizações](https://ubuntu.com/server/docs/how-to/software/automatic-updates/), [PostgreSQL 16 — ligações](https://www.postgresql.org/docs/16/runtime-config-connection.html), [Let's Encrypt — HTTP-01](https://letsencrypt.org/docs/challenge-types/), [NIST — contingência](https://csrc.nist.gov/pubs/sp/800/34/r1/upd1/final).
