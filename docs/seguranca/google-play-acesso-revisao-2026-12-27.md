# Google Play — acesso de revisão segregado, sem abrir a rede

**Base:** main `3532e9a0149d356aced1375a60a60d79a5e7612c`, 27/12/2026. **Proposta e ensaio offline; NÃO publicar, não criar contas ou credenciais externas, não abrir beta nem submeter.** Não inclui valores de configuração privada. Não é autorização para contornar os bloqueios de lançamento.

## Evidência e obrigação

- `android/app/src/main/AndroidManifest.xml` aponta a TWA para `https://lusorae.pt/entrar`, fallback Custom Tabs (revisão de 27/12 às 21h22). O arranque anterior na raiz conduzia utilizadores anónimos à demonstração; a entrada real permanece sob o gate. O browser, não o invólucro, gere autenticação HTTP e cookies. Não há evidência da interação com o desafio Basic auth a partir de uma instalação Android assinada e sem sessões anteriores. DAL é uma verificação separada da autenticação de app.
- A proteção externa do proxy é descrita em `alojamento-lusorae.md`; a sonda `scripts/private-beta-check.mjs` espera 401 e realm específico sem credenciais, incluindo API, media e assets. A rede exige ainda sessão e autorização por objeto da aplicação; Basic auth não substitui estas verificações.
- `core/auth.ts` suporta registo com contacto e palavra-passe, aceitação da versão atual dos termos, entrada por credenciais e autenticação reforçada quando aplicável. O código de sessão e gestão de privilégios não deve ser modificado para uma conta de revisão. Os testes existentes em `server/server.test.ts`, `core/authSecurity.test.ts` e `src/app.test.tsx` provam partes em contexto local, não credenciais prontas ou entrega de OTP real.
- `google-play-documentos-publicos.md`, `scripts/public-legal.mjs` e os seus testes já geram quatro páginas estáticas versionadas, sem scripts ou formulários. Utilizar os artefactos existentes, não duplicar as políticas. `google-play-apagamento.md` descreve o formulário real em `/apagar-conta`; o gate externo ainda impede o acesso anónimo. A orientação estática não é por si só percurso de pedido efetivo.
- A Google exige que credenciais de revisão sejam reutilizáveis, válidas durante a revisão, acessíveis de qualquer localização e acompanhadas de instruções em inglês. Deve ser possível rever o conteúdo restrito e as funções efetivamente oferecidas. A política de privacidade deve ser pública sem login/geofencing; o recurso de eliminação deve ter uma via de pedido funcional sem reinstalar a app. **Exceção de app permanentemente privada não pressuposta:** a beta é temporária e o projeto visa uma rede social.

## 1. Revisão sem alterar a fronteira de acesso

Arquitetura proposta: manter a dupla barreira Nginx Basic auth + sessão/autorização de app. O revisor obtém acesso apenas por credenciais de ensaio dedicadas e autorizadas através de Play Console, nunca por um bypass invisível, IP permissivo, parâmetro em URL, credencial compilada no APK, cookie pré-instalado, conta privilegiada, desativação geral de MFA ou segredo partilhado fora do canal oficial.

