# Lusorae para Android · candidato 0.1.7 (8)

O pacote `pt.lusorae.app` abre `https://lusorae.pt/entrar`. A beta privada exige autenticação HTTP antes do início de sessão na rede. Uma resposta 401 sem credenciais é esperada e, por si só, não identifica a causa de um encerramento Android. A página pública `https://lusorae.pt/` oferece uma ligação para entrar. A app só a usa na escolha explícita de um navegador alternativo.

## Arranque e recuperação

O Android apresenta o símbolo branco e azul sobre o mesmo fundo escuro da abertura web (API 31+); na janela nativa a marca e a palavra ficam ao centro e o indicador de espera discreto em baixo. A janela nativa é opaca e não transfere o ecrã de arranque ao navegador. A Lusorae não fornece ficheiros através de FileProvider. O seletor do Android Browser Helper 2.8.0 escolhe o navegador e o AndroidX Browser 1.10.0 abre a sessão TWA. O navegador mantém a verificação de Digital Asset Links. Sem sessão ou após 3,5 segundos de espera, há uma única tentativa de abrir um separador no mesmo navegador. Ao sair do primeiro plano, a app cancela a ligação pendente e ignora respostas tardias. Se o sistema avisar que a ligação ao serviço foi terminada ou recusada (`onBindingDied`/`onNullBinding`), a app liberta o pedido e usa imediatamente o separador de fallback já previsto, sem esperar os 3,5 segundos. O limite temporal permanece para navegadores que não devolvem qualquer aviso. Cada nova tentativa substitui a sessão TWA anterior para efeitos de recuperação; um callback atrasado não pode reabrir o erro depois de tentar novamente nem interferir com o separador normal de fallback. Uma falha genuína da sessão atual continua a poder ser registada durante a pausa ou recriação da janela. A recriação também preserva o instante monotónico da abertura, para manter o diagnóstico de retorno precoce sem reabrir a mesma página; um instante ausente ou incompatível não gera uma falha falsa.

Os códigos locais identificam a etapa, sem recolher endereços, mensagens, credenciais ou telemetria. `NO_BROWSER` significa que não foi encontrado um navegador elegível. `PROVIDER` indica erro na seleção. `LAUNCH_REJECTED` indica falha ao abrir o navegador. `EARLY_RETURN` indica um regresso em menos de 1,2 segundos, que também pode ser provocado pelo botão Voltar. `QUALITY_DAL`, `QUALITY_OFFLINE` e `QUALITY_HTTP` correspondem a avisos de associação, rede e página. A opção Tentar novamente apaga o último código antes da nova tentativa.

Para o teste interno, usar o mesmo certificado de upload das versões anteriores e manter a proteção normal do Play. No Galaxy A56, depois de autorização e disponibilidade no canal correto, atualizar a partir de 0.1.6, confirmar o código 8, testar arranque a frio, autenticação da beta com conta fictícia autorizada, Voltar, reabertura, rotação e recuperação sem rede. Confirmar a primeira página efetivamente visível. Em caso de fecho, recolher apenas a exceção de `pt.lusorae.app` e o respetivo bloco de causas sem dados privados. Os testes Robolectric simulam versões Android e respostas do navegador, não validam a interface da Samsung nem os servidores.

## Candidato agrupado 0.1.7 (8) — ainda não distribuído

