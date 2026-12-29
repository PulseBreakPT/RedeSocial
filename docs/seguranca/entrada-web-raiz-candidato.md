# Candidato local — seleção da raiz por sessão real

**Não instalado; não constitui autorização de abertura.** Base inicial `346b786087a218c5d7a7bc32fa24c1dffee9d0e3`, revalidada na main #372 `33ef8bff20b159195c2a1ef9a3a05e00645cd87c`. O proprietário decidiu manter a revisão no mesmo domínio; o prefixo reservado ainda exige implementação/validação separadas. Complementa o pacote reversível #365; não altera a revisão Google, Nginx, DNS, a Google Play, scripts instalados ou dados reais. Pressupõe a decisão independente sobre a origem dos revisores e o travão de inscrições confirmado antes de qualquer abertura.

## Comportamento

- O modo é desligado por defeito, ativável apenas pela configuração deliberada `LUSORAE_PUBLIC_ROOT_LANDING`. Em produção exige origem canónica, listener loopback explícito, proxy confiável, limites e o caminho do ficheiro institucional já publicado; verifica ficheiro regular, root-owned, sem symlink, sem escrita por grupo/outros, limite 100 kB e contrato de publicação existente.
- GET/HEAD da raiz normal usa o token da conta ativa e o mesmo formato, digest e validade de sessão do backend. Confirma conta existente e não desativada, sem renovar a sessão ou alterar dados. Não consulta `auth/state`, não existe endpoint novo, nem seleção por header/cookie presente, identidade fornecida pelo cliente ou dados de revisão.
- Sessão válida recebe só o shell estático da release; sessão ausente, expirada ou inválida recebe a landing institucional byte a byte. Ambas as representações são no-store, Vary Cookie, sem ETag/304, sem Set-Cookie e sem WWW-Authenticate. Falha de lookup ou landing indisponível devolve 503 recuperável, sem fallback ao outro conteúdo. O shell mantém CSP normal; a landing mantém CSP mais restritiva, noindex/nofollow, no-referrer, permissões negadas, HSTS e restantes cabeçalhos do servidor.
- O helper de publicação e guardas antigos ficam byte a byte iguais. O backend usa uma cópia pura do seu contrato com regressão de equivalência literal; o ficheiro institucional continua a poder ser substituído atomicamente pelo helper aprovado na futura fase operacional. Não há nova dependência no helper instalado.
- A instância review, que não recebe este opt-in, mantém o fluxo anterior. A proposta não cria uma origem review nem certifica a separação de revisão no Nginx.

## Pré-condições e rollback operacional (pendentes)

1. Verificar SHA/CI exatos, lançamento anterior recuperável, saúde, quatro serviços, backup e hash atual da landing. Manter a origem review atual até nova seleção/segregação real demonstrada.
2. Confirmar através do procedimento administrativo legítimo que o travão de inscrições está ativo, sem expiração, e que o estado anónimo informa `registrationClosed=true`; verificar que conta existente entra. Não assumir que esta configuração de raiz impõe o travão nem alterar a API de registo.
3. Preparar e testar explicitamente os contratos de nova fase da sincronização institucional, sondas beta e boundary review. Não desativar guardas existentes, nem declarar sucesso perante 401 indevido, hash errada ou uma falha de upstream.
4. Promover somente após todos os testes de fase nova e os fluxos de revisão/Android necessários. Na configuração futura, a origem pública encaminha a raiz ao backend normal, sem misturar cabeçalhos duplicados; devem existir políticas únicas de HSTS/CSP/privacidade e nenhuma autenticação Basic no percurso público. Manter fase anterior até validação real.
5. Se o hash, estado anónimo, entrada, sessão/OAuth/logout, isolamento review, inscrição, media/API/WS ou saúde falhar, repor a configuração anterior e o estado de publicação anterior pelo mecanismo operacional aprovado. Não substituir nem recriar contas ou dados reais. O opt-in desligado deixa o comportamento de raiz anterior intacto.

## Evidência e limites

Teste novo `server/public-root-selection.test.ts`: conta sintética local, mesmo servidor/app HTTP, TLS lógico através de proxy loopback, SQLite e dados descartáveis, revisão em instância sem opt-in, origem reservada .invalid e mock de exchange OAuth (não contacta fornecedor). Compara os bytes do HTML institucional versionado (SHA-256 `209d7c11983d50ace766b696cc7a4a05c12aef31e4fd6654a2f10ee4a262e348`), login/logout, cookie stale/malformado/desconhecido, sessão expirada/desativação, GET sem renovação, OAuth 303 à raiz, HEAD, erro de lookup/ficheiro e retorno a hash correto após substituição atómica. A fixture usa configuração de desenvolvimento isolada para ler um ficheiro do utilizador de teste; a política de caminho/origem do modo produção é testada separadamente sem abrir o ficheiro de produção. Nenhuma prova de Android físico, Nginx real, VPS ou contacto com terceiros nesta ronda.

Fontes: [Nginx auth_basic](https://nginx.org/en/docs/http/ngx_http_auth_basic_module.html), [Nginx auth_request](https://nginx.org/en/docs/http/ngx_http_auth_request_module.html), [MDN Cache-Control](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control), [MDN same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy).

**Custos adicionais: 0 €.**