**P0 — condições anteriores a qualquer conta externa de revisão:**
1. Confirmar se o ambiente da beta contém **exclusivamente conjunto sintético segregado**. Não assumir que não tem contas reais. Se contiver utilizadores ou conteúdos privados reais, não introduzir o revisor nesse ambiente. Criar/selecionar ambiente separado apenas após autorização, com a mesma versão verificável do serviço e do pacote, DB, media, filas, caches, credenciais e chaves próprias; integração com terceiros desativada ou simulada quando adequada. Sem cópia de produção.
2. Confirmar que o AAB candidato, origin TWA, DAL e configuração de teste correspondem efetivamente ao ambiente apresentado. Uma origem diferente requer build e associação apropriadas e não pode ser uma versão especial que oculte funcionalidades ou proteções da versão submetida. Não trocar o backend «secretamente» com base na identidade da Google.
3. Preparar **conta normal de revisão sintética**, com dados de demonstração neutros, termo atual aceite pelo responsável de teste, permissões de utilizador comum, acesso suficiente à experiência social autorizada. Identificadores fictícios não são pessoas reais; contato controlado e funcional quando exigido, sem falsificar verificação de email/OTP. Se o processo não permite conta reutilizável sem entregar OTP pessoal de Tiago, permanece bloqueado; usar fluxo normal de senha em conta de teste validada e não enfraquecer a segurança geral. Nenhum endereço é criado ou escolhido neste documento.
4. Preparar uma segunda conta de ensaio para testar denúncia, bloqueios, relações e visibilidade e uma terceira conta **descartável** para apagar. A credencial principal de revisão não deve ser a única conta que o revisor irá apagar. Não usar dados de menores ou material abusivo real.
5. O operador deverá aprovar, criar e guardar de forma privada um utilizador Basic auth exclusivo ao fim, separado do conjunto de credenciais da aplicação. Não reutilizar password/admin da VPS, não alterar outros utilizadores, não colocar valores em repositório, instruções públicas, screenshots, scripts ou links. Confirmar que o proxy não retransmite Header Authorization a qualquer upstream desnecessário nem o regista. Não criar credenciais agora.
6. Depois da aprovação e ainda antes de submissão, usar dispositivo Android/emulador limpo e pacote assinado de ensaio para validar:
   - TWA e Custom Tabs com dados de browser limpos, desafio HTTP Basic visível e funcional, HTTPS, DAL, login normal de app em seguida, saída/reentrada e repetição em sessão nova.
   - A ausência de Basic auth continua a devolver 401 à raiz, API, media e assets; com Basic auth mas sem sessão da app, pedidos de dados privados continuam proibidos.
   - Dois utilizadores sintéticos podem aceder apenas à sua audiência e testar UGC/moderação de utilizadores. Não confundir resultado de página de entrada HTTP 200 com acesso autorizado aos dados.
   - Testar abertura de URL de eliminação no navegador fora do pacote, autenticação/titularidade e eliminação da conta descartável; confirmar credenciais, sessão, conteúdos/ficheiros próprios e retenções legítimas antes do resultado e provar que a conta principal segue utilizável.
   - Validar sem ajuda em tempo real, sem endereço geográfico predefinido, sem cookies pré-instalados, sem dependência da conta Google de Tiago. Documentar eventual sequência única de passos em inglês.
7. Preencher o campo App access **apenas futuramente e com aprovação**, de forma honesta. Exemplo sem credenciais nem alegação de execução: “This is a closed beta. First, authenticate to the beta's web gateway, then use the separate app test account. The reviewer account contains synthetic data. Use the separate disposable test account for account deletion. Follow the normal settings for privacy, blocking and reporting.” Incluir credenciais reais somente no campo privado autorizado Play Console, depois de confirmação humana e dos testes. Não enviar credenciais por chat ou commits.
8. Manter a disponibilidade/monitorização do acesso durante a revisão, sem expiração que o impeça inesperadamente. Revogar os dois níveis apenas após conclusão da revisão ou incidente; se necessário novo acesso, criar novo ciclo autorizado. Não remover a proteção de publicação pública ou os bloqueios legais. Não fazer testes através de sessão de Tiago.

## 2. Documentos legais públicos, não acesso à rede

**Não executar na VPS agora.** O operador necessita confirmar identidade, política e contactos de suporte/privacidade/segurança infantil reais, bem como capacidade de resposta. Reutilizar o procedimento `google-play-documentos-publicos.md`: build separado em diretório vazio, teste e scan do artefacto, conferir SHA-256 e correspondência ao arquivo legal em vigor.

A via pública futura deve consistir só nestes quatro caminhos exatos, servidos como HTML estático a partir de diretório fora da raiz SPA, sem fallback, proxy, cookies, scripts, formulários ou ligação a DB:

- `/informacao-publica/termos.html`
- `/informacao-publica/privacidade.html`
- `/informacao-publica/seguranca-infantil.html`
- `/informacao-publica/apagar-conta.html`

