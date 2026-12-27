# Lusorae para Android — preparação privada

Aplicação Android proposta: `pt.lusorae.app`. Confirmar a disponibilidade e a identidade definitiva antes do primeiro envio à Play Console, porque o identificador passa a identificar permanentemente a aplicação. O código nativo só lança o site canónico `https://lusorae.pt/` através de **Trusted Web Activity** (Android Browser Helper 2.8.0, mínimo Android 7.0/API 24). Se o browser não puder verificar a associação, mantém-se a barra do browser (Custom Tabs); nunca é ativada uma WebView. A autenticação, os dados, as permissões e a moderação continuam no servidor. A aplicação não guarda uma segunda sessão nem recolhe os dados do utilizador nativamente.

O projeto usa os ícones atuais da PWA, sem duplicação de imagens, sem pagamentos, APIs pagas, dependências comerciais, telemetria adicional, anúncios ou compras dentro da aplicação. Não contém keystore, senha, credencial de conta Google ou impressão digital inventada. A versão inicial não declara atalhos Android, receção de ficheiros externos ou delegação de notificações nativas. Câmara, microfone, notificações web e localização continuam sujeitos às permissões do browser e às regras do site; validar no dispositivo antes de prometer equivalência à PWA. O único FileProvider é privado e limita o acesso à imagem temporária de arranque, não às fotografias ou documentos do utilizador.

## Compilação reproduzível e assinatura

Requisitos: JDK 17 ou superior compatível, Android SDK com a plataforma 36 e Build Tools 36.0.0 (instalar com Android Studio/SDK Manager; não aceitar automaticamente licenças de terceiros). O script usa Gradle 8.13 e valida SHA-256 do ZIP oficial antes de executar; não instala o SDK. A descarga automática de SDK pelo Gradle também está desativada. O pacote de ferramentas Android exige aceitação dos termos antes de descarregar; a instalação de cada pacote também exige a licença correspondente. Usar um SDK já instalado e autorizado ou solicitar autorização explícita. Nunca executar `yes | sdkmanager --licenses` autonomamente. Em Linux/macOS, indicar `ANDROID_HOME` ou `ANDROID_SDK_ROOT`. Não usar uma máquina de produção para gerar APKs.

Na raiz do repositório, verificar a configuração:

```sh
bash android/check.sh
# Em máquina já autorizada com Android SDK, sem chave de assinatura:
bash android/check.sh --compile
```

O controlo automático não gera APK debug nem cria a chave de debug do Android SDK. Se o proprietário decidir fazê-lo para um teste em dispositivo, esse APK nunca deve ser publicado. Sem as variáveis de assinatura, o bundle release é apenas um artefacto **não assinado** para validação de compilação; não é submetível. Confirma-se o APK e manifesto efetivos com as ferramentas do SDK, incluindo `apkanalyzer manifest target-sdk` (deve devolver 36), e `apksigner verify --print-certs` para APKs previamente assinados.

Para produzir um AAB assinado, o proprietário deve usar a chave de **upload** legítima e disponibilizá-la a um ambiente autorizado de compilação, de forma segura, fora do Git. O Gradle lê somente as variáveis de ambiente:

- `LUSORAE_UPLOAD_KEYSTORE` — caminho do ficheiro de keystore;
- `LUSORAE_UPLOAD_ALIAS`;
- `LUSORAE_UPLOAD_STORE_PASSWORD`;
- `LUSORAE_UPLOAD_KEY_PASSWORD`.

O build falha com configuração parcial. Nunca guardar estes valores em ficheiros de projeto, no histórico da shell, logs, PRs ou mensagens. Não gerar uma segunda chave sem uma decisão explícita sobre a identidade da aplicação. Na primeira versão real, confirmar `versionCode` e `versionName`; nas atualizações incrementar o código:

```sh
bash android/build.sh :app:bundleRelease -PversionCode=1 -PversionName=1.0.0
```

Bundle esperado: `android/app/build/outputs/bundle/release/app-release.aab`. A assinatura final distribuída pelo Google Play pode usar outra chave (Play App Signing); não confundir a impressão digital do certificado de upload com a do certificado que assina as aplicações instaladas.

## Digital Asset Links — condição de lançamento

A configuração Android inclui a declaração do domínio. A reciprocidade precisa de uma declaração real **no domínio** em:

