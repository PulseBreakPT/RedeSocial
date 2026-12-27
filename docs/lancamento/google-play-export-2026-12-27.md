# Declaração de exportação de software Google Play — análise preliminar

**27/12/2026, 19h15–19h24 | base técnica `eb70f21e01389623410cd9c926acf5aaa12126ab` | Estado: BLOQUEADO / requer determinação de aplicabilidade e validação.**

Não é classificação jurídica, parecer profissional, autorização de exportação, notificação ao BIS ou declaração assinada. A Play Console exige declaração explícita de cumprimento das leis de exportação dos EUA antes de criar a app; o formulário não permitiu guardar sem aceitar. Não assinalar a declaração nem carregar um candidato como forma de contornar o requisito.

## Inventário técnico verificado no código

| Componente | Evidência | Função |
|---|---|---|
| AAB Android | `android/app/build.gradle`, `android/app/src/main/AndroidManifest.xml`; Android Browser Helper 2.8.0, TWA para HTTPS lusorae.pt; API 36/min24. A CI verifica manifesto e arquivo AAB sem assinatura, sem bibliotecas nativas inesperadas. | Invólucro Android que utiliza o browser para executar a rede; não foram encontrados ficheiros de código Java/Kotlin próprios no módulo. Dependências transitivas e artefacto final devem ser confirmados, não se presume ausência absoluta de criptografia. |
| Aplicação web, conversa secreta | `core/secret.ts` usa WebCrypto: ECDH P-256, HKDF SHA-256, AES-GCM 256, IV de 12 bytes, dados autenticados; comparação de segurança SHA-512. | Confidencialidade de mensagens e anexos em conversas secretas, não apenas autenticação ou TLS. O cliente web usa primitivas normalizadas do browser; há lógica de protocolo da aplicação. Não concluir que o protocolo foi aprovado por uma entidade de normalização. |
| Ficheiros cifrados das conversas secretas | `core/secret.ts:lockFile/openFile` usa AES-GCM 256 e chaves próprias por ficheiro. | Confidencialidade, não apenas TLS. |
| Servidor | `server/services.ts` scrypt, assinatura e aleatoriedade; `core/auth.ts` SHA-256 e HMAC-SHA-1 para TOTP; `server/backup.ts` e `server/totpProtection.ts` AES-256-GCM; HTTPS confirmado. | Autenticação e integridade; cifragem de backups e segredos TOTP no servidor; distinguir o código entregue no AAB, código web e serviços que não são distribuídos no AAB. |

O produto é uma rede social e usa comunicações digitais. A gratuitidade, uso de bibliotecas abertas, alojamento europeu e inexistência de implementação nativa própria não constituem prova de exclusão dos controlos de exportação.

## Determinação de aplicabilidade

1. Delimitar o artigo/software efetivamente exportado via Play, versões, código e dependências; identificar origem e estatuto das dependências, destino e utilizadores autorizados. Distinguir AAB de JavaScript entregue pelo VPS e de componentes exclusivamente servidor.
2. Avaliar se o artigo está sujeito aos EAR, incluindo software estrangeiro, distribuição a partir dos EUA e eventual código-fonte publicamente disponível, pelas condições concretas de [EAR Part 734](https://www.bis.gov/regulations/ear/734) e [Part 742](https://www.bis.gov/regulations/ear/742).
3. Avaliar classificação da Categoria 5 Parte 2 e se a funcionalidade de confidencialidade/comunicações, incluindo eventual protocolo não normalizado, está abrangida. A classificação `5D992.c` de mercado de massas é uma hipótese de análise, não um resultado. Comparar critérios da Nota 3, escopo de distribuição e requisitos de [mercado de massas](https://www.bis.gov/learn-support/encryption-controls/mass-market).
4. Caso se aplique a exceção ENC ou outro fundamento, determinar a secção correta, classificação prévia/autoclassificação, registo e relatórios que se apliquem; [EAR Part 740](https://www.bis.gov/regulations/ear/740), [740.17(b)(1)](https://www.bis.gov/learn-support/encryption-controls/license-exception-enc-740.17-b-1). O procedimento depende do artigo e circunstâncias, não é uma obrigação universal de todos os websites. Não enviar relatórios nem contactar autoridades em nome do titular sem autorização específica.
5. Conservar evidência da determinação do responsável, fundamento, escopo, versão e eventual validação profissional. Rever com alteração de encriptação, dependência ou distribuição. Só depois confirmar as declarações na Console com o titular.

Fonte da obrigação na loja: [Google Play Export compliance](https://support.google.com/googleplay/android-developer/answer/113770). A Google explica que a disponibilização de software através dos seus servidores nos EUA pode desencadear exportação, mesmo para programadores fora dos EUA. As regras do BIS devem ser aplicadas segundo o texto atual e as condições reais do produto. Não inventar ECCN, CCATS, relatórios ou aprovações.