A documentação Nginx confirma que `auth_basic off` cancela a herança. Qualquer futura exceção deve restringir-se aos quatro locais exatos e GET/HEAD; sem exceção de prefixo, de `/api`, media, service worker ou `/apagar-conta` real. Não executar alteração da config aqui. Validar também a configuração DAL como uma exceção exclusivamente técnica separada e aprovada, não assumir que está pública ou que confere acesso à app. Preservar todos os restantes headers, HTTPS, no-store e proteções de navegação; testar o ficheiro efetivo, variantes de caminho, métodos e eventual normalização de URL. As páginas públicas não devem herdar um fallback para login ou SPA.

A página informativa pode ser um recurso de eliminação **apenas se contiver uma via operacional de pedido**. Segundo orientação Google, um contacto de suporte ou formulário que efetivamente receba pedidos é uma via possível. Como não queremos abrir endpoints e a beta não deve ser aberta, a solução proporcional deste projeto é indicar o contacto de privacidade **já verificado e publicamente autorizado** no documento estático, com instruções claras, sem formulário anónimo destrutivo nem pedido de password/código. O operador deve confirmar receção, capacidade de validar identidade proporcionalmente, seguir processo de eliminação e resposta, guardar evidência sem dados reais nos testes, e indicar retenções legítimas. Se o canal real não existir, a página só contém informação e **não satisfaz o requisito**. Não usar a URL como formulário funcional na Console até esta prova.

Em simultâneo, manter a eliminação dentro da app e o formulário autenticado no navegador: nunca dispensar autenticação própria, titularidade e confirmação de operação. A conta que perdeu o acesso deve poder iniciar o pedido pelo contacto verificado; não mandar reinstalar o pacote ou superar o gate sem ajuda. Não prometer apagar cópias já recebidas por terceiros ou declarar prova de backups/restauro quando inexistente.

A página pública não executa scripts, mas o service worker já instalado na mesma origem pode interceptar navegação/offline. A documentação existente sinaliza esta limitação. Antes de disponibilizar as páginas, assegurar a exclusão explícita dos caminhos no service worker ou origem isolada aprovada, atualizar e provar o comportamento de workers anteriores (incluindo navegação offline), e verificar ausência de pedidos de subrecursos/cookies em ambiente limpo. Isto é requisito adicional, não razão para abrir a app.

## 3. Proposta verificável offline e critérios de aceitação

Lacuna concreta: a sonda normal verifica as rotas privadas, mas não modela a exceção futura dos quatro documentos, integridade/hash do documento público, headers, métodos e variantes semelhantes. O novo `scripts/google-play-review-boundary.mjs` avalia **observações fornecidas explicitamente**, sem rede. Importa o parser de cabeçalhos e avaliação da sonda existente; não modifica os seus checks, horários ou critérios.

Executar **só ensaio sintético** no checkout:

```sh
node --test scripts/google-play-review-boundary.test.mjs
```

As observações usam nomes/métodos/caminhos fixos de `reviewBoundaryChecks` e cabeçalhos HTTP, com SHA-256 do corpo GET quando aplicável. Na fase `closed` exige 401 para documentos e rotas funcionais. Desde a demonstração pública autorizada em 27/12 às 20h29, a raiz GET tem exceção explícita: 302 exatamente para `https://demo.lusorae.pt/`, sem cookies ou autenticação; POST e rotas reais continuam 401. O lançamento Android ainda deve demonstrar acesso segregado à app real, pois a raiz anónima agora abre a demonstração. Na fase hipotética `informative` exige resposta 200 nos quatro documentos em GET/HEAD, tipos/headers protetores/no-store, ausência de login, redirect e Set-Cookie; GET tem hash igual ao manifesto gerado pela build. O resto inclui rotas funcionais com gate 401, POST/PUT/PATCH/DELETE/OPTIONS/TRACE nos documentos e variantes de caminho, incluindo barra final, percent encoding, segmento de ponto e barra duplicada, que devem ser recusadas. Uma query sintética fixa apenas pode continuar a devolver o mesmo HTML/hash sem alterar comportamento, cookies ou logs sensíveis; não é autorização para interpretar parâmetros. O caso de POST com header sintético `X-HTTP-Method-Override: GET` exige recusa; o método efetivo não deve ser convertido num acesso permitido. Os casos são descritos por metadados e fixtures, não enviados à rede. Não registar credenciais, cookies, conteúdo real, headers Authorization ou URL de dados privados. Apenas observações de ensaio autorizado. A função retorna estado de consistência dos dados fornecidos, **não certificação do host** nem execução remota.

