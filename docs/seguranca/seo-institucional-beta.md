# SEO institucional canónico — beta privada (29/12/2026)

## O que existe e o que foi preparado

A superfície pública deliberada é **https://lusorae.pt/** e os quatro documentos autónomos em `/informacao-publica/`: `termos.html`, `privacidade.html`, `seguranca-infantil.html`, `apagar-conta.html`. Não é a SPA. A navegação real é reservada e `/entrar` continua atrás do gate. A observação no navegador (raiz e clique em Termos) confirmou títulos, canonical e `noindex,nofollow`; a raiz tinha o CTA «Entrar no Lusorae», viewport responsivo, cinco ligações e ilustrações SVG decorativas excluídas da árvore de acessibilidade. As duas páginas não tinham descrição nem metadados sociais. O título da raiz, identidade, CTA e texto da beta não foram alterados.

Esta revisão prepara `description` específica em português de Portugal e os campos de texto Open Graph e Twitter Summary (título, descrição, URL canónico, idioma, tipo e marca onde aplicável) na raiz manual e nos quatro documentos. **Não inclui imagem social**, cuja disponibilidade pública não foi confirmada; a pré-visualização final continua dependente da publicação e das plataformas externas. Mantém `noindex,nofollow`, CSP, ausência de scripts/formulários/recursos ativos, ligações e conteúdo legal versionado. Os testes verificam títulos/descriptions únicos, canonical e URL social concordantes, origem demo quando se gera a demo, e invariantes do helper de sincronização. A promoção normal deve instalar e confirmar a mesma revisão nos dois ambientes; o resultado de CI não é prova de publicação live.

## Ativos e rotas que carecem de promoção coordenada

| Pedido | Candidato específico / condição | Estado |
|---|---|---|
| Favicon | `public/favicon-96.png` (quadrado, marca existente), disponibilizar futuramente em uma rota canónica exata `/favicon-96.png`, MIME `image/png`, sem sessão/cookies; só depois referenciar no `<head>` e validar. | Existe no artefacto SPA, não confirmado publicamente. O helper `validateLanding` aceita apenas um `<link>` (canonical); não foi alterado. O favicon não foi incluído. |
| WhatsApp / partilhas | `public/lusorae-1200x630.png` (1200×630, PNG ~52 KiB no checkout) é candidato leve existente. Confirmar identidade visual atual e rota exata `/lusorae-1200x630.png` HTTP 200 `image/png` sem credenciais, com `og:image`, dimensões, MIME e alt descritivo real. `public/lusorae-partilha.jpg` (1200×630, ~420 KiB) e `public/lusorae-resumo.png` (1200×600, ~56 KiB) são variantes existentes na SPA, não anexadas. | Metadados de texto preparados; não há garantia de pré-visualização com imagem nem publicação dos ativos. Nenhum carregamento a plataformas/terceiros. |
| Imagens/alt | Raiz institucional usa SVG inline; todos os SVG são decorativos/aria-hidden, o nome da marca e a ação têm texto. Nenhum `<img>` ou pedido externo é necessário. | Mantém identidade e desempenho; teste real de reflow móvel em hardware por concluir. |
| robots.txt | O `dist/robots.txt` da SPA não é uma política pública da origem institucional. Preparar rota exata `/robots.txt` com MIME text/plain na revisão operacional; não usá-la como barreira de segurança. Permitir leitura das páginas que devam ser vistas com `noindex` é diferente de autorizar indexação; manter gate para rede privada. Não anunciar sitemap inexistente. | Não alterado nem publicado. |
| sitemap.xml | As cinco páginas públicas atuais estão `noindex`; não as enviar agora como páginas que se pretendem indexar. Quando houver decisão legítima de tornar páginas **institucionais** indexáveis, a lista candidata é o canonical `https://lusorae.pt/` e, individualmente, até os quatro documentos canónicos acima, se efetivamente elegíveis. Os dois candidatos legais abaixo só podem juntar-se depois de promoção e decisão de indexabilidade. O XML deve conter exclusivamente URLs 200, canónicas, efetivamente públicas e que se pretendem indexar; sem `/entrar`, `/api`, dados, perfis, publicações, rotas SPA autenticadas ou domínio demo. Não reutilizar `dist/sitemap.xml` da SPA. | Não existe um conjunto indexável comprovado nesta fase e nenhum sitemap foi submetido; criar rota exata `/sitemap.xml` só após validação. |
| 404 | `docs/seguranca/assets/lusorae-public-404.html` é candidato autónomo sem recursos/JS. Configurar apenas como resposta 404 real em espaço público explicitamente aprovado, com noindex e ligações para destinos públicos que existem; não redirecionar todos os desconhecidos para a raiz (soft 404). Não substituir o 401 do gate nem o 404 de recursos privados/demo. `dist/404.html` da SPA tem outra finalidade. | Candidato local e testável; a configuração do servidor é necessária. |

## Candidatos isolados: informação sobre cookies e aviso legal

