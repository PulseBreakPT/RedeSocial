# 02 — Autenticação, sessão e autorização

## Regras vigentes no servidor

| Controlo | Comportamento |
|---|---|
| Registo | Nome e idade validados, contacto confirmado para recuperação/entrada por código, palavra-passe nova real com mínimo 15 caracteres. Não há primeira conta administradora por defeito em produção. |
| Palavra-passe | Hash scrypt v2 (N=2^15, r=8, p=3) com salt aleatório por conta; nunca devolvido pelo API. Migração do formato antigo na autenticação válida. |
| Login | Limites por IP normalizado (/64 IPv6), identificador e conta; 8 falhas consecutivas provocam bloqueio de 15 minutos. Processos concorrentes contam individualmente; não pressupor rate limiting distribuído. |
| Código e recuperação | 6 dígitos, 10 minutos, 5 tentativas, consumo único atómico e limites por conta/contacto/IP; HMAC com chave dedicada fora da base de dados; sem configuração, usa chave efémera e reiniciar invalida códigos pendentes sem invalidar as sessões ou palavras-passe; só contacto verificado; reset revoga sessões e códigos anteriores. Não é link reutilizável de recuperação. |
| Sessão | Token aleatório opaco em cookie HttpOnly; hash do token guardado no servidor. Inatividade de 30 dias ou prazo total de 90 dias; revogação e verificação de cada pedido, inclusive WebSocket. Não usa JWT de sessão. |
| MFA | TOTP, códigos de recuperação únicos e WebAuthn; staff requer prova reforçada (12h), novas ações sensíveis podem exigir reentrada (15min); a remoção do último fator revalida o papel depois de provas assíncronas. |
| Papéis | Pessoa, moderador, administrador e funções especializadas de staff. O servidor aplica capacidades e estado atual em cada operação; sem autoelevação e sem acesso global às conversas privadas. |
| Administração | O frontend pode transportar a moldura pública da SPA, mas nenhum dado/ação administrativa se torna acessível por conhecer o endereço. Operações privilegiadas falham sem sessão, papel e MFA. |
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
