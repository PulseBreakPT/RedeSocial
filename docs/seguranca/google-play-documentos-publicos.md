# Google Play — informação legal autónoma da aplicação

Estado: **artefactos preparados e testados localmente; publicação e submissão bloqueadas**. Não instala serviços, não altera Nginx, DNS, VPS, repositório remoto ou acesso à beta.

## Fonte de verdade

A política de privacidade é gerada integralmente a partir de `/privacidade` no arquivo legal identificado por `core/termsVersion.ts`. As normas de segurança infantil reproduzem a secção `/regras#seguranca-infantil` e o ponto de contacto correspondente de `/contactos#seguranca-infantil`. A orientação de apagamento remete para a secção legal de direitos e reproduz o estado de contacto da mesma política. Não existe uma segunda cópia manual das políticas. A geração recusa alteração do arquivo, identificador inválido ou divergência entre a versão arquivada e os textos legais usados atualmente pela aplicação.

O nome de aplicação apresentado é Lusorae Rede Social Portuguesa, conforme o nome escolhido para a ficha da Google Play. A identidade e os contactos em falta continuam por preencher de forma explícita. Não há dados de contas ou utilizadores, contactos inventados nem segredos nos artefactos; apenas os textos públicos versionados e ligações oficiais já constantes desses textos. A identificação legal verdadeiramente aprovada para publicação deverá eventualmente constar da política, sem incluir informação de produção indevida.

## Build separado, sem publicação automática

Executar no checkout autorizado, depois de atualizar e rever a versão legal:

```sh
OUT=$(mktemp -d)
node --test scripts/public-legal.test.mjs
node scripts/public-legal.mjs "$OUT"
node scripts/security-scan.mjs --artifact "$OUT"
```

O diretório de saída tem de estar vazio e não simbólico. São produzidos exatamente quatro ficheiros HTML. O comando apresenta a versão e SHA-256 de cada ficheiro, útil para confirmar o pacote publicado futuramente. Este comando também é chamado pelo build estático para a origem demo; nunca pelo build da rede real. Não escreve nenhum ficheiro de configuração de servidor, serviço ou credencial. A comparação com o arquivo garante regeneração em versões futuras, mas não dispensa revisão jurídica nem verificação operacional.

URLs **candidatos**, ainda não publicados nem registados na loja:

| Artefacto | URL HTTPS prevista | Finalidade |
|---|---|---|
| `termos.html` | `https://lusorae.pt/informacao-publica/termos.html` | Termos integrais, com secções e versão do arquivo. |
| `privacidade.html` | `https://lusorae.pt/informacao-publica/privacidade.html` | Política integral, com âncoras de conservação e direitos. |
| `seguranca-infantil.html` | `https://lusorae.pt/informacao-publica/seguranca-infantil.html` | Normas explícitas CSAE/CSAM e contacto de segurança infantil conforme estado real. |
| `apagar-conta.html` | `https://lusorae.pt/informacao-publica/apagar-conta.html` | **Orientação estática apenas**, remete para `https://lusorae.pt/apagar-conta`, a via interativa autenticada; não recebe pedidos. |

## Separação técnica exigida antes de disponibilizar

