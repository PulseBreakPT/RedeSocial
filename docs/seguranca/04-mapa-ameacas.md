# 04 — Mapa de ameaças e testes

Os riscos abaixo são cenários defensivos, não declaração de exploração em produção. Classificação qualitativa; nenhum ataque ao site público.

| ID | Ameaça | Prioridade | Defesa e evidência | Risco residual |
|---|---|---|---|---|
| T01 | Roubo de conta/força bruta/rotação IPv6 | Crítica | `core/authSecurity.test.ts`, `server/web-security.test.ts`, `server/securityWatch.test.ts` | Limites distribuídos e entrega real não validados. |
| T02 | Reutilização/concorrência de códigos e sessão | Crítica | Testes de reset e TOTP, expiração, revogação e cookies | Recuperação de operador e MFA real pendentes. |
| T03 | IDOR/BOLA em anexo, mensagem, conta, grupo, evento | Crítica | Controle de objeto/audiência; testes de media e operações sociais; varrimento de todas as operações em `core/estranho.test.ts` | Acrescentar testes por nova operação. |
| T04 | Elevação indevida de privilégios | Crítica | Capacidades de staff, teste MFA e RPC proibidos | Revisão regular de funções. |
| T05 | SQLi, XSS, CSRF, input inválido | Alta | Esquemas, SQL parametrizado, CSP, origem e testes de payloads fictícios | Revisão por alteração; CSP não substitui codificação. |
| T06 | SSRF e leitura de ficheiros | Crítica | DNS/IP público, redirects limitados, allowlist de artefactos e symlinks rejeitados | Proxy e rede de produção por verificar. |
| T07 | Upload abusivo, quotas e partilha | Alta | Limites, sniff, reservas concorrentes e ACL | Carga real, malware scanning e transcodificação futura. |
| T08 | Exposição de segredos, logs, .env e mapas de código | Crítica | Scans Git e artefactos, respostas genéricas | Credenciais externas/histórico inacessível não cobertos. |
| T09 | CORS permissivo, spoof de proxy e downgrade TLS | Crítica | Configuração fail-closed, origem exata e testes HTTP | Fronteira TLS real ainda não validada. |
| T10 | Duplicação, perda ou ressurgimento de dados no restauro | Alta | Teste lógico cifrado e retenção | Backup media, restauro integral e isolamento reais pendentes. |
| T11 | Ataque à infraestrutura, dependências ou disponibilidade | Alta | Auditoria npm e CI, rate limits, guia SSH/firewall | Patching, portas, alertas, carga e resposta a incidentes no servidor por configurar. |
| T12 | Abuso social, exposição de menores, fuga de localização | Crítica | Privacidade, bloqueios, proteção de menores, denúncias e moderação | Revisão de impacto e teste de utilização real. |
| T13 | Integração externa sem validação de callback | Alta | OAuth state/nonce/PKCE; sem webhooks financeiros | Se novo webhook surgir, validar assinatura/replay antes de aceitar. |
| T14 | Pagamentos adulterados | N/A | Fora do âmbito deliberadamente não comercial | Não implementar. |

## Testes obrigatórios por nova funcionalidade

1. Conta A cria recurso, conta B não autorizada tenta ler e editar, conta C autorizada comprova a experiência normal; repetir após revogação, bloqueio, mudança de audiência e suspensão.
2. Enviar pedidos negativos, demasiados, campos extra, IDs inexistentes, content-type errado e pedidos sem origem. Confirmar que não há mutação parcial.
3. Repetir operações concorrentes, expiração e revogação, rejeitar duplicações; verificar logs sem dados sensíveis.
4. Testar com sessão inexistente/expirada e permissões mínimas, incluir chamada direta à API e verificar proteção de ficheiros.
5. Registar o teste, resultado, revisão e risco residual no PR; impedir promoção se teste obrigatório falhar.

Usar [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/) como referencial, sem declarar cumprimento integral antes de avaliação independente.

### Operações de mensagens em massa e fixação

As operações pessoais de ocultação, reposição e estrelas verificam toda a seleção atual antes de escrever (incluindo pertença, expiração, limpeza de histórico e bloqueios). Uma mensagem escondida pela própria conta só volta à vista se ainda for autorizada; a remoção de uma estrela antiga continua permitida enquanto a conta tem acesso à conversa. IDs inexistentes ou não autorizados recusam a seleção inteira sem efeitos parciais. O pedido combinado de fixar e marcar com estrela valida primeiro a permissão de fixação; uma estrela pessoal só invalida o estado da própria conta. Não modifica mensagens de terceiros nem promete recuperar cópias eliminadas. Base técnica: [OWASP API1:2023, autorização ao nível do objeto](https://api-security.owasp.org/editions/2023/en/0xa1-broken-object-level-authorization/).