`/cookies` e `/aviso-legal` pertencem atualmente à SPA e foram observados com 401. O documento legal versionado (`src/legal/textos.ts`, arquivo indicado em `core/termsVersion.ts`) já contém os textos correspondentes. A exportação **separada**, que não integra os quatro documentos nem a compilação, gera os candidatos `cookies.html` e `aviso-legal.html` com a versão e hash exatos:

```sh
OUT=$(mktemp -d)
node --input-type=module -e 'import {buildAdditionalPublicLegalCandidates} from "./scripts/public-legal.mjs"; console.log(JSON.stringify(await buildAdditionalPublicLegalCandidates(process.argv[1]), null, 2))' "$OUT"
```

O gerador não inventa morada, número fiscal, identidade ou dados de contacto. Os textos versionados permanecem os da fonte, incluindo dados ainda pendentes; referências a operações privadas tornam-se texto em vez de ligações para um 401, sem alteração das palavras. A navegação dos candidatos remete apenas para os quatro documentos públicos existentes (e os links externos legítimos dos próprios textos). A geração não ativa cookies, estatística, publicidade, formulários ou JavaScript. Esta exportação não declara uma via pública operacional nem substitui revisão jurídica.

Para publicar depois, é necessária promoção conjunta e auditada destes dois ficheiros em `/informacao-publica/cookies.html` e `/informacao-publica/aviso-legal.html` com o mesmo controlo de GET/HEAD, cache, CSP e noindex dos quatro documentos atuais, proibição de POST/variações e validação atómica de links nas quatro páginas/landing. A lista `PUBLIC_LEGAL_FILES`, as sondas que dependem dela e o helper de landing **não foram alargados**. Não alterar ligações vigentes até que seus destinos públicos tenham sido verificados e seja possível reverter em conjunto. Não abrir os caminhos funcionalmente privados `/cookies` e `/aviso-legal` por exceção genérica. A existência de informação de cookies não implica ativar GA ou um banner de consentimento não necessário; qualquer rastreio futuro exige uma decisão de conformidade separada.

## Validação operacional antes de qualquer publicação

- Rever o SHA de cada candidato e a revisão que será promovida. Confirmar arquivo legal vigente e estado das declarações, sem publicar detalhes de configuração.
- Fazer validação da configuração Nginx autorizada e verificar os métodos de cada exceção estática exata, MIME e ausência de dependências externas; preservar a CSP, HSTS, no-store e `X-Robots-Tag` presentes na política atual.
- Verificar raiz e documentos no navegador limpo e por GET/HEAD, incluindo metadados, favicon/imagem (se autorizados e realmente públicos), comportamento mobile e 404 com status real no segmento estritamente público.
- Repetir `npm run ops:beta:check`, incluindo `/entrar`, rota de autenticação, média sintética, SW e redirecionamentos legados. Os caminhos privados atuais continuam 401 e as cinco páginas públicas atuais continuam 200. Nunca testar com dados reais.
- Confirmar o novo SHA no domínio; se falhar, reverter a promoção pelo processo existente, não desativar guardas. Não submeter sitemap à Google ou remover noindex durante a beta.

## Referências

- Google Search Central: [meta descriptions](https://developers.google.com/search/docs/appearance/snippet), [noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing), [sitemap público](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap), [favicon](https://developers.google.com/search/docs/appearance/favicon-in-search), [HTTP e soft 404](https://developers.google.com/crawling/docs/troubleshooting/http-status-codes).
- [Open Graph Protocol](https://ogp.me/): URL canónico, idioma, título, descrição e imagem com texto alternativo quando disponível.

## Semântica GEO, sem alterar a indexabilidade

A raiz utiliza microdata Schema.org `WebSite` e os documentos autónomos `WebPage`, sem scripts nem pedidos de rede: nome, descrição e URL canónica coerentes com a página e língua `pt-PT`. O título principal e a descrição da raiz são os textos visíveis. Nos documentos, a descrição editorial existente identifica o conteúdo legal efetivamente apresentado. O `<time datetime>` representa apenas a data da versão dos textos legais arquivados, não uma data de publicação ou atualização do HTML. A referência completa à versão continua visível; não se presume autoria pessoal, morada, avaliação, FAQ, certificação ou entidade jurídica.

Mantêm-se `noindex,nofollow`, CSP, conjunto de rotas e barreiras da beta. Esta semântica melhora a interpretação do HTML, mas não permite nem garante aparecer nos resultados de pesquisa ou respostas de IA. Não cria permissões de treino, integração com crawlers, sitemap ou envio a serviços terceiros. Referências primárias: [Google Search: diretrizes de dados estruturados](https://developers.google.com/search/docs/appearance/structured-data/sd-policies), [guia de pesquisa generativa](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide), [Schema.org WebSite](https://schema.org/WebSite), [Schema.org WebPage](https://schema.org/WebPage), [HTML Standard: time](https://html.spec.whatwg.org/multipage/text-level-semantics.html#the-time-element).