1. Rever a necessidade e autorização de tornar públicos apenas os quatro documentos. Conferir a versão legal, o conteúdo e os hashes. Os documentos têm de refletir a realidade. Não declarar cumprimento da política da loja enquanto a identificação/contactos/medidas em falta estiverem por concluir.
2. Servir apenas os quatro caminhos **exatos** acima a partir de diretório estático separado, controlado pelo operador, sem listagem, ligações simbólicas, fallback para SPA, proxy para aplicação, acesso à base de dados ou execução de scripts. Não abrir um prefixo genérico, outros ficheiros, API, autenticação, multimédia ou áreas privadas. A autorização do operador é necessária antes de modificar a configuração em produção.
3. Restringir a leitura HTTP a GET/HEAD. Manter HTTPS e validação normal do host, resposta estática independente de identidade e do conteúdo de cookies enviados pelo cliente. Não emitir `Set-Cookie`, não redirecionar para uma página de sessão e não conservar cookies/credenciais em logs. Definir `Cache-Control: no-store`, `Content-Type: text/html; charset=utf-8`, `X-Content-Type-Options: nosniff`, política de referrer sem envio e cabeçalhos CSP de defesa em profundidade; o HTML contém também CSP restritiva com hash da única folha de estilos local. Rever proteção contra enquadramento ao nível de cabeçalhos HTTP, uma vez que `frame-ancestors` não é suportado em meta CSP. Validar sintaxe e recuperação antes de qualquer recarregamento Nginx.
4. Estes ficheiros não têm script, manifesto, formulário, imagem, fontes externas, recursos incorporados, analytics, armazenamento nem registo de service worker. **Limite de origem partilhada:** um navegador que já tenha o service worker da aplicação no escopo raiz pode interceptar a navegação; cookies de sessão previamente emitidos com Path=/ podem acompanhar um pedido same-origin, mesmo que a página não os utilize. `no-store` impede que a resposta seja guardada pelo worker atual, mas não garante que este não intercepte nem apresente fallback offline. O servidor estático deve ignorar cookies e manter os documentos fora de qualquer cache da aplicação. Para garantia de não interceptação no mesmo domínio, é necessária exclusão explícita dos caminhos no service worker e validação da atualização do worker já instalado; uma origem separada sem cookies/SW é alternativa sujeita à autorização e configuração real. A exclusão do worker foi agora implementada no build; a configuração do servidor da rede real permanece inalterada.
5. Depois de uma publicação expressamente autorizada, testar em navegador limpo, sem cookie e com JavaScript desligado: HTTP 200 dos quatro documentos, zero pedidos automáticos de subrecursos, ausência de `Set-Cookie`, ausência de sessão/armazenamento, links e âncoras corretos, cabeçalhos, zoom e navegação de teclado. Testar também com sessão e worker previamente instalados, cache offline e falha de ligação: não confundir a informação antiga nem a moldura da SPA com o documento. Validar pedidos GET/HEAD e recusa dos restantes métodos, caminhos irmãos/variações e que as rotas reais e API continuam sob o gate privado 401 (a raiz GET/HEAD redireciona à demonstração autorizada, sem acesso ao servidor da rede). Verificar os bytes servidos contra os hashes da versão aprovada. Se uma verificação falhar, não publicar os links na loja.
6. Os links para outras funcionalidades da beta não foram abertos. O próprio HTML informa que a beta é privada e que as ligações para funcionalidades podem exigir acesso autorizado.

## Limites de conformidade e critérios de lançamento