`https://lusorae.pt/.well-known/assetlinks.json`

Quando o proprietário tiver a impressão digital SHA-256 do certificado de assinatura da app distribuída, a ferramenta gera uma proposta JSON local:

```sh
node android/assetlinks.mjs "$PLAY_APP_SIGNING_SHA256" > /tmp/lusorae-assetlinks.json
```

O valor provém da Play Console em Integridade da app / assinatura da app, **não** de uma chave inventada ou de debug. O JSON tem de estar acessível com HTTPS, estado 200, tipo `application/json` e sem redirecionamentos. Antes de publicar, confirmar exatamente a app, domínio e certificado. Não adicionar certificados de debug à origem de produção. Não publicar `/.well-known/assetlinks.json` a partir de uma amostra.

A beta privada atual está protegida por autenticação externa e o servidor não expõe arbitrariamente caminhos iniciados por ponto. Não se alteraram as regras existentes de Nginx/API neste trabalho. A entrega real da declaração exige aprovação do momento em que a associação deve ficar ativa e configuração restrita a este ficheiro, nunca uma exceção para a rede, API, autenticação ou dados privados. Não contornar o controlo de qualidade do TWA nem desativar a verificação de origem. O acesso privado e a indicação de indisponibilidade devem ser preservados até a plataforma estar preparada.

Em dispositivo Android, depois de publicar a declaração real:
```sh
adb shell pm verify-app-links --re-verify pt.lusorae.app
adb shell pm get-app-links pt.lusorae.app
```
Confirmar abertura do domínio, fallback seguro de outros sites, login/logout, recuperação, Deep Links, interações sociais, mensagens, uploads, chamadas, notificações, teclado, barras do sistema, predictive-back, rotação e acessibilidade. Testar no mínimo Android 16 (API 36) e um aparelho compatível antigo. Não atribuir classificação SSS nem afirmar publicação com base apenas na compilação.

## Estado

- Projeto Android/Gradle e controlos estáticos preparados; os controlos podem ser executados em CI com Node, Bash e Python, mesmo sem SDK.
- Gradle 8.13 e bundletool 1.18.3 obtidos de distribuições oficiais e com SHA-256 verificado. AAB, lint Android, manifesto final fundido, assinatura, instalação em dispositivo, Digital Asset Links e distribuição pela Play Store: **a validar**, dependem de SDK e acessos autorizados.
- Nenhuma alteração ao site, autenticação, DNS, VPS ou ambiente público.
- Não enviar para revisão Play Console até o proprietário confirmar identificação da conta, assinar as declarações relevantes e os bloqueios de lançamento estarem solucionados. A configuração, compilação e testes deste projeto não exigem adquirir serviços adicionais; se for necessário pagar registo ou outro serviço, não executar essa operação.

A validação profunda do AAB usa a distribuição oficial [bundletool 1.18.3](https://github.com/google/bundletool/releases/tag/1.18.3), SHA-256 publicado `a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29`. Disponibilizá-la através de `BUNDLETOOL_JAR`. CI só deve executar a compilação se já existir SDK instalado e licenciado; caso contrário, executar apenas os controlos estáticos.

## Fontes oficiais verificadas

- [Google Play: nível de API alvo](https://developer.android.com/google/play/requirements/target-sdk)
- [Chrome: Trusted Web Activity / Quick start](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start/)
- [Chrome: conceitos Android e chaves de assinatura](https://developer.chrome.com/docs/android/trusted-web-activity/android-for-web-devs)
- [Android Browser Helper 2.8.0, release de novembro de 2026](https://github.com/GoogleChrome/android-browser-helper/releases/tag/android-browser-helper-2.8.0)
- [Android: Digital Asset Links](https://developer.android.com/training/app-links/configure-assetlinks)
- [Android: comportamento Android 16](https://developer.android.com/about/versions/16/behavior-changes-16)
- [Android: sdkmanager e licenças de SDK](https://developer.android.com/tools/sdkmanager)
- [Android: AGP 8.11, suporte API 36](https://developer.android.com/build/releases/agp-8-11-0-release-notes)
- [Android: compatibilidade Gradle](https://developer.android.com/build/releases/about-agp)
- [Gradle: checksum da distribuição 8.13](https://services.gradle.org/distributions/gradle-8.13-bin.zip.sha256)
