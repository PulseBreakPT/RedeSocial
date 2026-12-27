# 02 — Autenticação, sessão e autorização

## Regras vigentes no servidor

| Controlo | Comportamento |
|---|---|
| Registo | Nome e idade validados, contacto confirmado para recuperação/entrada por código, palavra-passe nova real com mínimo 15 caracteres. Não há primeira conta administradora por defeito em produção. |
| Palavra-passe | Hash scrypt v2 (N=2^15, r=8, p=3) com salt aleatório por conta; nunca devolvido pelo API. Migração do formato antigo na autenticação válida. Impedir reutilização da palavra-passe atual na alteração/recuperação; não manter histórico de hashes desnecessário. |
| Login | Limites por IP normalizado (/64 IPv6), identificador e conta; 8 falhas consecutivas provocam bloqueio de 15 minutos. Processos concorrentes contam individualmente; conta bloqueada ou inexistente faz verificação de hash de disfarce. O HTTP usa piso de resposta para entrada (600 ms) e pedidos de código (250 ms) após persistência, sem prometer igualdade exata sob carga ou falha. Não pressupor rate limiting distribuído. |
| Código e recuperação | 6 dígitos, 10 minutos, 5 tentativas, consumo único atómico e limites por conta/contacto/IP; HMAC com chave dedicada fora da base de dados; sem configuração, usa chave efémera e reiniciar invalida códigos pendentes sem invalidar as sessões ou palavras-passe; só contacto verificado; reset revoga sessões e códigos anteriores; alertas destinados ao email confirmado após alteração/recuperação da palavra-passe e ao email antigo verificado antes/depois de alteração, sem incluir novas credenciais. A entrega depende de SMTP operacional. Não é link reutilizável de recuperação. |
| Sessão | Token aleatório opaco em cookie HttpOnly; hash do token guardado no servidor. Inatividade de 30 dias ou prazo total de 90 dias; revogação e verificação de cada pedido, inclusive WebSocket. Não usa JWT de sessão. |
| MFA | TOTP, códigos de recuperação únicos e WebAuthn; staff requer prova reforçada (12h), novas ações sensíveis podem exigir reentrada (15min); a remoção do último fator revalida o papel depois de provas assíncronas. |
| Papéis | Pessoa, moderador, administrador e funções especializadas de staff. O servidor aplica capacidades e estado atual em cada operação; sem autoelevação e sem acesso global às conversas privadas. |
| Administração | O frontend pode transportar a moldura pública da SPA, mas nenhum dado/ação administrativa se torna acessível por conhecer o endereço. Operações privilegiadas falham sem sessão, papel e MFA. Registo e atualização de perfil projetam exclusivamente campos permitidos; `role`, `staffRoles`, prova MFA ou identidade indicadas no corpo/cabeçalhos pelo cliente nunca são aceites como autorização. O primeiro administrador requer contacto configurado, verificado, idade adulta; produção recusa promoção automática da primeira conta. Os testes simulam tentativas com contas inventadas, sem consultar pessoas reais. |
| Objetos | Verificar autoria, audiência, amizade, bloqueios, associação a comunidade/conversa e validade temporal. Nunca autorizar só por ID. |

## Matriz de autorização

| Ação | Anónimo | Pessoa sem relação | Pessoa autorizada | Staff |
|---|---|---|---|---|
| Ler páginas públicas | Sim | Sim | Sim | Sim |
| Ler anexo privado | Não | Não | Conforme audiência/estado | Só se possuir autorização normal |
| Criar/editar conteúdo pessoal | Não | Apenas o seu | Apenas o seu ou colaboração autorizada | Não equivale a ser autor |
| Receber mensagem privada | Não | Não | Membro permitido | Não por ser staff |
| Consulta administrativa | Não | Não | Não, por ser pessoa | Capacidade específica + MFA |
| Promover/remover cargos | Não | Não | Não | Administrador autorizado, sem alterar próprio papel |

Evitar regressões: `core/authSecurity.test.ts`, `server/server.test.ts`, `server/web-security.test.ts`, `server/media-security.test.ts`, `core/staffAdmin.test.ts`. Testar com pelo menos duas contas fictícias e com sessão revogada. SMTP/SMS, WebAuthn e recuperação real de conta continuam por validar antes de lançamento.