- A orientação da Google Play sobre [estatuto de comerciante](https://support.google.com/googleplay/android-developer/answer/17594752), consultada em 27/12/2026, anuncia o modelo de marketplace no EEE e Reino Unido a partir de 1/03/2027 e prevê URL dos termos por aplicação. Preparar agora a página estática integral; não inferir que a obrigação futura já se aplica nem alterar a declaração do titular. A app e a conta só podem ser declaradas não comerciais se isso corresponder às atividades reais.

- A [política de dados da Google Play](https://support.google.com/googleplay/android-developer/answer/10144311) e a [preparação para revisão](https://support.google.com/googleplay/android-developer/answer/9859455) exigem política de privacidade acessível num URL ativo e conteúdo factual; estes artefactos preparados não são uma confirmação do acesso ou conformidade jurídica.
- A [política de segurança infantil](https://support.google.com/googleplay/android-developer/answer/9878809?hl=en) exige normas públicas explícitas contra CSAE e mecanismos adicionais, incluindo denúncia, resposta a CSAM, autoridades/canal aplicável e contacto designado. A parte documental não demonstra que estas operações funcionem, não valida a equipa humana nem preenche o ponto de contacto ausente.
- A [orientação sobre apagamento de contas](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en) exige uma via web funcional de pedido sem reinstalação. A página estática de orientação **não é essa via e não pode ser declarada como tal**. O formulário real em `/apagar-conta` foi preparado separadamente, mas o gate privado ainda impede o acesso público. A recuperação de acesso e o contacto de privacidade também permanecem não demonstrados. A URL informativa não elimina estes bloqueios.
- Não enviar declarações, preencher formulários da Play Console, divulgar URLs como operacionais nem abrir a plataforma apenas porque o build ou os testes passam. A decisão de disponibilização, contacto legal/segurança infantil, dados do responsável e a avaliação operacional/jurídica continuam pendentes de validação real.

## Evidências locais

Os testes verificam todos os blocos da política de privacidade, secção CSAE/CSAM e contacto contra o arquivo; a orientação aponta para a via real de apagamento e identifica o seu limite. Verificam idioma, títulos, único H1 e main, navegação explícita, links HTTPS/permitidos, ausência de formulários/scripts/subrecursos/manifesto, CSP e hash do CSS, cookies numa instância de DOM limpa, regeneração determinística e falha segura perante arquivo alterado. Estes são testes do documento e não medições do host ou do navegador real de produção, nem prova de acessibilidade universal.

## Publicação na origem estática separada — 27/12, 21h40

A raiz anónima redireciona à demonstração autorizada, sem API nem base de dados real. Para não abrir exceções na origem privada, o build estático publica os quatro HTML autónomos em `https://demo.lusorae.pt/informacao-publica/` (também no artefacto Pages, com canonical na demonstração). O build da rede real é testado para não incluir estes ficheiros; o gate da rede não é alterado. O service worker atualizado não responde por estes caminhos nem guarda ou reutiliza HTML da SPA; verificar em navegador limpo e após atualização do worker anterior. Não se presume que workers antigos foram atualizados.

Os quatro endereços na origem demo são candidatos para validação de disponibilidade e integridade após a CI/deployment. O domínio real continua a ser o destino dos links de operações autenticadas. O pedido por email só aparece depois de prova da equipa; sem ela a página é informação e não satisfaz o requisito de eliminação externa. A proteção documental, por si só, não valida a atuação humana nem a submissão à loja.

## Estado operacional verificado — 27/12, 22h40

A release da main `1627cf6` foi promovida às 22h35; os quatro documentos da demonstração passaram à versão legal `2026-12-27.f329b163a98d90c2`. A pedido do proprietário, o Nginx do domínio canónico redireciona agora os quatro caminhos exatos de `/informacao-publica/`, apenas GET/HEAD, com HTTP 302 para o mesmo ficheiro na origem demo, sem encaminhar parâmetros. Os POST devolvem 405. A configuração foi validada com `nginx -t` e recarregada sem reiniciar VPS, após guardar uma cópia de recuperação privada. Foram verificados 28 casos incluindo cada documento, métodos POST, rotas privadas 401, variações de caminhos 401/404 e ausência de API/media/segredos na demo (404). O navegador confirmou a página de segurança infantil e o contacto fornecido; a página de apagamento apresenta `privacidade@lusorae.pt`. O estado humano e a execução completa de pedidos reais continuam separados da disponibilidade do documento.

## Estado operacional verificado — 27/12, 23h25 — domínio canónico exclusivo

O proprietário pediu que nenhum visitante fosse encaminhado para demo.lusorae.pt. A raiz anónima agora responde 200 com uma página pública informativa sem JavaScript, autenticação nem dados reais. O acesso autorizado continua em /entrar, com o gate existente. Os quatro documentos autónomos são servidos diretamente em lusorae.pt, sem redirecionamento, de ficheiros estáticos da release; enquanto a geração anterior ainda contiver o host demo, o Nginx substitui exclusivamente esse endereço nos HTML. A nova geração estática usa o endereço canónico. O antigo host redireciona a raiz e os quatro documentos para lusorae.pt, e mantém API, média e ficheiros ocultos inacessíveis.

22 verificações VPS passaram, incluindo a raiz, os quatro documentos, redirecionamentos legados, POST 405 e rotas privadas 401. Nginx, aplicação e PostgreSQL ativos, sonda local com saída 0, HEAD 200 para raiz/documentos, 401 para API. O navegador confirmou a página de segurança infantil no próprio domínio. A configuração local de deployment e monitorização foi ajustada; cópias privadas de recuperação foram guardadas antes das alterações. Nenhum custo adicional. A nova sonda externa verifica 200 direto e 302 legado exato, controlo de cache, ausência de cookies e CSP, e continua a detetar exposição de rotas privadas. A abertura integral da rede continua bloqueada pelos pontos P0 de proteção dos utilizadores e privacidade, incluindo ensaios multutilizador e riscos residuais; não equivale a lançamento público nem a aprovação da Google Play.

O HTML público manual está versionado em `docs/seguranca/assets/lusorae-public-landing.html`; este ficheiro de documentação não é automaticamente publicado nem autorizado a substituir a aplicação.
