# Lusorae — modelos de email e gestão dos contactos

## Estado operacional 27/12/2026, 20h00 (Portugal)

O titular adquiriu o plano Hostinger Starter Business Email; foi criada a caixa `geral@lusorae.pt` (1/1, 5 GB) e cinco aliases incluídos (5/5): `suporte@lusorae.pt`, `privacidade@lusorae.pt`, `denuncias@lusorae.pt`, `seguranca-infantil@lusorae.pt` e `autoridades@lusorae.pt`. São **seis endereços na mesma caixa**, não seis caixas independentes nem seis responsáveis. Não ativar catch-all/encaminhamentos amplos, importações, IA de correio, serviços comerciais ou webhooks sem finalidade e autorização. Resposta automática bilingue, texto simples, confirmação de receção sem prometer avaliação, resolução, prazo nem pedir segredos ou documentos, uma por destinatário em 24 h. A política do plano foi observada; a automatização não efetuou compras.

MX 5 `mx1.hostinger.com` e 10 `mx2.hostinger.com`, um SPF `v=spf1 include:_spf.mail.hostinger.com ~all`, três CNAME DKIM da Hostinger, DMARC `v=DMARC1; p=none` foram observados em DNS público após criação. DMARC está em monitorização, não rejeição; reforçar apenas após prova de alinhamento dos remetentes reais. SMTP 465 TLS 1.3, certificado validado e autenticação por credencial de aplicação revogável comprovados na VPS. Uma mensagem sintética de `suporte` para `geral` foi aceite e recebida por IMAP; não prova entrega em todos os fornecedores. A versão `35978a9` foi confirmada ativa, configuração SMTP guardada exclusivamente no servidor (root:root 0600), app interna 200, beta externa 401 e `methods.email=true`. Às 20h07 a mesma versão instalada correu numa instância temporária isolada, com SQLite descartável, loopback e SMTP real: registo HTTP 200, código recebido por IMAP, confirmação HTTP 200, email confirmado, recuperação com novo código HTTP 200, senha antiga recusada e nova entrada HTTP 200. A instância e dados sintéticos foram eliminados, porta de teste fechada e cópia temporária do segredo removida. A base de produção não foi alterada pelo ensaio. A resposta humana por finalidade e a entrega noutros fornecedores continuam por demonstrar. A configuração de contacto legal não remove estes gates.

## Catálogo operacional de modelos

| Modelo | Gatilho e regra | Estado |
|---|---|---|
| Confirmação de email | Novo registo ou alteração do contacto, código de 6 dígitos, 10 minutos, uso único. | Implementado; assunto sem código nesta revisão; SMS mantém código. |
| Boas-vindas | Primeiro registo com email confirmado; uma tentativa, sem marketing e sem dados sensíveis. | Implementado nesta revisão, teste sintético. |
| Recuperação de palavra-passe | Pedido válido, sem revelar existência de conta; código no corpo, nunca palavra-passe. | Implementado; assunto sem código nesta revisão. |
| Entrada por código | Só contacto verificado; prazo e limite de tentativas. | Implementado. |
| Nova entrada | Dispositivo novo, mensagem específica e instruções de segurança. | Implementado. |
| Palavra-passe alterada / recuperação concluída | Notificação ao contacto verificado, sem nova palavra-passe/código. | Implementado. |
| Pedido de alteração de email / email alterado | Avisar o contacto anterior verificado, não revelar o novo endereço. | Implementado. |
| MFA/passkeys adicionadas/removidas | Aviso idempotente para alterações de segurança críticas. | Auditar cobertura; não afirmar que está completo. |
| Confirmação de pedido de apoio, denúncia e recurso | Recibo sem divulgar prova ou identidade de vítima; estado na app, aviso de emergência. | Parcial; não enviar decisões sensíveis por email. |
| Direitos RGPD: receção, estado, prazo, conclusão | Informação mínima, ligação segura; revisão humana quando necessária. | A validar antes de envio real; sem dados da exportação por email. |
| Eliminação/desativação | Confirmação do pedido, distinção de estado, eventual validação por contacto seguro. | A validar. |
| Alterações materiais de termos/privacidade | Notificar versão, data e ação quando aplicável; não fingir aceitação. | A validar, aviso in-app já existente. |
| Conta inativa: aviso | Informação clara antes de eventual eliminação e escolha legítima de conservar conta. | A validar fluxo e base jurídica. |
| Preferências opcionais de atividade | Só opt-in, frequência limitada, sem conteúdo privado ou prévias de denúncia. | Parcial; cancelamento acessível em definições, não ativar campanhas. |
| Incidente de segurança | Informação factual e minimizada; enviar só com procedimento e autorização, quando aplicável. | Operacional/humano pendente. |

Não usar assuntos que exponham códigos, identidades privadas, denúncias, saúde ou conteúdo íntimo. Evitar tracking pixels, ligações externas, anexos desnecessários e imagens com dados pessoais. O utilizador recebe emails essenciais e transacionais conforme as proteções reais e preferências; comunicações opcionais exigem controlo distinto e cancelamento. Separar conteúdos legais/segurança e distinguir resposta automática de resposta humana. Não confundir contacto de segurança infantil com uma caixa apenas existente: é preciso designar responsável, processo e capacidade de resposta à Google. Não ativar lançamento ou afirmar conformidade sem essa evidência.

Fontes consultadas: [OWASP Forgot Password](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html), [Gmail — Regras de remetente](https://support.google.com/mail/answer/81126), [Postmark — catálogo de modelos transacionais](https://postmarkapp.com/transactional-email-templates), [Google Play — segurança infantil](https://support.google.com/googleplay/android-developer/answer/9878809). Os textos são originais e não recorrem a serviço Postmark nem contratam novos fornecedores.