Referências técnicas: [OWASP — Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) e [OWASP — Multifactor Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html). O scrypt configurado é uma alternativa recomendada quando Argon2id não está disponível. O HMAC protege contra enumeração offline dos códigos de seis dígitos num vazamento limitado à base; não remove a necessidade de limites online. Os segredos TOTP de longa duração ainda exigem proteção em repouso com gestão de chave independente; não se presume equivalência com o novo tratamento de OTP temporário.

### Chave de códigos temporários no servidor

Configurar `LARGO_OTP_KEY` no ficheiro de ambiente privado do processo; gerar 32 bytes com um gerador criptograficamente seguro e guardar diretamente nesse ficheiro sem imprimir o resultado. O valor tem de ser exatamente 64 caracteres hexadecimais; configurações explícitas inválidas recusam o arranque. Não reutilizar chaves de backups, TURN, OAuth nem tokens de serviços. A chave não pertence à base, código ou repositório, e necessita de proteção de permissões e estratégia de recuperação independente. Após configurar, testar um código sintético antes e após reinício controlado (dentro dos 10 minutos). Rotação invalida apenas os códigos temporários pendentes; é esperado solicitar outro código. Sem configuração, o fallback efémero é um bloqueio de prontidão operacional para evitar falhas de códigos durante deployments frequentes.

### Defesa contra credenciais expostas

A lista local mínima de senhas comuns e comprimento de 15 caracteres está sempre ativa no servidor. Existe índice opcional de hashes expostos em lotes no servidor (`LARGO_EXPOSURE_DIR`); consultas apenas locais, sem envio de palavra-passe, hash ou prefixo para terceiros. Verifica representação original e normalizada NFKC, coerente com o verificador de palavras-passe. Um lote em falta ou inválido recusa a verificação quando o índice está expressamente ativado; uma configuração ausente não significa que houve comparação com um corpus completo. Não ativar fonte sem verificar proveniência, integridade, completude e licença; não assumir instalação ou atualização da lista de fugas. Não reutilizar a palavra-passe atual na mudança ou recuperação. Não comparar com palavras-passe de outros utilizadores nem conservar histórico desnecessário. A alteração legítima revoga as restantes sessões, subscrições push associadas e códigos pendentes; preserva só a sessão que voltou a provar a identidade.

### Acessos da equipa

A lista e ficha administrativa mostram a função, proteção multifator, número de sessões válidas e última atividade aproximada das sessões em curso (resolução máxima de uma hora), quando disponíveis para administrador. Não expõem tokens, IDs de sessão, IP, email ou dispositivos de terceiros. O carimbo geral de presença continua separado de atividade de sessão. Revogar sessões de outra conta e remover cargo continuam operações administrativas verificadas e auditadas; nenhuma estimativa de atividade substitui a revogação.

Fontes complementares: [OWASP Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html), [OWASP Forgot Password](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html) e [OWASP Email Validation and Verification](https://cheatsheetseries.owasp.org/cheatsheets/Email_Validation_and_Verification_Cheat_Sheet.html).

### Endereços usados em comunicações de segurança

Recuperação utiliza um código temporário de seis dígitos escrito manualmente, não uma ligação com token. Nenhum URL de autenticação ou gestão de sessões é construído com `Host`, `X-Forwarded-Host` ou `Forwarded` enviados pelo visitante. Os avisos de entrada e alteração de credenciais usam a origem canónica HTTPS da configuração validada (`PUBLIC_URL`) e a rota fixa `/definicoes/seguranca`, sem códigos, tokens ou parâmetros de sessão. O URL de retorno OAuth e as ligações geradas no servidor também utilizam a mesma origem após normalização. Um teste HTTP em servidor de produção isolado injeta cabeçalhos host adversos e verifica os emails sintéticos e callback OAuth, sem utilizar SMTP real nem contactar fornecedores externos. A configuração efetiva do proxy de produção e entrega de email requer validação operacional independente. Fonte técnica: [OWASP Forgot Password](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html) e [OWASP Input Validation](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html).
