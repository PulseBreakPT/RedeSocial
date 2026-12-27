# Google Play — Privacidade de ligações e pré-visualizações

**27/12/2026** · revisão técnica em cópia isolada do projeto, posterior ao dossier Data Safety. Não é declaração de cumprimento nem autorização de publicação.

## Risco e correção

O caminho normal de publicação podia pedir automaticamente informações de uma ligação externa. Um URL num rascunho, publicação privada, publicação agendada ou comunidade restrita não é uma autorização específica para o Lusorae contactar o destino. O caminho, query, fragmento ou credencial do URL podem conter informação sensível; mesmo uma ligação sem query pode revelar interesses, identidade ou dados no próprio caminho. O contacto automático também criava riscos de rastreamento e dependência de rede.

- O arranque normal de `server/app.ts` deixa de ligar o serviço de pré-visualização externo, independentemente do modo de produção ou desenvolvimento. O serviço injetado explicitamente em testes continua disponível. Não existe variável de ambiente que permita reativar silenciosamente a comunicação.
- O motor existente cria um cartão local com o domínio e URL clicável, mantendo a publicação e rascunho. Novas ligações deixam de obter título/descrição/data vindos do destino automaticamente. Cartões históricos não são reconsultados nem modificados nesta revisão.
- O utilizador continua a poder abrir a ligação voluntariamente. Isto é diferente de a rede social iniciar o contacto. Não afirmar que o browser, destinos escolhidos ou componentes de terceiros nunca recebem dados.
- Para eventual utilização autorizada futura, `server/services.ts` recusa destinos sem HTTPS/443, com credenciais, query ou fragmentos (mesmo vazios), antes de qualquer pedido. Volta a aplicar as verificações a todos os saltos de redirecionamento. Mantêm-se verificação DNS/IP privado e especial, limite de concorrência, tamanho, tempo e orçamento. A função fica desligada do arranque real; as defesas adicionais não autorizam a reativação.

## Data Safety e critérios de aceitação

A linha «Preview de links» do inventário Data Safety anterior representava o comportamento da base auditada, e não deve ser apresentada como fluxo ativo quando esta correção estiver integrada e testada. O URL continua a ser conteúdo fornecido pelo utilizador e guardado ou partilhado segundo a audiência. A abertura voluntária e a navegação no browser, incluindo páginas controladas pelo Lusorae, exigem análise separada. Verificar os tráfegos reais da versão Android assinada e da beta antes de alterar o formulário.

A correção remove esta transferência automática; não comprova cifra universal em trânsito, ausência de partilha ou ausência de dados pessoais em URLs. Rever caches e logs históricos de forma autorizada, sem apagar provas nem recolher URLs reais para testes.

**Reativação:** apenas após autorização explícita específica e avaliação de finalidade, dados e expectativas das pessoas; mecanismos de escolha/consentimento destacado quando necessário, identificação do destino e aviso prévio adequado; não fazer prefetch por defeito em rascunhos/privados. Avaliar também minimização do caminho, revisão dos destinos, logs/retentiva, políticas dos fornecedores, ameaças e declaração Google. Confirmar testes de DNS/SSRF/transportes/redirecionamentos e cenários de revogação. Não se presume que HTTPS ou remoção de query tornam qualquer URL desprovido de dados pessoais.

## Provas locais e fontes

O conjunto `server/previewPrivacy.test.ts` simula redirecionamentos sem rede, valida a política de destinos e testa publicações privadas e um rascunho num servidor SQLite descartável, com tentativas HTTP(S) instrumentadas para garantir que nenhum destino é contactado. A integração existente com serviço injetado é conservada. Nenhum destino real foi consultado pelos ensaios.

- [Google Play — Data safety](https://support.google.com/googleplay/android-developer/answer/10787469): disclosure dos dados e finalidades, transferências e ação iniciada pelo titular.
- [Google Play — User Data](https://support.google.com/googleplay/android-developer/answer/10144311): expectativas da pessoa, minimização, proteção dos dados e transparência.
- [OWASP — SSRF Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html): validação dos destinos, restrição do acesso aos destinos internos e controlo de redirecionamentos.
- [RGPD — arts. 5 e 25](https://eur-lex.europa.eu/eli/reg/2016/679): minimização, finalidade e proteção desde a conceção.

A supressão da comunicação é medida de engenharia e privacidade, não certificação jurídica. Sem custos adicionais.
