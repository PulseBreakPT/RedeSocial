# Dossier de preparação Google Play — Lusorae

**27/12/2026 | Referência inicial:** `6d026f8b934d88d3f3b0628dff587c3e989cf84f` (atualizada até PR #210 nesta revisão) | **Estado: NO-GO para submissão/publicação**.

Este dossier prepara a distribuição Android em beta privada. Não é uma aprovação da Google, uma certificação jurídica, uma submissão nem autorização para convidar testadores, pagar ou abrir a rede. Orçamento adicional: 0 €. A plataforma tem conteúdo de utilizadores, mensagens e interação social, pelo que as normas de Social/UGC são relevantes mesmo sem publicidade ou pagamentos.

## 1. Bloqueios e evidência

| Requisito | Estado | Evidência / critério de aceitação |
|---|---|---|
| Play Console e identidade do titular | Acesso confirmado; bloqueado (P0) | Conta de programador pessoal existente observada às 13h28; ainda pede validação da identidade, estatuto de comerciante e verificação do telefone após aprovação da identidade. Nenhum documento pessoal foi recolhido, nenhuma declaração foi assinada. Não pagar e não alterar aplicações de outros projetos. |
| Pacote Android | AAB não assinado validado em CI; lançamento pendente (P0) | Projeto Gradle e TWA em `android/`, target/compile SDK 36, mínimo 24, sem permissões Android sensíveis. O build AAB não assinado e bundletool passaram em CI (#206 e #210); falta assinatura, instalação e teste Android real. Validar o package ID definitivo e controlo da chave antes da primeira submissão. |
| Nome/identidade visual real | Parcial (P0) | `public/manifest.webmanifest` atualizado para Lusorae; a interface e `index.html` ainda usam Largo; listar Lusorae só após alinhar nome dentro da aplicação, título, PWA, políticas, ícones e apresentação Android, sem inventar imagens de funções futuras. |
| Assets do Play | Pendente (P1) | Ícone 512×512 conforme política (gerar a partir da marca aprovada), feature graphic 1024×500, duas a oito capturas de telefone reais com dados sintéticos e sem avisos enganosos, descrição honesta e idioma português de Portugal. |
| Acesso à revisão | Não validado (P0) | A beta privada exige HTTP auth e conta; preparar acesso de revisão segregado, credenciais reutilizáveis de demonstração e instruções em inglês para todas as funções relevantes; não fornecer admin real nem credenciais fora do canal Play Console. Validar numa instalação normal. Não abrir o site a todos. |
| Política de privacidade | Parcial (P0) | `src/legal/textos.ts` existe e é versionado; `src/legal/dono.ts` campos do operador e contactos não preenchidos. Google exige URL ativa, pública sem login/geoblocking, não editável nem PDF, e ligação dentro da app. A resposta 401 da beta impede acessibilidade; publicar somente documentos informativos aprovados sem conceder acesso ao serviço. Testar URL final externamente. |
| Direito de eliminação | Parcial (P0) | `src/pages/Settings.tsx` e `core/auth.ts:deleteAccount` permitem apagar com confirmação da conta. Google exige também recurso **web funcional, identificado com nome da app, descobrível**, onde se possa pedir eliminação sem voltar a instalar a app. Rota `/apagar-conta` e formulário autenticado direto implementados, sem reinstalação; falta validar acesso público separado do gate e recuperação de conta sem acesso; não prometer email inexistente. Dados associados, retenções legítimas e backups/propagação documentados e testados. |
| UGC, termos e moderação | Implementação parcial (P0) | `src/legal/textos.ts`, `core/mod.ts:report`, `core/people.ts:block` e exigência de termos versionados em registo. PR #208 acrescentou autorização no servidor antes de criação de UGC, com CI aprovada; ainda falta confirmação de publicação no VPS. Confirmar no Android e por duas contas fictícias todas as superfícies relevantes (publicações, comentários, mensagens, comunidades, media, perfis, diretos e histórias), bloqueio real, denúncia de pessoa/conteúdo, triagem e atuação humana adequada. Não presumir que botões existentes garantem cobertura. |
| Child Safety Standards (CSAE/CSAM) | Parcial, bloqueado (P0) | Regras explícitas de CSAE/CSAM e instruções de denúncia in-app foram acrescentadas. Google exige normas explicitamente proibitivas publicamente acessíveis com identificação da app; mecanismo in-app de denúncia; ação apropriada ao conhecimento de CSAM; processo de denúncia de casos confirmados a NCMEC ou autoridade regional competente; contacto individual designado capaz de responder à Google. Falta comprovação da operação, nome/contacto autorizados e procedimentos praticáveis. Não certificar falsamente; não armazenar/analisar material real de abuso para teste. Usar sintéticos não nocivos, escalonamentos e equipa autorizada. |
| Idade e proteção de menores | Parcial (P0) | Regras internas referem 13+; prova de idade e responsabilidade parental ainda não completas. Não confundir idade de consentimento RGPD com idade de acesso. Declarar audiência real na Console, incluindo funcionalidades etárias autorizadas. Não selecionar menores/18+ apenas para passar revisão; a política Families aplica-se se grupos etários da audiência incluírem crianças segundo Google. Avaliar proteção e suspensão de funções conforme evidência, e não autorizar menores reais nesta beta inicial enquanto bloqueios estiverem pendentes. |
| Data Safety | Pendente (P0) | `docs/rgpd/registo-de-tratamento.md` e política são base do inventário, não formulário preenchido. Teste fechado/aberto/produção exigem declaração adequada; apps exclusivamente em teste interno estão isentas da secção. Incluir app Android, conteúdo web e SDKs/serviços realmente ativos. Validar dados coletados/partilhados, fins, obrigatoriedade, segurança e eliminação antes de declarar. |
| Permissões Android | Pendente (P0) | Rever AndroidManifest depois de criar AAB; menor privilégio, seleção de ficheiros/fotografias pelo sistema, notificações, câmara/microfone/localização só no contexto devido com permissões runtime. Não introduzir permissões SMS, contacts, armazenamento amplo, localização em fundo sem necessidade e autorização aplicável. Testar negação/revogação. |
| IARC / classificação de conteúdo | Pendente (P0) | Preencher perguntas com factos: interações UGC, mensagens, partilha de imagens/vídeo, comunidades, diretos, exposição potencial a abusos e mecanismos de moderação. Não inventar PEGI/IARC antes de resultado oficial. A avaliação não se confunde com audiência mínima. |
| Anúncios / monetização | Fora do âmbito | Declaração «não tem anúncios» só após verificação de todos os SDKs e superfícies efetivas. Rede gratuita sem compras, marketplace, publicidade ou subscrições. |
| Trader e dados de contacto ao consumidor | Humano/externo (P0) | Confirmar tipo e objetivo reais do operador, não assumindo que gratuito implica automaticamente não trader. A política atual da Google determina declaração global até 01/02/2027 e transição marketplace EEE/Reino Unido em 01/03/2027. Verificar os campos atuais da conta; não inventar dados fiscais, endereço, telefone, email profissional ou estatuto. |
| Teste e disponibilidade privada | Pendente (P0/P1) | Teste interno/fechado só depois de autorização específica. Para conta pessoal criada depois de 13/11/2023, 12 testadores opt-in durante 14 dias consecutivos antes de pedir produção. Não contratar testadores, criar contas artificiais ou alterar a privacidade da beta. Publicação/produção exige nova decisão GO e verificação completa. |

## 2. Plano de entrega Android

1. Confirmar se Tiago tem Play Console já ativa e verificada, sem acionar pagamentos. Determinar package ID e conservar a identidade a longo prazo.
2. Escolher arquitetura: TWA é opção compatível com PWA existente se o domínio HTTPS puder provar associação da app através de Digital Asset Links e passar testes; não resolve por si só requisitos de moderação, conteúdo, revisão ou login. Se não satisfizer funcionalidades (e.g. passkeys, chamadas/media, push, Android back, partilha e uploads), avaliar invólucro nativo controlado sem migração prematura.
3. Separar build Android de produção e demonstração Pages. O AAB deve apontar para domínio de teste privado aprovado, sem tokens compilados nem bypass da autenticação. Para TWA, confirmar assinatura Play e relação digital com fingerprint real; não inventar fingerprints nem publicar chaves privadas. O ficheiro `/.well-known/assetlinks.json` deve responder 200 diretamente, sem autenticação, em JSON, com a impressão digital do certificado que assina a aplicação distribuída. A relação deve ser estritamente necessária; não abrir outras rotas da beta. A Google exige utilidade real e experiência móvel funcional: invólucro web que só mostre conteúdo estático ou falhe pela autenticação não basta.
4. Executar build release, validação do AAB e ensaios Android em dispositivos/emuladores: redirecionamentos, sessão, permissões negadas, retoma/offline, notificações, acessibilidade, conteúdos e eliminação.
5. Preencher rascunhos Play Console de acordo com o capítulo 1 e guardar provas. Não submeter antes de concluir os P0; não publicar testes nem abrir a plataforma automaticamente.
6. Após autorização, selecionar track e usar credenciais de ensaio segregadas, lista real de testadores e recolha de feedback. Se a conta cair na regra 12/14, cumprir adesão real contínua, corrigir defeitos e só então solicitar acesso à produção.

## 3. Rascunho de ficha de loja (não publicado)

**Revisão do rascunho anterior — main `e68f847d8dc81f142ee92b47b9cd0139dcbaaceb`, 27/12/2026.** A base mais recente confirma nome Lusorae na PWA e no invólucro Android, pacote proposto e rotas de privacidade. Nesta revisão não foram alterados campos da Play Console. O acesso à conta foi confirmado anteriormente, mas a criação da app permanece bloqueada pelas validações da conta; não foi confirmada a reserva do pacote nem carregado um AAB. Esta secção atualiza a ficha sem duplicar o dossier; os restantes capítulos são a auditoria de referência, com a respetiva data/evidência.

### Campos de texto preparados (PT-PT)

| Campo | Rascunho / condição |
|---|---|
| Nome (limite 30 caracteres) | **Lusorae** — 7 caracteres. `public/manifest.webmanifest` e `android/app/src/main/res/values/strings.xml` usam Lusorae; `src/brand.ts:BRAND` e `index.html` ainda contêm Largo, pelo que a coerência completa do nome e do ícone deve ser validada no pacote final. |
| Tipo, categoria e idioma | Aplicação (não jogo); Social; Português de Portugal (pt-PT). Máximo de cinco etiquetas reais e pertinentes da lista que a Play Console apresentar, sem tags inventadas. |
| Pacote | `pt.lusorae.app` consta de `android/app/build.gradle`, com target SDK 36. A unicidade/reserva real do identificador e pacote final assinado são pendentes. Não confundir o nome de pacote proposto com registo concluído. |
| Preço / publicidade / compras | Seleção gratuita, sem publicidade, sem compras in-app, sem planos pagos ou marketplace. Confirmar no manifesto fundido, SDKs e conteúdo web do AAB final. Esta escolha não autoriza despesas com a conta Play Console. |
| Descrição breve (limite 80) | Publicações, histórias, comunidades e mensagens num só sítio |
| Descrição completa (limite 4000) | O Lusorae é uma rede social para a comunidade portuguesa. Partilha publicações, histórias, fotografias e vídeos, conversa com amigos e participa em comunidades. Escolhe a visibilidade do teu perfil e das publicações, gere amizades e notificações e utiliza as ferramentas de bloqueio e denúncia. A utilização é gratuita, sem anúncios, compras na aplicação ou planos pagos. |
| Website | `https://lusorae.pt` é o domínio do produto. Não confundir com GitHub Pages; confirmar URLs legais e percurso de acesso externo antes de declarar válidos. |
| Email de apoio obrigatório | **Por verificar**. Não preencher email inventado, antigo ou pessoal sem autorização e teste de receção/resposta. Telefone e website de apoio devem refletir canais efetivamente operacionais. |
| Contactos oficiais e identidade / trader | **Pendente de dados reais e decisão humana.** Não confundir contacto de suporte público com contacto de proteção infantil CSAE ou dados obrigatórios do titular. Não inferir estatuto de trader por ser gratuita. |
| Classificação IARC, audiência etária, Data Safety | **Não atribuir classificação/idade nem publicar declarações finais.** Usar dossier Data Safety e política de proteção infantil; verificar a versão real, regras, bloqueios e disponibilidade. |

A descrição curta tem 60 caracteres e a longa 371 caracteres (limites confirmados). O conteúdo foi escolhido por evidência no código: `core/posts.ts` e `core/posts.test.ts`; `core/chats.ts` e `core/chats.test.ts`; `core/groups.ts`; `core/people.ts`; `core/mod.ts`; `src/legal/textos.ts` (serviço gratuito, sem anúncios ou vendas); `package.json` e invólucro Android. Não prometer segurança absoluta, lançamento iminente, classificação, número de utilizadores, prémios, certificação ou integrações inativas. A ficha mantém-se rascunho até aos testes no Android e validação das declarações. A beta privada não passa a pública por guardar esta preparação.

### Ativos visuais: inventário e especificações

| Ativo local | Verificação real | Estado para a loja |
|---|---|---|
| `public/icon-512.png` | PNG RGBA 512×512, 20 351 bytes, verificado por descodificador PNG; canto transparente, sem perfil ICC/sRGB explícito. SHA-256 `b292096bead67edeb857336480ec7ebaf84aeb6a7d046376ad5c3d087e734dbc`. | Tem resolução/formatos/tamanho compatíveis, mas o ícone Play deve ocupar quadrado completo, sem máscara/sombra pré-aplicadas, sRGB e identidade visual aprovada. Não está validado como pronto a enviar. |
| `public/icon-mask.png` | PNG RGB 512×512, 10 852 bytes, opaco, verificado. SHA-256 `70e718cf0b079ebe0fb6317dcb7f1dbb51f7cad49e8e4cf11546c0aabe4c49f4`. | Candidato de origem para versão de arte Play de quadrado completo; formato atual RGB 24-bit não cumpre RGBA 32-bit exigido para ícone Play. Rever composição, identidade e converter para RGBA/sRGB apenas se aprovado; não alterar arte nesta auditoria. |
| `public/icon-192.png` | PNG RGBA 192×192, 6 204 bytes, verificado; não serve como ícone de ficha. SHA-256 `9d8ed0cac734769a0d4b1d960bdce002b3b01bcab7fd91c8a43d319a9be2e6fc`. | Manter uso atual PWA/launcher; não ampliar e apresentar como ativo original Play. |
| `public/favicon.svg` | Vetor local, viewBox 64×64. | Não é formato PNG da ficha. A auditoria de licenças existente não prova a titularidade da marca ou origem da arte. Guardar confirmação de origem/permissões do proprietário. |
| Feature graphic | Não foi localizado ativo de loja 1024×500 na árvore desta revisão. | Necessário JPEG ou PNG 24-bit sem alfa, 1024×500. Preparar depois com identidade aprovada, sem rankings, promoções, marcas indevidas ou imagens inventadas da app. |
| Capturas reais Android | Nenhuma captura de loja localizada na árvore. | São necessárias 2–8 capturas para telefone (JPEG/PNG, até 8 MB cada, lados 320–3840 px). Preferir 1080×1920/9:16, com ecrãs reais e dados sintéticos; não apresentar mockup ou screenshot inventado. |

Sequência sugerida para captura num dispositivo/emulador autorizado, depois de instalar e validar o pacote real:

1. Início com publicações sintéticas.
2. Histórias ou multimédia de ensaio.
3. Conversas com contas de teste sem dados reais.
4. Comunidades e amizades.
5. Perfil e definições de privacidade.
6. Denúncia/bloqueio de conteúdo sintético.

Preparar texto alternativo objetivo (até 140 caracteres por ativo) depois de observar cada captura efetivamente realizada. Não copiar ícones/imagética das redes sociais concorrentes. `docs/seguranca/auditoria-licencas-2026-12-27.md` confirma ativos locais, avisos das nove fontes (SIL OFL) e inventário de licenças de código, mas não é prova de licença autónoma dos três PNG/SVG ou de registo da marca. A autorização de utilização na ficha é especialmente importante porque a distribuição autoriza usos promocionais dos ativos pela Google.

**Provas desta revisão:** leitura do manifesto, strings Android, Gradle, regras/política, código e referências dos testes; verificação binária dos três PNG (dimensionamento, modo, integridade e SHA-256), contagem dos caracteres e pesquisa dos ativos da ficha. Não foram efetuadas capturas, teste do AAB assinado, avaliação de marca, alteração à Console ou publicação.

**Fontes oficiais, consultadas em 27/12/2026:** [Criação e configuração/limites/contactos](https://support.google.com/googleplay/android-developer/answer/9859152?hl=pt), [categorias e etiquetas](https://support.google.com/googleplay/android-developer/answer/9859673), [metadados](https://support.google.com/googleplay/android-developer/answer/9898842), [ativos de pré-visualização](https://support.google.com/googleplay/android-developer/answer/9866151), [especificação de ícones](https://developer.android.com/distribute/google-play/resources/icon-design-specifications).

## 4. Inventário inicial Data Safety (não é resposta final)

| Categoria Google provável | Presente/condicional na base | Verificação necessária |
|---|---|---|
| Informação pessoal (nome, email/telefone, ID utilizador, data nascimento, perfil) | Sim | Registo/identidade, credenciais, finalidade, obrigatoriedade e terceiros de autenticação/contacto. |
| Localização aproximada/precisa | Condicional | Mapa/localização partilhados mediante ação, proteções etárias, precisão real e encaminhamento externo; não presumir só aproximada. |
| Mensagens | Sim | Mensagens privadas, histórias/respostas, chat, tipo de cifra e exceções. Conversa secreta não equivale a todas as conversas cifradas ponta a ponta. |
| Fotografias/vídeos/áudio/ficheiros | Sim conforme funcionalidade | Upload, armazenamento, metadados, câmara/microfone, chamadas, transcodificação e eventuais terceiros; gravações suspensas devem ser refletidas no build atual. |
| Atividade, interações, pesquisa, conteúdo e outros dados de uso | Sim | Histórico, visualizações, reações e interesse no feed, pesquisa e dados locais vs transmitidos, controlo/retensão. |
| Informação e desempenho da app, diagnósticos | A confirmar | Logs do VPS, métricas agregadas e versão Android; rever crash/diagnósticos e SDKs. |
| Identificadores de dispositivo e outros IDs | A confirmar | Sessões, IP/navegador e eventuais identificadores push e Android; não assumir ausência. |
| Calendário/contactos/saúde/financeiro | A confirmar / não presumir | Não confundir contactos sociais com livro de endereços do dispositivo, relatos de crise com API de saúde, eventos internos com calendário do dispositivo. Sem dados de pagamentos por âmbito. |

Para todas as linhas, determinar na versão final: se saem do aparelho, se são processados efemeramente, quem recebe e para que finalidade, se coleta é opcional, se partilha está excluída segundo as definições Google e se data deletion/cryp transit têm prova. Identificar os provedores de alojamento, email, autenticação federada, push, mapas, meteorologia, AI, ICE/TURN e quaisquer SDKs Android efetivamente usados. Não marcar «no data collected», «no sharing» ou «all encrypted/deleted» sem verificar.

## 5. Fontes oficiais verificadas em 27/12/2026

- [Conta Play Console e taxa inicial](https://support.google.com/googleplay/android-developer/answer/6112435), [verificação de dispositivo](https://support.google.com/googleplay/android-developer/answer/14316361), [identidade e contacto](https://support.google.com/googleplay/android-developer/answer/13628312).
- [Requisitos de teste para contas pessoais](https://support.google.com/googleplay/android-developer/answer/14151465), [tracks de teste](https://support.google.com/googleplay/android-developer/answer/9845334), [criar release](https://support.google.com/googleplay/android-developer/answer/9859348).
- [Target API](https://support.google.com/googleplay/android-developer/answer/11926878), [Trusted Web Activities](https://developer.android.com/develop/ui/views/layout/webapps/trusted-web-activities).
- [Funcionalidade e experiência](https://support.google.com/googleplay/android-developer/answer/9898783), [associação Digital Asset Links](https://developer.android.com/identity/credential-manager/prerequisites).
- [App content e revisão](https://support.google.com/googleplay/android-developer/answer/9859455), [credenciais de teste](https://support.google.com/googleplay/android-developer/answer/15748846).
- [Política User Data](https://support.google.com/googleplay/android-developer/answer/10144311), [Data Safety](https://support.google.com/googleplay/android-developer/answer/10787469), [eliminação de conta](https://support.google.com/googleplay/android-developer/answer/13327111).
- [UGC](https://support.google.com/googleplay/android-developer/answer/9876937), [Child Endangerment](https://support.google.com/googleplay/android-developer/answer/9878809), [Child Safety Standards](https://support.google.com/googleplay/android-developer/answer/14747720).
- [Content Ratings](https://support.google.com/googleplay/android-developer/answer/9898843), [audiências e classificação](https://support.google.com/googleplay/android-developer/answer/9859655).
- [Trader](https://support.google.com/googleplay/android-developer/answer/17594752), [ficha da app](https://support.google.com/googleplay/android-developer/answer/9859152), [assets](https://support.google.com/googleplay/android-developer/answer/9866151), [metadata](https://support.google.com/googleplay/android-developer/answer/9898842).

As fontes e os requisitos da Console podem mudar; revalidar antes de submissão. Nenhum passo de pagamento, criação de aplicação na Console, contacto externo, submissão ou abertura da beta foi executado. Nesta revisão, a sessão autenticada foi observada; a recuperação do navegador após a chamada ficou indisponível. Não confundir acesso observado com preenchimento de formulários.
