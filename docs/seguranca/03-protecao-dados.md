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
| Vistas, reações e respostas a histórias | Histórico e interações | 60 dias, ou antes se a história ou a conta de quem viu for eliminada; limpeza horária de órfãos. Exportação individual pela atividade. |
| Comentários de direto | Interação em direto | 7 dias. |
| Denúncias encerradas | Segurança, decisões e recursos | 730 dias após última decisão/resposta registada, preservando casos em contestação; contacto externo removido após 182 dias. |
| Backups | Continuidade e recuperação | Cópias lógicas opcionais cifradas, sem sessões nem binários de media; máximo 20 por diretório e 30 dias. O que se apagou ou fechou depois da cópia volta a ser retirado no arranque, se o registo de apagados estiver configurado (ver [continuidade](continuidade-e-recolhas.md)). Cobertura de media, cópia externa e eliminação/restauro ainda exigem política operacional real. |

A exportação pessoal e eliminação estão em `core/people.ts` e `core/auth.ts`; expiração em `core/tick.ts` e `core/mod.ts`. Eliminar credenciais, sessões, media próprias e relações aplicáveis, preservando apenas registos necessários e autorizados. A auditoria integral de todas as tabelas novas, texto livre, ficheiros órfãos, logs e backups deve continuar por alteração. Não garantir anonimização irreversível de mensagens que possam identificar o autor pelo próprio conteúdo.

## Obrigações de conceção

- Minimização, finalidade explícita, privacidade por defeito, proteção de menores, separação de ambientes e registos de acessos. Não vender dados nem introduzir publicidade.
- Não incluir dados pessoais reais na demonstração, Git, screenshots, testes ou relatórios. A equipa não tem autorização universal para ler conteúdo privado.
- Preencher identidade e contactos do responsável, alojamento, subcontratantes, transferências e prazos reais; rever bases legais, direitos de acesso/correção/eliminação/proibição, decisões e pedidos de titulares. Dados de idade e menores merecem avaliação específica de risco.
- Antes de ativar serviços opcionais (IA, chamadas, mapas, notificações, identidade externa), confirmar finalidade, dados mínimos, autorização, contratos e região. Definir conservação dos logs operacionais e registo de incidentes; backups devem respeitar eliminação e não reintroduzir dados apagados quando restaurados.
- A política pública em `src/legal/textos.ts` tem de coincidir com o comportamento provado; alterações importantes notificam utilizadores conforme `core/terms.ts`.

**Estado:** campos legais do responsável ainda vazios em `src/legal/dono.ts`; não preencher com dados inventados nem publicar informação pessoal sem decisão do responsável. Esta documentação é engenharia de privacidade, não parecer jurídico nem declaração de conformidade universal.

