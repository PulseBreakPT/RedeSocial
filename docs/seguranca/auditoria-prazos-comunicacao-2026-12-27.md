# Prazo de entrega de comunicações — 27/12/2026

A configuração antiga de SMTP não especificava limites de DNS, ligação, saudação e inatividade; o cliente Web Push não fornecia `timeout`, ficando sujeito à espera do transporte e fornecedor. Uma dependência lenta pode manter sockets, promessas e pedidos de autenticação ocupados; isto não prova que tenha ocorrido um incidente em produção.

## Controlo implementado

- SMTP: DNS 5 s; estabelecimento total 10 s; saudação 10 s; inatividade 15 s; fecho 2 s. Os parâmetros de URL legados não podem desativar, duplicar ou aumentar os limites; preservam-se credenciais, porta e configuração de TLS. Os logs SMTP de protocolo/debug ficam desligados. Nodemailer instalado suporta `signal` em `sendMail`; prazo total 20 s com cancelamento efetivo no transportador. Cancelamento não prova que a mensagem deixou de ser aceite: não introduzir repetição automática.
- Web Push: inatividade 8 s, prazo absoluto 12 s. O agente HTTPS é exclusivo por pedido e os seus sockets são destruídos na conclusão ou expiração; os pedidos concorrentes não são cancelados por uma falha noutro envio. Os HTTP 404/410 continuam a remover as subscrições inválidas; timeout/falha transitória não apaga subscrições nem causa repetição automática. TTL de 24 horas refere-se ao armazenamento do aviso no serviço de push, não ao prazo do pedido de rede.
- SMS: código legado usa `AbortSignal.timeout(10_000)` mas a presença de SID/token/remetente Twilio permite invocação potencialmente faturável. Não modificar o comportamento de SMS nesta revisão focada; o serviço só pode ser ativado quando autorizado e comprovadamente sem custos adicionais. A configuração efetiva no VPS e disponibilidade SMTP/SMS não foram validadas. Não contactar fornecedores nem enviar mensagens reais.

## Evidência e limites

Testes sintéticos sem rede verificam parâmetros SMTP, preservação das credenciais codificadas, sinal de cancelamento, limpeza dos agentes e prazo absoluto de promessas pendentes. Não comprovam entrega, latência externa, custo contratual nem ausência de duplicados após um envio que pode ter sido aceite. Os limites de tempo não substituem limites agregados de concorrência e quotas, que devem ser dimensionados e validados separadamente.

Fontes primárias consultadas: [Nodemailer SMTP transport](https://nodemailer.com/smtp.html), [Nodemailer error reference e abort](https://nodemailer.com/errors), [web-push — timeout e agent](https://github.com/web-push-libs/web-push/blob/master/README.md), [Node.js Agent.destroy](https://nodejs.org/api/http.html#agentdestroy). Não houve novas dependências, custos, operações sobre DNS, VPS ou fornecedores.