A versão efetivamente disponível na Play continua independente deste candidato do Git. O incremento reúne as correções nativas de arranque [#289](https://github.com/PulseBreakPT/RedeSocial/pull/289), [#300](https://github.com/PulseBreakPT/RedeSocial/pull/300) e [#304](https://github.com/PulseBreakPT/RedeSocial/pull/304). A ferramenta de inspeção do aparelho [#294](https://github.com/PulseBreakPT/RedeSocial/pull/294) é apenas de teste, não entra no AAB. As alterações web não originam por si só outra versão Android.

**Notas PT-PT para revisão:**

> Melhorias na abertura da Lusorae: recuperação mais rápida quando o navegador falha e comportamento mais consistente ao rodar o ecrã.

**Evidência e delta técnico antes de qualquer distribuição:**

- Confirmar na Play Console todos os códigos anteriores e que o código 8 continua livre; `versionCode` não pode ser reutilizado depois de carregado. Obter o SHA do commit efetivamente compilado, o run e o SHA-256 do AAB segundo a CI e o inventário; confirmar `versionName` e `versionCode` no manifesto produzido, não só nas fontes.
- A linha de base **unsigned** do código 7 é [commit 5a62c41 / CI 52383604204](https://github.com/PulseBreakPT/RedeSocial/actions/runs/52383604204), SHA-256 `1b44b5729e8a7de7ad3446fd0e59559c2f601bbaf7e9ae26d602e00fb963f8c6`. Não representa necessariamente os bytes do bundle de upload assinado. A release a comparar operacionalmente é a efetivamente instalada, sem extrair dados privados.
- O diff do código nativo desde essa revisão altera o comportamento da atividade de abertura e os testes; não altera identificador, SDK, permissões, origens DAL, dependências diretas ou o esquema de assinatura. Reconfirmar o manifesto fundido e inventário da compilação real do código 8.
- Comparar dependências releaseRuntimeClasspath, referências e invocações criptográficas no DEX, presença de bibliotecas nativas e outros módulos/entradas detetados, com a auditoria anterior. Distinguir diferenças de ferramentas/dependências transitivas e código de aplicação; não concluir classificação jurídica pelo inventário técnico ou ausência de novos sites. A aplicação web e serviços disponíveis também são independentes da classificação do wrapper.
- Obter uma cópia privada do AAB original sem assinatura em SDK autorizado e verificar SHA-256/manifesto/inventário novamente no ficheiro real. A CI do repositório público não disponibiliza o binário para download. Não publicar artefactos, não reutilizar nome de uma versão para ocultar diferenças, não assinar ou fazer upload com prova incompleta.

**Aceitação em Android físico, ainda pendente:** testar atualização instalada via Play (código 7 para 8, mesmo pacote e certificados legítimos), abertura a frio, voltar e reabrir imediatamente e após espera, cancelamento e repetição deliberada, rotação/recriação durante abertura, perda/retorno de rede, aviso sem navegador elegível, TalkBack e tamanho ampliado de letra. Confirmar que não se abre uma segunda janela involuntariamente, que o diagnóstico verdadeiro se mantém e que uma sessão anterior não sobrepõe a tentativa atual. Não alterar a associação App Links, credenciais, proteções ou definições do aparelho para provocar um caso; simulações de callbacks e SDK 24/36/37 já são objeto de Robolectric. Validar o fluxo apenas em aparelho e conta fictícia autorizados, sem afetar outros utilizadores. Para cada cenário registar versão, API, resultado e diagnóstico minimizado, sem dados pessoais. Uma falha bloqueia a promoção. Não abrir outro canal de distribuição com base nesta validação.

Fontes: [versionamento Android](https://developer.android.com/studio/publish/versioning), [testes do App Bundle](https://developer.android.com/guide/app-bundle/test), [limites do Robolectric](https://developer.android.com/training/testing/local-tests/robolectric), [Play teste interno/fechado](https://support.google.com/googleplay/android-developer/answer/9845334), [notas da versão](https://support.google.com/googleplay/android-developer/answer/9859348) e [assinatura Android](https://developer.android.com/studio/publish/app-signing).

## Compilação reproduzível e assinatura

Requisitos: JDK 17 para o bundle e JDK 21 para os testes de Android 16 e 17 (JAVA_HOME_21_X64, ou JDK 21 para ambos), Android SDK com a plataforma 36 e Build Tools 36.0.0 (instalar com Android Studio/SDK Manager; não aceitar automaticamente licenças de terceiros). O script usa Gradle 8.13 e valida SHA-256 do ZIP oficial antes de executar; não instala o SDK. A descarga automática de SDK pelo Gradle também está desativada. O pacote de ferramentas Android exige aceitação dos termos antes de descarregar; a instalação de cada pacote também exige a licença correspondente. Usar um SDK já instalado e autorizado ou solicitar autorização explícita. Nunca executar `yes | sdkmanager --licenses` autonomamente. Em Linux/macOS, indicar `ANDROID_HOME` ou `ANDROID_SDK_ROOT`. Não usar uma máquina de produção para gerar APKs.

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

O build falha com configuração parcial. Nunca guardar estes valores em ficheiros de projeto, no histórico da shell, logs, PRs ou mensagens. Não gerar uma segunda chave sem uma decisão explícita sobre a identidade da aplicação. Em cada versão, confirmar `versionCode` e `versionName`; nas atualizações incrementar o código:

```sh
bash android/build.sh :app:bundleRelease
```

Bundle esperado: `android/app/build/outputs/bundle/release/app-release.aab`. A assinatura final distribuída pelo Google Play pode usar outra chave (Play App Signing); não confundir a impressão digital do certificado de upload com a do certificado que assina as aplicações instaladas.

### Validação do conteúdo após assinatura, sem distribuição

Não publicar um AAB (nem em artefactos públicos de CI) enquanto a classificação de exportação e restantes condições estiverem pendentes. Preparar e validar localmente o original sem assinatura em ambiente Android SDK autorizado. Registar o commit e SHA-256 reais; se não existir uma cópia local do AAB auditado, recompilar e repetir a auditoria do ficheiro efetivo. A mera coincidência do commit não garante um SHA idêntico.

A opção de menor exposição é assinar uma **cópia** desse original, fora do repositório, com o `jarsigner` do JDK ([documentação Android](https://developer.android.com/tools/bundletool)). Conservar o original intacto. A chave exclusiva de upload deve pertencer ao titular e ter recuperação comprovada: cópia cifrada num destino independente e controlado pelo titular, acesso autenticado e validação de leitura do certificado. Não guardar a chave no VPS web, em artefactos públicos, em chats ou no Git. Não reutilizar chaves de outras aplicações ou gerar chaves reais antes de validar a custódia. A [Google documenta a recuperação da chave de upload](https://developer.android.com/studio/publish/app-signing#reset_upload_key); esta é independente das chaves dos APK distribuídos.

Depois da assinatura, comparar os dois ficheiros com o SHA-256 **registado antes da assinatura**:

```sh
python3 android/verify_signed_payload.py original.aab assinado.aab \
  --expected-unsigned-sha256 "$SHA_ORIGINAL_VALIDADO"
```

O verificador só admite adições de metadados JAR de um assinante e exige identidade do conteúdo de todas as entradas originais. Foi intencionalmente limitado ao formato em que o original não contém um manifesto de assinatura; se recusar outro formato, investigar em vez de relaxar automaticamente. Não valida a assinatura criptográfica, o certificado ou a conformidade legal. As fixtures de CI usam metadados de assinatura fictícios, nunca as chaves de upload ou Play.

Separadamente, em JDK autorizado, executar `jarsigner -verify -strict -keystore <keystore-autorizado> assinado.aab <alias-de-upload>` (substituir os dois marcadores por valores privados; senha introduzida no prompt local e nunca nos argumentos/logs). A [documentação JDK](https://docs.oracle.com/en/java/javase/18/docs/specs/man/jarsigner.html) explica a verificação de cada entrada e do alias. Exigir código de saída zero, ausência de entradas não assinadas e confirmação independente do certificado. Repetir `bundletool validate` e `dump manifest` com o JAR oficial de hash verificado, sem usar o gate de arquivo unsigned no ficheiro assinado. Registar SHA-256 do candidato, certificado público, resultado dos testes e confirmar novamente a classificação se o conteúdo ou as funcionalidades web mudarem. Não distribuir nem efetuar upload apenas com base no resultado desta comparação.

## Digital Asset Links — condição de lançamento

A configuração Android inclui a declaração do domínio. A reciprocidade precisa de uma declaração real **no domínio** em:

`https://lusorae.pt/.well-known/assetlinks.json`

### Certificados oficiais, incluindo Android 17 e futuras rotações

Na secção App signing key da Play Console, selecionar **a aplicação correta** (`pt.lusorae.app` quando confirmada) e copiar os SHA-256 dos certificados que o Google indica para os APK distribuídos. Não copiar o certificado de upload, o certificado debug ou chaves de testes internos. A impressão digital é pública; a chave privada, passwords e keystore nunca entram neste ficheiro.

A [documentação atual de Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756) explica que o modo de assinatura híbrida resistente a computação quântica pode usar três certificados: clássico para Android ≤16, outro clássico para Android ≥17 e o certificado pós-quântico para Android ≥17. Nas novas apps a Google indica essa modalidade como predefinida. Confirmar sempre a configuração e as impressões **reais desta aplicação**, não assumir três certificados se ela usar outro esquema de assinatura. A aplicação continua a visar API 36; a distribuição por versões Android e a assinatura são questões separadas.

Quando os valores oficiais estiverem disponíveis, gerar uma proposta nova fora do repositório, com todos os certificados de assinatura aplicáveis:

```sh
candidate=$(mktemp)
# Nesta modalidade, apenas se a Play Console indicar os três certificados:
node android/assetlinks.mjs --play-app-signing "$PLAY_PRE17_SHA256" "$PLAY_17_CLASSICAL_SHA256" "$PLAY_17_PQC_SHA256" > "$candidate" || { rm -f "$candidate"; exit 1; }
```

Para uma aplicação com apenas um certificado, fornecer só esse SHA-256 oficial, após `--play-app-signing`. A ferramenta aceita uma ou várias impressões válidas, normaliza maiúsculas, remove duplicados e emite uma declaração DAL única e ordenada para revisão. Qualquer entrada inválida bloqueia o resultado completo; nunca escreve automaticamente no domínio. O argumento explícito sinaliza a origem declarada pelo operador, não constitui prova de autenticidade: uma sequência hexadecimal válida, isoladamente, não distingue certificados de produção, debug ou upload. A origem tem de ser conferida na consola e na app instalada.

Numa rotação legítima, confirmar os certificados novos e quais os anteriores que ainda assinam instalações suportadas. Preparar e testar a declaração com a união estritamente necessária antes da transição e voltar a validar em aparelhos de cada geração (Android ≤16, Android ≥17, utilizadores atualizados). Retirar uma impressão apenas com confirmação de que deixou de ser válida/necessária, ou imediatamente em caso de comprometimento confirmado, segundo plano de incidentes e orientação da Google. Não eliminar a antiga por rotina nem manter certificados revogados indiscriminadamente. A troca da chave de upload, por si só, não altera os certificados dos APK entregues. A Google documenta também diferenças de imposição da rotação nas versões 7–12, 13–16 e 17+; não aplicar uma regra única a todas.

### Validação do ficheiro após publicação autorizada

A associação exige HTTPS, estado **200**, conteúdo JSON, acesso sem autenticação e sem redirecionamentos no endereço exato. Depois de publicar o ficheiro autorizado, repetir a verificação independente com as mesmas impressões oficiais (nunca executar com valores de exemplo):

```sh
node android/verify-assetlinks.mjs --play-app-signing "$PLAY_PRE17_SHA256" "$PLAY_17_CLASSICAL_SHA256" "$PLAY_17_PQC_SHA256"
```

O verificador efetua uma única leitura HTTPS, sem credenciais ou redirecionamentos; rejeita tipos de dados, tamanho, cabeçalhos, relações, pacote e certificados inesperados. Aceita apenas a declaração gerada e revista, exceto espaços de formatação; rejeita propriedades JSON repetidas. A CI usa exclusivamente respostas sintéticas, sem aceder ao domínio nem ativar a associação. O resultado HTTP não prova a origem dos certificados indicados nem a verificação no dispositivo.

Confirmar a associação exata do pacote, o conjunto esperado de certificados oficiais e a ausência de declarações não autorizadas. Não publicar `/.well-known/assetlinks.json` a partir de uma amostra.

A beta privada atual está protegida por autenticação externa e o servidor não expõe arbitrariamente caminhos iniciados por ponto. Não se alteraram as regras existentes de Nginx/API neste trabalho. A entrega real da declaração exige aprovação do momento em que a associação deve ficar ativa e configuração restrita a este ficheiro, nunca uma exceção para a rede, API, autenticação ou dados privados. Não contornar o controlo de qualidade do TWA nem desativar a verificação de origem. O acesso privado e a indicação de indisponibilidade devem ser preservados até a plataforma estar preparada.

Em dispositivo Android, depois de publicar a declaração real:
```sh
adb shell pm verify-app-links --re-verify pt.lusorae.app
adb shell pm get-app-links pt.lusorae.app
```
Confirmar abertura do domínio, fallback seguro de outros sites, login/logout, recuperação, Deep Links, interações sociais, mensagens, uploads, chamadas, notificações, teclado, barras do sistema, predictive-back, rotação e acessibilidade. Testar no mínimo Android 16 (API 36), Android 17 (API 37) e um aparelho compatível antigo, se disponíveis, incluindo a associação com as assinaturas distribuídas pelo Google Play. Não atribuir classificação SSS nem afirmar publicação com base apenas na compilação.

## Gate de artefacto efetivamente compilado

O manifesto de source não garante o manifesto fundido: Gradle pode incorporar permissões, componentes e intent-filters de bibliotecas. O ensaio estático `bash android/check.sh` inclui agora testes sintéticos do verificador `verify_bundle.py`, sem rede, JDK, SDK, chave ou conta. São também executáveis isoladamente, a partir de `android/`, com `python3 -B -m unittest -v test_verify_bundle`.

Quando o SDK já autorizado está disponível, `bash android/check.sh --compile` verifica o AAB de ensaio (ZIP íntegro, manifesto base, sem assinatura, sem bibliotecas nativas inesperadas). O wrapper não declara NDK; se um .so surgir, o gate impede avançar até revisão e prova de alinhamento de páginas 16 KB. Esta condição não valida toda a compatibilidade num dispositivo.

Se `BUNDLETOOL_JAR` estiver disponível, o script copia os bytes para pasta temporária, verifica a impressão SHA-256 oficial da versão fixada **antes** de executar e valida/dump do manifesto fundido. O verificador recusa permissões inesperadas, inclusive variantes SDK; permite somente INTERNET e a permissão própria AndroidX de assinatura, se declarada corretamente. Confirma launcher exportado único com ligação App Links canónica HTTPS, componentes privados (sem atalhos/fallback WebView), ausência de partilha por FileProvider e a inexistência de origem adicional. Prova que a configuração de release não declara debug, backup ou cleartext e não aceita alterações silenciosas de configuração de rede. Os controlos falham também com Python otimizado (não dependem de `assert`). Sem bundletool autorizado, a compilação não pode ser reportada como validação profunda; o script indica a limitação.

Depois de obter um bundle assinado e uma instalação de ensaio separadamente autorizados, confirmar:
- App Links com navegador limpo e dispositivo Android 7, versões 12–16 e Android 17 se for suportado, incluindo links canónicos para publicações autorizadas, sessões sem acesso, explicit intents para host/scheme/porta externos em ambiente controlado, retorno ao Início e links HTTP no browser. A verificação DAL real continua requisito; não usar flags de bypass.
- Links abertos voluntariamente para terceiros: browser/Custom Tabs com indicação de origem, nunca integrá-los como origens confiáveis. Testar fallback quando não existe provider TWA elegível, tecla voltar, rotação e reentrada após alteração do browser.
- Modos offline/perda de ligação e retomada: não recuperar sessão antiga, não apresentar dados privados em cache nem considerar envio confirmado antes da resposta; observar mensagens reais. Não alegar que a app funciona sem ligação se só carrega o shell.
- Autorizações web de câmara, microfone, notificações, localização e seleção de ficheiros; testar negação/revogação e não conceder permissões Android adicionais para contornar os limites do browser.
- Rever logs locais do Browser Helper e browser com URLs sintéticos: upstream 2.8.0 valida origens de lançamento e grants de conteúdo, mas o código de diagnóstico pode escrever URLs aceites no logcat; não presumir logs livres de informação pessoal, não introduzir URLs de produção nos ensaios. Estudar redução de logs em revisão futura se se provar necessária.
- O Play gera APKs a partir do bundle; confirmar as permissões e componentes do artefacto efetivamente gerado, e instalar/testar em dispositivos reais/emuladores autorizados. Não criar automaticamente chaves debug/upload ou divulgar certificados.

Fontes: [manifest merging](https://developer.android.com/build/manage-manifests), [bundletool](https://developer.android.com/tools/bundletool), [16 KB](https://developer.android.com/guide/practices/page-sizes), [App Links](https://developer.android.com/training/app-links/verify-applinks), [Trusted Web Activities](https://developer.android.com/develop/ui/views/layout/webapps/trusted-web-activities), [ABH 2.8.0](https://github.com/GoogleChrome/android-browser-helper/releases/tag/android-browser-helper-2.8.0) e o respetivo [LauncherActivity da versão fixada](https://github.com/GoogleChrome/android-browser-helper/blob/android-browser-helper-2.8.0/androidbrowserhelper/src/main/java/com/google/androidbrowserhelper/trusted/LauncherActivity.java). O SHA do jar bundletool 1.18.3 foi confirmado em 27/12/2026 no [metadado oficial do release](https://api.github.com/repos/google/bundletool/releases/tags/1.18.3).

A validação profunda do AAB usa a distribuição oficial [bundletool 1.18.3](https://github.com/google/bundletool/releases/tag/1.18.3), SHA-256 publicado `a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29`. Disponibilizá-la através de `BUNDLETOOL_JAR`. CI só deve executar a compilação se já existir SDK instalado e licenciado; caso contrário, executar apenas os controlos estáticos.

## Fontes oficiais verificadas

- [Google Play: nível de API alvo](https://developer.android.com/google/play/requirements/target-sdk)
- [Chrome: Trusted Web Activity / Quick start](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start/)
- [Chrome: conceitos Android e chaves de assinatura](https://developer.chrome.com/docs/android/trusted-web-activity/android-for-web-devs)
- [Android Browser Helper 2.8.0, release de novembro de 2026](https://github.com/GoogleChrome/android-browser-helper/releases/tag/android-browser-helper-2.8.0)
- [Google Play: Play App Signing, híbrido e rotação](https://support.google.com/googleplay/android-developer/answer/9842756)
- [Android: Digital Asset Links e múltiplas impressões](https://developer.android.com/training/app-links/configure-assetlinks)
- [Google DAL: requisitos HTTP e HTTPS](https://developers.google.com/digital-asset-links/v1/create-statement)
- [Android: comportamento Android 16](https://developer.android.com/about/versions/16/behavior-changes-16)
- [Android: sdkmanager e licenças de SDK](https://developer.android.com/tools/sdkmanager)
- [Android: AGP 8.11, suporte API 36](https://developer.android.com/build/releases/agp-8-11-0-release-notes)
- [Android: compatibilidade Gradle](https://developer.android.com/build/releases/about-agp)
- [Gradle: checksum da distribuição 8.13](https://services.gradle.org/distributions/gradle-8.13-bin.zip.sha256)

**Compilação CI e dependências transitivas.** O diagnóstico real do run CI 52132722874 confirmou `androidx.profileinstaller.ProfileInstallReceiver`, exportado, protegido por `android.permission.DUMP`, com quatro filtros. A [referência AndroidX](https://developer.android.com/reference/androidx/profileinstaller/ProfileInstallReceiver) documenta a finalidade exclusivamente instrumental deste receiver. Como a app não inclui processos de benchmark em produção, retira-se apenas o receiver pelo [manifest merger](https://developer.android.com/build/manage-manifests); o inicializador automático de perfis não é removido. A lint anterior (run 52132315187) assinalou `MissingClass` na própria declaração de remoção, que não deve existir no manifesto final. A [exceção XML de lint](https://developer.android.com/studio/write/lint) é estritamente limitada a este elemento marcado `tools:node="remove"`, sem desativar verificações de outras classes ou o gate do AAB. O gate mantém a rejeição do receiver, exportado ou não, se a fusão não o retirar. A mensagem de diagnóstico imprime apenas tipo, classe, exported, permission e número de filtros (identificadores validados, sem metadata, URLs ou credenciais). Confirmar o novo AAB real em CI e posteriormente o arranque num aparelho; não é uma aprovação de publicação.

### Smoke em dispositivo Android descartável (pendente de execução)

O AAB unsigned validado em CI não comprova instalação/arranque. Em 27-12-2026 a máquina de auditoria não tinha `adb`, `emulator`, SDK nem KVM. A lista [GitHub runner Ubuntu 24.04](https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md) inclui SDK e platform-tools, mas não garante emulador/imagem de sistema. Não instalar imagens, aceitar licenças novas, abrir beta ou ativar serviço pago. Os [runners standard de repositórios públicos](https://docs.github.com/en/actions/concepts/billing-and-usage) são gratuitos; isso não estende a autorização a runners maiores, armazenamentos ou repos privados. Sem workflow novo até a disponibilidade real ser confirmada.

1. Confirmar `adb`, `emulator`, AVD/imagem já existente e aceleração (`emulator -accel-check`; em Linux `/dev/kvm`). Se faltar algo, classificar BLOQUEADO e não simular sucesso. Consultar [emulator CLI](https://developer.android.com/studio/run/emulator-commandline) e [ADB](https://developer.android.com/tools/adb).
2. Usar imagem AOSP não certificada, emulador dedicado sem contas, dados reais, Play Store ou Google Play Services, sem outro aparelho ADB associado. Arrancar o AVD **descartável** existente por `emulator -avd NOME_DO_AVD_DESCARTAVEL -no-snapshot -no-audio -no-window` e esperar `adb shell getprop sys.boot_completed` = `1`. Não limpar AVD real. Isolar a rede do emulador ao nível do host antes da execução; não assumir isolamento apenas por modo de avião. A confirmação de isolamento e da imagem não certificada continua humana; o script rejeita imagens com Play Store ou Google Play Services.
3. Usar AAB release unsigned local, bundletool 1.18.3 já disponível e com SHA fixado no gate. `bash android/smoke-device.sh --check-only` valida ferramentas; com a rede controlada e AVD acima, executar:

   ```sh
   LUSORAE_ISOLATED_EMULATOR=1 LUSORAE_UNCERTIFIED_OFFLINE_EMULATOR=1 bash android/smoke-device.sh emulator-5554 \
     /caminho/app-release.aab /caminho/bundletool-all-1.18.3.jar
   ```

   O script cria APK universal por [bundletool](https://developer.android.com/tools/bundletool) assinado por chave sintética efémera, nunca pela chave de upload. Não guardar APK, passwords, chave, logs ou capturas em artefactos/commits; limpeza por trap e desinstalação apenas da app que o teste instalou. O processo não usa DAL de produção nem credenciais. A instalação e despacho MAIN são evidências limitadas; o script verifica crash Java identificável na janela observada, não todas as falhas nativas ou tardias.
4. Repetir manualmente em API 24 (mínima), API 31+ (App Links) e API 36 (alvo) se imagens já estiverem disponíveis. Inspecionar ecrã inicial, fallback com browser compatível ou aviso sem browser, barras do sistema, voltar, rotação, erros offline e reabertura. No ensaio offline, testar apenas que o lançamento não contorna a falta de rede nem o gate. Reservar o teste funcional online para a versão legítima assinada depois de confirmado o registo do pacote. Testar `VIEW` HTTPS canónico com `adb shell am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d https://lusorae.pt/entrar` **sem forçar pacote**, confirmando que uma chave sintética não recebe automaticamente verificação de domínio. Não manipular estado App Links, não publicar fingerprint sintético nem desativar proteção de beta. Link externo não deve resolver para o wrapper. Sem acesso autorizado, verificar apenas resposta anónima (gate 401) e fallback, nunca entrar com conta real. O browser mostra estado offline/401 quando aplicável; isto não é teste funcional da rede social.
5. Encerrar o emulador descartável sem salvar snapshot. Reportar API e browser, commit, resultado instalação/arranque/manual, limitações, sem publicar logs integrais. A assinatura real, Digital Asset Links, experiência TWA verificada e teste Play permanecem independentes.

O script está preparado, mas não foi efetivamente executado num Android nesta ronda. `--check-only` devolveu BLOQUEADO por ausência de ADB; sintaxe Bash validada. Nenhuma compra, instalação ou alteração de workflow.

Antes do ensaio em emulador, o script volta a validar o AAB e a extrair o manifesto efetivamente fundido com o bundletool de hash fixado, antes de criar a chave efémera ou instalar. A arquitetura atual tem apenas o módulo base; módulos adicionais e caminhos ZIP não normalizados são recusados para revisão. Não confundir o ensaio de arranque parcial com um teste funcional da TWA, nem instalar artefactos de origem não comprovada.

### Registo de programador Android e preservação do identificador

A [documentação atual](https://developer.android.com/developer-verification) distingue verificação de identidade e registo do identificador. A [guia Play de março de 2026](https://developer.android.com/developer-verification/guides/pdf-guides/pdc-guide.pdf), p. 26, explica que um pacote novo ainda desconhecido é registado na criação da app. Um pacote previamente observado num dispositivo certificado pode exigir prova da chave privada que o assinou. Por isso, não instalar APKs de ensaio assinados com chave efémera em aparelhos certificados nem distribuir esse pacote fora do ambiente AOSP isolado. O script recusa imagens com Google Play/Play Services e exige confirmação do operador sobre a imagem e isolamento; não prova por si a certificação nem a ausência de rede.

Em instalações Play reais, confirmar primeiro o estatuto do pacote proposto `pt.lusorae.app` na Play Console existente e a assinatura distribuída. Se houver conflito, investigar titularidade legítima e escolher solução autorizada antes da primeira distribuição. Nunca usar a chave efémera para provar titularidade ou lançar a app; nenhuma chave real deve entrar no Git ou nos logs. Registo do pacote não equivale a revisão, aprovação ou autorização para distribuição.

### Evidência de instalação Play num aparelho autorizado (Android 12+)

Sem instalar, abrir, limpar, extrair APKs, consultar logs ou alterar as associações do aparelho, o verificador local lê apenas o estado do ADB explicitamente selecionado, API, `versionCode`, instalador, certificados e estado App Links reportados pelo Android. Executar só num computador e aparelho autorizado; usar exclusivamente os SHA-256 oficiais de assinatura de distribuição, não a chave de upload.

```sh
python3 -B android/verify_installed.py --authorized-device --device "$ADB_DEVICE" \
  --version-code "$EXPECTED_PLAY_VERSION_CODE" --play-app-signing "$PLAY_PRE17_SHA256" "$PLAY_17_CLASSICAL_SHA256" "$PLAY_17_PQC_SHA256"
```

Os valores acima devem corresponder à versão oficial que se pretende testar, incluindo somente os certificados efetivamente configurados. O verificador exige o instalador Play Store reportado, a versão exata, certificados reportados pertencentes ao conjunto esperado, o domínio `verified` (não `approved` por alteração manual) e abertura de links permitida para o utilizador atual. Não imprime identificadores do dispositivo, IDs de utilizador, saída ADB em bruto ou impressões. É uma prova de estado do aparelho, não uma verificação criptográfica independente via `apksigner`, nem prova que o arranque, autenticação ou TWA funcionam. Em Android 7–11 a consulta estruturada não está disponível: seguir a validação manual. O programa não força revalidação ou permissões.

A CI usa somente respostas fictícias e verifica que o código executa quatro consultas read-only ao pacote exato. Verificar também, num aparelho autorizado, o procedimento funcional descrito acima. Referências: [ADB](https://developer.android.com/tools/adb), [App Links](https://developer.android.com/training/app-links/verify-applinks), [apksigner](https://developer.android.com/tools/apksigner).