Referência primária: [RGPD (UE) 2016/679](https://eur-lex.europa.eu/eli/reg/2016/679/oj), artigos 5, 6, 12–22, 25, 30, 32–34 e 35 quando aplicável. LGPD/CCPA e regimes internacionais só após determinar jurisdição e âmbito; não assumir que se aplicam.

#### Salas e chamadas: eliminação e acesso aos dados

Após preparação segura de eliminação, retirar os lugares e comentários próprios, referências de moderação de sala (co/hush/pin), gravações próprias e estado de visualização que dependa da pessoa ou publicação apagada. Encerrar sessões vivas do anfitrião ou criador de ligação eliminado sem transferir a audiência; a referência à ligação revogada mantém-se como bloqueio, não como nova autorização. Enviar evento de fim de sessão aos participantes anteriores, sem prometer encerramento físico instantâneo de toda a ligação P2P. Preservar conteúdo de terceiros e registos de prova legitimamente conservados noutras estruturas; não apagar indiscriminadamente evidências. A exportação na categoria «conversas» inclui apenas comentários próprios em salas (incluindo os de sessões terminadas), sem identificadores de peers, conteúdos ou nomes de outras pessoas. O HTML offline mostra texto escapado e os campos da categoria. O tratamento de dados legados órfãos, chamadas planeadas e recuperação integral pós-backup ainda exige verificação. Base: RGPD arts. 17/25, exceções aplicáveis do art. 17 n.º 3, e [OWASP WebSocket Security](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html) como referência técnica, não lei.

### Inatividade e processos pendentes
A revisão automática atual apenas considera contas comuns ativas, sem sessão em utilização, email verificado, 730 dias sem atividade e 180 dias após envio bem-sucedido de aviso. Não elimina automaticamente quando a conta tem denúncia em aberto (como titular ou denunciante), recurso pendente ou pedido de privacidade/apoio ainda não resolvido. Após resolução, o ciclo revalida o histórico de atividade e as condições de eliminação; não impede pedido voluntário do titular. A entrega real do aviso, integração durável do diário de eliminações, necessidade dos prazos e tratamento operacional de processos pendentes ainda exigem validação antes do lançamento.

### Apagamento real e exceções

O pedido de eliminação exige prova atual e retira credenciais, sessões, códigos pendentes, passkeys, subscrições push e os dados da conta abrangidos pelo motor, não apenas uma marca de desativação. Os testes usam contas sintéticas e verificam também que outra conta não é eliminada. A conservação de provas, decisões ou mensagens legítimas de terceiros deve ficar limitada à finalidade necessária e à base jurídica aplicável, com retenção e revisão documentadas; não equivale a conservar toda a conta. O artigo 17.º, n.º 3, do RGPD contém exceções condicionais, não uma autorização geral de conservação. A eliminação física de ficheiros, caches, cópias externas e restauros de produção requer validação operacional separada.

### Rascunhos temporários e conversas trancadas

Na aplicação real, as antigas mensagens por enviar em `largo:rascunhos` são removidas sem ler ou reimportar texto. Os rascunhos temporários de mensagens (incluindo secretas) e publicações vivem em memória até mudança de sessão/conta, saída ou recarregamento. Escritas atrasadas da sessão anterior não recuperam o estado. Também se reinicia o desbloqueio visual de conversas trancadas; uma confirmação assíncrona antiga não volta a abrir conversas. A fila de mensagens por enviar guarda-se no aparelho (`src/lib/outboxVault.ts`), cifrada com AES-256-GCM e uma chave por conta que o navegador não deixa exportar, durante 24 horas no máximo. Protege contra a leitura direta do armazenamento, não contra quem já controla a página ou o perfil do navegador. As localizações nunca entram nela. É apagada, com a chave, ao sair, ao mudar de conta e ao fim do prazo; respostas de rede e cifragens iniciadas anteriormente não reativam a fila. Um envio que já chegou ao servidor antes da revogação pode ter sido concretizado, não é uma promessa de anulação. Trata-se de proteção local da interface, não de uma garantia de cifragem adicional. A demonstração continua a poder recuperar os seus rascunhos ordinários fictícios, nunca os secretos. Rascunhos deliberadamente guardados no perfil continuam sujeitos às regras do servidor. Referência: [EDPB, proteção de dados por conceção e por defeito](https://www.edpb.europa.eu/system/files/documents/files/file1/edpb_guidelines_201904_dataprotection_by_design_and_by_default_v2.0_en.pdf), secção 3.5.

### Audiência de uma publicação nova

Uma publicação nova na aplicação real começa entre amigos ou com uma escolha mais restrita anteriormente efetuada pela própria conta durante esta sessão. A audiência pública exige escolha explícita nesta publicação; a opção pública anterior de qualquer conta não é herdada. A preferência antiga sem proprietário é removida sem leitura; respostas atrasadas não alteram a escolha da nova sessão. A edição, continuação de fio e rascunhos guardados no perfil continuam a respeitar a audiência própria do conteúdo. Não altera permissões do servidor nem a audiência de publicações existentes. Referência: [EDPB — proteção de dados por conceção e por defeito](https://www.edpb.europa.eu/sme/be-compliant/be-compliant_en).


**Retoma de navegação.** A recuperação personalizada de posição na beta real fica limitada ao Início sem parâmetros nem fragmento; persiste a altura arredondada, a chave opaca da entrada do histórico e a hora, nunca o endereço, ID de publicação, pesquisa ou cursor do feed. Só é recuperável numa recarga/retorno da mesma entrada em até 15 minutos e é consumida uma vez; troca de sessão apaga o estado em memória e armazenamento possível. O mecanismo legado é removido sem leitura. Não controla o histórico nativo do browser ou aparelhos indisponíveis. A demo de dados fictícios conserva recuperação detalhada. [MDN, sessionStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage), [OWASP HTML5](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html) e [EDPB, artigo 25](https://www.edpb.europa.eu/system/files/documents/files/file1/edpb_guidelines_201904_dataprotection_by_design_and_by_default_v2.0_en.pdf).
