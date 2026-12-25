# 03 — Proteção de dados desde a conceção

## Inventário e conservação

| Dados | Finalidade | Conservação do código atual / limite |
|---|---|---|
| Identidade e perfil | Criar conta, verificar idade e relações sociais | Até remoção do conteúdo/conta; campos opcionais podem ser retirados. Identidade e contactos protegidos. |
| Credenciais | Autenticação e prevenção de fraude | Hashes e fatores no servidor até alteração/eliminação. |
| Sessões e IP/dispositivo | Gestão de sessões e segurança | 30 dias inativos ou 90 dias absolutos; revogação ao sair/mudar credenciais conforme operação. |
| Códigos | Verificação e recuperação | 10 minutos nos códigos usuais; consumo imediato. Outros desafios têm prazo próprio. |
| Conteúdo, mensagens, anexos | Comunicar com a audiência escolhida | Até eliminação; mensagens de destinatários podem continuar acessíveis sem identidade pública do autor. Cópias já recebidas fora do serviço não são revogáveis. |
| Notificações | Informar | 90 dias. |
| Vistas de publicações | Histórico/relevância | 60 dias. |
| Comentários de direto | Interação em direto | 7 dias. |
| Denúncias encerradas | Segurança, decisões e recursos | 730 dias após decisão; contacto externo removido após 182 dias. |
| Backups | Continuidade e recuperação | Cópias lógicas opcionais cifradas, sem sessões nem binários de media; máximo 20 por diretório. Conservação, cobertura de media, cópia externa e eliminação/restauro ainda exigem política operacional real. |

A exportação pessoal e eliminação estão em `core/people.ts` e `core/auth.ts`; expiração em `core/tick.ts` e `core/mod.ts`. Eliminar credenciais, sessões, media próprias e relações aplicáveis, preservando apenas registos necessários e autorizados. A auditoria integral de todas as tabelas novas, texto livre, ficheiros órfãos, logs e backups deve continuar por alteração. Não garantir anonimização irreversível de mensagens que possam identificar o autor pelo próprio conteúdo.

## Obrigações de conceção

- Minimização, finalidade explícita, privacidade por defeito, proteção de menores, separação de ambientes e registos de acessos. Não vender dados nem introduzir publicidade.
- Não incluir dados pessoais reais na demonstração, Git, screenshots, testes ou relatórios. A equipa não tem autorização universal para ler conteúdo privado.
- Preencher identidade e contactos do responsável, alojamento, subcontratantes, transferências e prazos reais; rever bases legais, direitos de acesso/correção/eliminação/proibição, decisões e pedidos de titulares. Dados de idade e menores merecem avaliação específica de risco.
- Antes de ativar serviços opcionais (IA, chamadas, mapas, notificações, identidade externa), confirmar finalidade, dados mínimos, autorização, contratos e região. Definir conservação dos logs operacionais e registo de incidentes; backups devem respeitar eliminação e não reintroduzir dados apagados quando restaurados.
- A política pública em `src/legal/textos.ts` tem de coincidir com o comportamento provado; alterações importantes notificam utilizadores conforme `core/terms.ts`.

**Estado:** campos legais do responsável ainda vazios em `src/legal/dono.ts`; não preencher com dados inventados nem publicar informação pessoal sem decisão do responsável. Esta documentação é engenharia de privacidade, não parecer jurídico nem declaração de conformidade universal.

Referência primária: [RGPD (UE) 2016/679](https://eur-lex.europa.eu/eli/reg/2016/679/oj), artigos 5, 6, 12–22, 25, 30, 32–34 e 35 quando aplicável. LGPD/CCPA e regimes internacionais só após determinar jurisdição e âmbito; não assumir que se aplicam.

**Extensão de UX:** o recibo de idempotência de uma publicação (conta, chave, digest e hora) é limpo em 24h + intervalo do ciclo de conservação; é apagado também na eliminação da conta. O identificador/digest do pedido original acompanha a publicação enquanto existir, para evitar duplicações. BlurHash de fotografia só é transmitido como prévia de publicação pública normal, nunca em contextos privados/temporários; é removido quando se restringe a audiência ou se elimina a media. A prévia estrutural ao voltar não guarda DOM nem conteúdo de ecrã anterior. Não se compara nem reduz a autenticação de produção para obter velocidade visual.
