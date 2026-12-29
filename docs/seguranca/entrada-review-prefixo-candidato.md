# Incremento local de prefixo reservado — não instalar

Base #372 `33ef8bff20b159195c2a1ef9a3a05e00645cd87c`. O proprietário decidiu manter a revisão no mesmo domínio lusorae.pt. Este patch é preparação **estritamente opt-in**, não uma solução de gateway, não uma autorização de abertura e não uma release candidata à Play. A configuração normal e a revisão existente continuam com defaults anteriores. Nenhum dado real, Nginx/VPS/DNS/Play ou serviço externo foi alterado.

## Incremento

- Build de revisão explicitamente identificado por `LUSORAE_REVIEW_PREFIX_BUILD=1`, VITE_API=1 e BASE_PATH reservado validado; modo normal/desenvolvimento/demo não é convertido em review. RPC, auth, XHR media, URL media, WebSocket, OAuth e navegador basal usam o prefixo exclusivamente nesse build. O fornecedor OAuth continua desativado na fixture.
- Cookie da aplicação no modo prefixado opt-in de review apenas: nome novo `__Secure-` host-only e Path limitado; modo normal mantém os cookies atuais. O próprio backend review exige config de produção sintética, SQLite/sem serviço de entrega, bind loopback, origem canónica, proxy e limites. A revisão atual e reviewMain nunca ativam prefixMode automaticamente. Não existe seleção de workspace por cookie do cliente nesta alteração.
- Storage cooperativo: wrappers preservam chaves normais e isolam namespace review; 21 consumidores diretos mudados, nomes IndexedDB e BroadcastChannel separados, preloader de script prefixa chaves. A limpeza de cache/desinstalação global e estimativa de espaço não são apresentadas na revisão provisória; push/SW/instalação também não estão disponíveis nesse build. O SW normal não intercepta prefixo reservado e a filtragem de clientes segue o scope. Nenhum dado normal é migrado ou removido. Compartilhar origem não cria uma fronteira de segurança do navegador. Notificações nativas também são suprimidas na revisão nas permissões já concedidas à origem; o caso normal permanece igual.
- Denúncias: normal recusa links explicitamente de review, incluindo prefixo codificado; review aceita apenas host canónico HTTPS sem credenciais, prefixo e rota alvo exata. Comportamento normal de outros links preservado.

- Páginas no-JS e refresh: links operacionais internos e canonical prefixados na compilação review; noindex/nofollow em todas as páginas, sem OG/Twitter/manifest, sitemap vazio, robots Disallow /. Documentos e marcação normais preservados.

## Verificações locais

- SW 25/25 Node; teste API/WS/media mocks, cookies em duas instâncias reais SQLite de fixture e reviewWorkspace anterior: 14 pass/1 skip. Cookie review não é cookie normal, token renomeado/cross-use também falha e logout review não termina normal.
- 35/35 testes de storage, rascunhos, preferências e regressões normais; fake IndexedDB e wrapper 2/2; denúncias + cookie fixture 12/12; configuração restrita revalidada 2/2. Estes conjuntos sobrepõem-se: não somar como total de CI.
- Build normal antes da regressão final de denúncias: JS inicial 157,8/158 kB, CSS 19,8/20, comuns 68,4/72, Home chunk 12,3/30, scanner artifact zero sinais. Build review anterior à regressão final: 22 URLs HTML e CSS sem destinos absolutos à raiz, manifest link omitido, scanner artifact zero sinais. TypeScript passou. Não afirmar CI completa ou orçamento transferência/velocidade do patch final; será obrigatória revalidação na main final, incluindo builds normal/demo/servidor e performance.
- Gateway de contrato e inventário foram preparados separadamente. Este patch não cria um gateway, não autentica a prova, não altera includes Nginx, não instala prefixo nem controla revogação de WebSockets ativos. Os testes backend contactam somente loopback; a construção review não foi aberta em dispositivo/browser real neste ensaio.

- Após as duas correções, teste Notification mock granted + cookie/isolamento/logout cruzado + armazenamento 5/5, TypeScript verde. Build review servidor concluído e scanner 406 inspeções, 7.395.854 bytes, zero sinais. Teste HTTP real fixture e JSDOM sem execução JS confirmou páginas HTML e refresh, canonical, noindex, ausência de OG/Twitter/manifest, links locais, robots, sitemap. O ensaio não é um navegador Android/Chromium.

## NO-GO operacional

Continuam pendentes: entrada reservada que valida Basic real e estabelece prova opaca curta/revogável server-side, verificação por pedido e controlo de ligação WS ativa, upstreams segregados sem fallback, restrição do helper e nova fase de sondas/sync, validação completa do build e de todas as navegações/partilhas em browser limpo e worker já instalado, revisão das funcionalidades não disponíveis na fixture provisória, confirmação Android/Play por link reservado (manifest atual aceita host canónico), travão de inscrições confirmado sem expiração, backup/health e rollback. Não usar namespace do browser como autorização ou afirmar equivalência funcional Google até esses testes. A abertura normal não deve ser executada antes da preservação do percurso de revisão. 0 €.

## Limites adicionais da mesma origem

WebAuthn RP ID, permissões de geolocalização/câmara/microfone e armazenamento de origem são partilhados pelo navegador: só perfis dedicados e dados sintéticos; passkeys apenas dispositivo virtual/mock, egress bloqueado para ensaios, localização fictícia, sem partilha externa real. Não prometer isolamento absoluto. STUN/RTC e permissões não foram validados neste ensaio, nem SW de origem realmente instalado num browser ou percurso TWA. Nada de credenciais reais.