Os testes offline usam cabeçalhos e hashes inventados (sem rede) e validam as duas fases, ausência de evidência, alteração de hash, fuga de rota, método/variante indevidos, cache/cookie/CSP e exigência de gate. O teste não substitui revisão do Nginx real, navegador, hash real, sessão autenticada ou verificação de serviço.

Além disso, testes já existentes do recurso legal autónomo e eliminação devem manter-se verdes, e a matriz operacional deve só marcar cada etapa concluída quando as condições acima tiverem evidência real. Se houver divergência, manter beta privada, suspender alteração e reverter configuração aprovada com o operador. Não submeter enquanto os P0 de segurança, dados, menoridade, contactos, fluxo de revisão e Data Safety estiverem pendentes.

## Fontes primárias consultadas em 27/12/2026

- [Google Play — requisitos de credenciais de revisão](https://support.google.com/googleplay/android-developer/answer/15748846), [App content e acesso/documentos públicos](https://support.google.com/googleplay/android-developer/answer/9859455).
- [Google Play — recurso web de eliminação](https://support.google.com/googleplay/android-developer/answer/13327111), [User Data](https://support.google.com/googleplay/android-developer/answer/10144311).
- [Android Developers — Trusted Web Activities e Digital Asset Links](https://developer.android.com/develop/ui/views/layout/webapps/trusted-web-activities).
- [NGINX — auth_basic](https://nginx.org/en/docs/http/ngx_http_auth_basic_module.html), [location e controlos de métodos](https://nginx.org/en/docs/http/ngx_http_core_module.html#location).

Custo adicional 0 €. Não criada conta, não alterado proxy, não publicada rota, não entregue credencial à Google, não inventadas aprovações.

## Atualização — candidato Android #259 e ensaio das duas barreiras

Base `a2c711ce0f425b7a71627becdcc497dadf44f545`; PR #259 head `074e27e325977a61dce7d7103e199d02ec6ee9a8`. Verificação anónima HEAD em 27/12/2026: `/` devolveu 302 para `https://demo.lusorae.pt/`, enquanto `/entrar` devolveu 401 com o desafio Basic da beta. O candidato #259 altera `DEFAULT_URL` de `/` para `/entrar`; é a entrada coerente com a aplicação real, mas **não demonstra** que o browser TWA apresenta o desafio ou reutiliza a autenticação em navegação real. A demo estática não satisfaz a revisão das funcionalidades reais.

Foi implementado `server/google-play-review-access.test.ts` (incluído em `npm test`): proxy HTTP exclusivamente loopback que modela a raiz de demonstração e o desafio Basic, serviço real de aplicação isolado com SQLite/media em diretório temporário, credenciais aleatórias sintéticas, sem base de produção, SMTP, Google/Apple, IA, privilégios ou serviços externos. Confirma que:

- sem Basic, `/entrar` e API recusam, mesmo com cookie de sessão válido;
- Basic permite renderização da entrada, mas não dispensa o login na app; o desafio da app é distinto;
- conta de revisão comum pode iniciar sessão repetidamente em sessões limpas, não recebe primeiro-admin e não acede ao painel;
- conta descartável de eliminação não consegue apagar a conta de revisão; elimina-se e deixa de entrar, enquanto a conta reutilizável permanece funcional.

Executar `npm test -- server/google-play-review-access.test.ts`. Em 27/12: 1 teste abrangente passou e `tsc --noEmit` passou. O modelo usa HTTP local e cookie sintético, **não prova** Nginx/HTTPS, um dispositivo Android, DAL, disponibilidade real de credenciais, armazenamento de produção, SMTP, intervenção de Google nem lançamento.

### Decisão operacional e sequência de preparação (0 €)

| Etapa | Situação / evidência exigida |
|---|---|
| Rascunho Play Console | Pode preparar campo App access como restrito e instruções textuais; não declarar acesso funcional nem submeter enquanto não validado. Um rascunho não é uma publicação. |
| Ambiente | Verificação **sem exportar dados pessoais** de que a beta de `lusorae.pt` é exclusivamente sintética (inventário agregado e confirmação do responsável). Se houver dados reais, bloquear a entrega de acesso de revisão: não dar Basic nem conta de app a um terceiro nesse ambiente. |
| Isolamento, se necessário | Preparar instância separada com versão idêntica, DB/media/filas/cache/chaves/serviço próprios, e conta Linux de mínimo privilégio. Não copiar DB real nem rotear secretamente por identidade do revisor. Origem separada exigiria build TWA correspondente e DAL próprio, documentados à Google; não mudar a origem do candidato #259 sem decisão e nova validação. Verificar capacidade e custos antes de qualquer implantação. |
| Proxy | No ambiente sintético autorizado, preservar o gate existente. Gerar entrada dedicada de htpasswd sem alterar entradas vigentes; confirmar configuração e rollback antes de recarregar Nginx, nunca guardar credencial no repo. Confirmar `/entrar` 401 sem Basic e API/media/WS privados; a credencial Basic não deve chegar ao upstream ou logs. |
| Conta app | Criar pelo fluxo de registo normal uma conta adulta de ensaio sem dados reais, sem cargos/administrador, com palavra-passe própria e conteúdo sintético. Se contacto verificado necessário, usar um contacto controlado existente e autorizado; não inventar email entregue, senha ou bypass OTP. Uma segunda conta descartável serve à eliminação. Reutilizabilidade prova-se com dois logins limpos, não por desativação geral de MFA. |
| Dispositivo | Instalação limpa do candidato correspondente à versão servida e certificado, desafio Basic no browser, login e navegação real, logout e novo login, sem sessão/cache anterior. Se o browser não suportar o desafio TWA, não simular sucesso nem abrir a beta: ajustar arquitetura e testar novamente. |
| Entrega | Só no canal privado App access da Play Console, depois de autorização específica para partilhar acesso, com credenciais reais exclusivamente de ensaio, válidas no período de revisão e instruções em inglês. Não enviar credenciais por chat, email, URL, código ou captura. |
| Operação | Não invalidar arbitrariamente credenciais durante revisão; manter monitorização do ambiente e fluxo de reposição seguro para ensaios repetidos. Revogar quando a finalidade terminar e não apagar provas sujeitas a obrigação legítima. |

**Texto candidato em inglês (rascunho, sem valores reais)**:

> This app is a private beta. Open the Android app; it starts at the real sign-in page, not the public static demo. A browser authentication prompt protects the beta. Enter the dedicated beta gateway credentials supplied in the private App access field, then sign in using the separate ordinary app test account supplied there. The test environment must contain synthetic content only. The test account is not an administrator. To review account deletion, use the separate disposable test account. The same normal safety, privacy and moderation functions apply. If the gateway prompt or app sign-in fails, the review access is not ready yet.

A informação final depende da prova de isolamento e execução real. A alteração do candidato #259 não cria nem concede acesso. Não foi criado qualquer utilizador externo, não foi alterada a VPS, não foi publicada a rede, não foi assumida validação de Google. Fontes [App access review](https://support.google.com/googleplay/android-developer/answer/15748846), [App content](https://support.google.com/googleplay/android-developer/answer/9859455), [status de publicação](https://support.google.com/googleplay/android-developer/answer/9859751) e [TWA Android](https://developer.android.com/develop/ui/views/layout/webapps/trusted-web-activities), verificadas nesta ronda.
