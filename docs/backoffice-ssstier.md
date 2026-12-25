# Backoffice do Largo · integração dos nove pontos

## Âmbito

Área independente em `/administracao`, com 39 secções navegáveis (a ficha de uma conta é uma subvista da área de contas); os espaços sociais normais permanecem separados. O painel está disponível em modo de demonstração e através da API de servidor. A demonstração é local, com dados fictícios; não prova operação multiutilizador ou conformidade de produção.

| Ponto | Implementação |
|---|---|
| 1 — Operações e equipa | Dashboard com período anterior, alertas objetivos, tarefas persistentes, responsáveis, prazos, notas, equipa, cargos e convites com aceitação. |
| 2 — Contas | Pesquisa exata por ID/nome, paginação, ficha, avisos, casos, revisões de identidade/recuperação, prevenção de abuso, permissões especializadas para menores, exportação administrativa justificada. |
| 3 — Moderação | Filas por tipo, pesquisa/paginação, fase, responsável, gravidade, prazo, contexto voluntariamente denunciado, sanções, segunda revisão, recurso, restauro aplicável, orientações versionadas e controlo de tendências públicas associado a denúncia decidida. |
| 4 — Suporte/segurança/infraestrutura | Pedidos do titular, tickets, privacidade, segurança, incidentes, estado real do servidor, desempenho, cópias cifradas quando configuradas, parâmetros versionados, experiência voluntária, comunicação, métricas e manuais. |
| 5 — Hierarquia | Superadministração nativa, cargos predefinidos e personalizados, permissões independentes, convites, controlo no servidor e revogação das sessões. |
| 6 — Ciclo de caso | Triagem → investigação → informação/revisão → decisão → recurso/reabertura; cronologia e distinção entre denúncia e decisão. |
| 7 — Ações | Ações contextuais, pesquisa global, filtros, agrupamento por casos relacionados, confirmação de motivos, versões e conflitos; não há controlos que prometam operações inexistentes. |
| 8 — Segurança | MFA de sessão no servidor, bootstrap por contacto comprovado, separação de permissões e acesso normal, conflitos de interesses, revisão independente de encerramentos, auditoria e prevenção de operações repetidas. |
| 9 — Interface | Navegação agrupada responsiva, pesquisa, atalhos, hierarquia e carregamento seletivo por área. |

## Limites de operação e produção

- O servidor deve estar alojado e configurado; o GitHub Pages executa apenas a demonstração autónoma. Ver `acesso-administrativo.md` para o primeiro administrador e autenticação reforçada.
- Backups lógicos cifrados dependem da configuração privada do servidor. Não incluem binários de media, sessões ativas, códigos ou notificações push; a validação é isolada e nunca restaura a base de produção. Restauro real e proteção contra perda do servidor exigem procedimento operacional externo validado.
- Pedidos de privacidade têm fluxo e revisão; a execução de eliminação/correção/exportação usa os mecanismos autorizados de conta e procedimentos apropriados, não uma eliminação automática de terceiros.
- A verificação de identidade e recuperação são encaminhadas para o fluxo legítimo: não atribuem credenciais, identidades ou selos por decisão arbitrária.
- A inteligência operacional fornece sinais verificáveis e não sanções por IA. Métricas do servidor não existem na demonstração. Não há classificação automática de pessoas como fraudulentas.
- A moderação não fornece leitura livre de conversas privadas. A evidência de texto vem do conteúdo denunciado. Visualização especializada de anexos denunciados, políticas específicas para media e validação de todas as jornadas de ficheiros privados em produção continuam a exigir trabalho próprio.
- Publicação das regras públicas e mudanças legais requerem o processo de revisão correspondente; orientações internas são versionadas e não alteram por si só as regras públicas.
- Ensaios de carga, entrega real de mensagens externas, integração com autoridades e disponibilidade de infraestrutura não são comprovados por testes locais. Não foram ativados serviços pagos.

Não há monetização, publicidade, marketplace ou contas comerciais no backoffice.
