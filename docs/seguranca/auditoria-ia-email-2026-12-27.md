# Auditoria de saída de dados para IA e email — 27/12/2026

## IA: dados públicos não são automaticamente próprios para transmissão

**Antes:** a ajuda de tradução podia enviar texto integral de uma publicação elegível para a Anthropic, mesmo quando o pedido vinha de outro utilizador. Os filtros de sensibilidade, bloqueio, idade e audiência eram úteis mas não podiam comprovar que um texto público não incluía contacto, morada ou dados pessoais de outras pessoas. O adaptador também estabelecia 8.000 tokens de saída, uma tentativa adicional e fallback para outro modelo, independentemente do limite menor pedido pela operação. A presença de chave/modelo ativava automaticamente o adaptador. Não foi apurado que a credencial estivesse configurada em produção ou que tivesse havido transmissões/faturação reais.

**Correção:** o adaptador externo não instancia o SDK e a configuração legada não autoriza chamadas. A lógica central de ajudas nunca envia texto a um fornecedor, mesmo que seja introduzido um adaptador sintético numa instância de teste. A tradução utiliza apenas as APIs de tradução do próprio navegador quando disponíveis; sem elas, aparece uma indisponibilidade explícita. Os resumos, respostas sugeridas e melhorias de escrita locais continuam a funcionar. Não foram efetuadas chamadas reais de IA nem criados recursos faturáveis. O histórico da integração e o identificador do fornecedor permanecem na documentação. A dependência SDK histórica ainda pode constar do manifesto até limpeza coordenada e validada; a sua presença não cria uma chamada.

**Invariantes:** texto livre nunca é exportado por estas ajudas, incluindo publicações próprias e alheias, dados de terceiros, conversas, comentários, rascunhos, fontes e pesquisas. Permissões locais continuam obrigatórias para ler uma publicação/conversa; a indisponibilidade de tradução não retira essas proteções. Não é uma garantia sobre outros serviços externos, o funcionamento interno do navegador, dados já transmitidos no passado ou a existência de contratos. A eventual introdução de novo modelo exige autorização específica, garantia de custo zero, inventário de fornecedor, avaliação do tratamento e transferência, critérios de consentimento/base jurídica quando aplicável, limites por pedido e por intervalo, ausência de fallback não autorizado e regressões adversariais.

## Email e phishing

Consulta DNS público por DoH com validação HTTPS, em 27/12/2026: `lusorae.pt` respondeu NOERROR sem MX; TXT SPF `v=spf1 ~all`; `_dmarc.lusorae.pt` publicou `v=DMARC1; p=none; sp=none`. A consulta DNS direta deste ambiente estava indisponível e foi substituída pela resolução pública via HTTPS. Estas observações são públicas, não provam o conteúdo de qualquer caixa de correio nem a configuração de SMTP.

- O SPF provisório sinaliza softfail e DMARC `p=none` não pede bloqueio de mensagens que falhem alinhamento; `sp=none` não impõe proteção de subdomínios. O registo publicado não inclui destino de relatórios agregados. Não equivale a proteção anti-spoofing forte, nem prova autenticação de email entregue.
- A ausência de MX não é prova de impossibilidade absoluta de entrega SMTP (existem regras de fallback DNS), mas **não há caixa de correio, SMTP operacional ou remetentes oficiais validados** na informação de alojamento disponível. Não anunciar endereços de suporte/autoridades, não enviar emails de teste a terceiros e não ativar serviços pagos.
- Antes de elevar SPF/DMARC: inventário dos remetentes reais e sistemas legados; validar alinhamento SPF e DKIM para cada fonte; definir destino de relatórios sob controlo e tratamento dos dados; receber e analisar amostras e testar envios reais apenas com autorização. Avançar para quarentena/rejeição conforme a evidência; não alterar MX, SPF, DKIM nem DMARC existentes nesta auditoria. Para domínio comprovadamente sem envio, estudar políticas de rejeição e null MX apenas após confirmar inexistência de dependências antigas.
- Para mensagens de segurança futuras, encaminhar o utilizador a partir do site oficial, nunca perguntar palavra-passe/código por email, validar URL de recuperação e domínio canónico, conservar alertas in-app e regra de uso único. Denúncias de phishing devem manter a análise contextual e não confundir um domínio de nome parecido com prova de fraude.

## Fontes primárias consultadas

- [RGPD (UE) 2016/679, arts. 5.º e 25.º](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng): limitação de finalidade, minimização de dados, proteção desde a conceção.
- [OWASP GenAI — Sensitive Information Disclosure](https://genai.owasp.org/llm2026/llm022026-sensitive-information-disclosure/): tratamento de contexto e risco de divulgação por tradução/resumo.
- [RFC 9989 (maio 2026), DMARC](https://www.rfc-editor.org/rfc/rfc9989): a política DNS e o alinhamento de identidade são diferentes de validação de receção ou existência de caixa de correio.

Validação funcional: regressões em `server/server.test.ts`, `server/aiSecurity.test.ts`, `src/lib/translate.test.ts`. Testes inteiramente sintéticos; sem acesso a correio, credenciais, fornecedores ou DNS privado. Sem alterações DNS nem compras.
