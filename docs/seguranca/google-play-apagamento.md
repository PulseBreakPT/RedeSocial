# Google Play — recurso web de apagamento de conta

Verificação técnica efetuada sobre a rede Lusorae (designação Largo ainda existente na interface). O nome definitivo na ficha da loja e os dados públicos do operador devem corresponder à aplicação real; não presumir cadastro na Play Console nem publicar/alterar anúncios da loja.

## Exigência publicada

- [Google Play — User Data](https://support.google.com/googleplay/android-developer/answer/10144311): aplicações que permitem criar contas têm de permitir pedir o apagamento na própria aplicação e fora dela, por recurso web indicado na Play Console; desativação temporária não basta. Dados conservados para motivos legítimos exigem informação clara.
- [Google Play — Understanding app account deletion requirements](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en): o recurso deve carregar sem erro, apresentar claramente a via de pedido e identificar aplicação ou operador; não pode exigir reinstalação da aplicação.
- Referências consultadas nesta revisão; a avaliação de aprovação, aplicabilidade exata e declarações da loja é da Google e do titular, não se presume.

## Implementação

URL a validar quando for autorizada a disponibilidade pública: **https://lusorae.pt/apagar-conta**. O conteúdo exige uma conta própria e autenticação legítima apenas para executar o pedido, não para ler as instruções. A página tem um formulário de apagamento direto, não apenas uma ligação para instalar ou abrir a app, e está disponível como rota do navegador, com identificação explícita Lusorae (Largo), indicação na ajuda, menu legal e botão na política de privacidade. O artefacto HTML próprio permite identificar o recurso mesmo sem JavaScript; o processo interativo requer navegador com JavaScript. A demonstração estática distingue os seus dados locais do serviço real.

O formulário chama a operação existente `/api/auth/deleteAccount` após sessão válida. A operação verifica no servidor o titular da sessão, nome de utilizador, prova atual de palavra-passe se aplicável, sessão recente e autenticação reforçada quando ativada. Não recebe ID de outra conta nem recolhe justificação, documentos ou dados pessoais novos. Não permite pedido destrutivo anónimo. A entrada a partir desta página tem destino fixo, preservado também na autenticação externa por estado OAuth vinculado; não permite redirecionamento arbitrário nem cria uma conta por engano no percurso de apagamento. A chave de acesso e a verificação em dois passos conservam os controlos normais. Os limites de origem/CSRF, IP e prova de conta existentes continuam a aplicar-se.

O apagamento confirmado retira o perfil, dados próprios abrangidos, credenciais, passkeys, sessões e códigos pendentes. Não é uma simples pausa. Há informação clara sobre exportação prévia, conservação necessária e mensagens recebidas por terceiros. A confirmação no navegador só aparece após resposta bem-sucedida do servidor. Não promete apagar cópias que terceiros já tenham recebido, nem validação integral de cópias externas/restauros. A prova de disponibilidade do contacto para quem perdeu acesso, segregação de exceções e conservação efetiva dependem também da operação real e de revisão jurídica.

## Testes e condições impeditivas

- Testes de rotas e formulário em navegador de teste, usando perfis fictícios (nunca dados/utilizadores de produção).
- Testes da API: visitante sem sessão não pode apagar; nome de outra conta ou prova inválida não apagam; confirmação própria válida elimina o perfil/credenciais sem atingir outra conta.
- Build deve gerar `apagar-conta.html` com título e origem canónica, e o servidor deve servir esse artefacto em GET sem exigir sessão da aplicação.
- **A beta continua privada.** O gate do proxy não é modificado por esta alteração e pode devolver 401 à URL pública. Não registar a URL como validada na Play Console antes de confirmar que o recurso carrega e permite o pedido a partir de navegador externo, sem gate impeditivo. Não abrir a rede nem um endpoint destrutivo anónimo para satisfazer a verificação.
- **Perda de acesso permanece um bloqueio de lançamento:** contactos oficiais de privacidade não validados e entrega SMTP/SMS não demonstrada no serviço real. A página não apresenta email inventado. Quando o contacto oficial estiver operacional, a página disponibiliza-o para verificação proporcional da identidade e pedido às pessoas sem acesso. Não pedir palavras-passe nem códigos via contacto externo.
- Revalidar a URL, o percurso real de autenticação, recuperação e o tratamento de pedidos com contas sintéticas autorizadas, inclui dados associados e reposição segura antes de declarar prontidão da loja. Nenhuma conta real é eliminada em ensaios.
- Antes de submissão, confirmar nome na ficha, política pública sem bloqueio, formulário Data Safety verdadeiro e evidência do tratamento de pedidos. Não efetuar compra, inscrição paga ou submissão por esta alteração.

## Via externa sem abertura da beta — confirmação operacional pendente

A Google admite explicitamente um email de suporte como via de início de pedido ([orientação oficial](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en)). A página autónoma `/informacao-publica/apagar-conta.html` põe em primeiro lugar o endereço de privacidade **apenas** se o contacto foi verificado segundo `CONTACT_PROOFS`. A caixa e o alias existentes e a configuração SMTP comprovada permitem preparar o canal, mas não comprovam que um responsável humano o acompanha. O build distingue de forma inequívoca `blocked-unverified-contact` de `email-contact-validated-in-source`; não verifica publicação, disponibilidade externa ou conformidade.

Passo humano necessário: o titular designa quem responde ao endereço de privacidade, confirma autorização para o divulgar e realiza um ensaio sintético de receção, resposta humana e encaminhamento até conclusão, sem remover dados reais. O ensaio deve usar uma caixa e conta fictícia autorizadas, nunca credenciais ou códigos partilhados com a equipa. Registar referência/data do ensaio (sem conteúdo pessoal) e apenas depois preencher a prova correspondente em `src/legal/dono.ts`, regenerar os textos versionados, validar os quatro artefactos e autorizar a sua disponibilização estática exata sem expor API, media ou beta.

Procedimento de tratamento:

1. Registar data, referência do pedido, identificador mínimo da conta e contacto de resposta; confirmar receção, sem confirmar publicamente que a conta existe. Não pedir palavras-passe, OTP, documentos ou dados sensíveis por email. Restringir acesso à caixa aos responsáveis designados.
2. Validar titularidade de forma proporcional. Um remetente, nome público ou imagem de perfil não basta. Reencaminhar para recuperação/autenticação legítima do serviço quando possível; o titular insere os códigos apenas no percurso oficial. A equipa não deve pedir que lhe revelem códigos nem iniciar sessão em nome do titular.
3. Se a recuperação não for possível, encaminhar para avaliação humana do responsável, usando apenas evidência necessária, independente e previamente associada à conta; não recusar automaticamente por falta de acesso à aplicação. Não se cria aqui um endpoint destrutivo anónimo ou um acesso administrativo que dispense autenticação. Este cenário continua a exigir procedimento verificado antes de lançamento.
4. O percurso autenticado existente elimina conta e dados abrangidos, revoga credenciais e conserva apenas exceções legítimas. Conferir o resultado, documentar exceções/retensões aplicáveis e responder ao próprio titular por canal seguro. Não declarar eliminação quando só se recebeu um email ou desativou uma conta. Não usar dados de produção em testes.
5. Conservar apenas a prova mínima necessária de tratamento e prazo aplicável; registar bloqueios e encaminhar pendências ao responsável. Validar em navegador externo que a página de informação carrega sem gate, que o endereço é destacado e que a rede continua privada. Não usar a URL como válida na Play Console enquanto o ciclo completo não estiver demonstrado.

O endereço validado não autoriza por si só publicação ou abertura da rede. Nenhuma mensagem, prova de identidade, declaração da loja ou alteração da VPS foi criada por este trabalho.
