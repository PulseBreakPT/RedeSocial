# Registo das atividades de tratamento (RGPD, art. 30.º)

> **Rascunho.** Foi escrito a partir do que o código guarda e apaga de facto, em dezembro de 2026. Falta o que só o responsável sabe, assinalado com **Por preencher**, e a revisão de um advogado. Não é parecer jurídico.
>
> A demonstração pública não tem servidor: tudo fica no navegador de quem a usa, e nada do que está aqui se aplica a ela, a não ser o pedido de mapas e de meteorologia. O registo descreve a rede com contas reais, que ainda não abriu.

## Quem responde

| | |
|---|---|
| Responsável pelo tratamento | **Por preencher** (nome, morada e NIF, os mesmos de `src/legal/dono.ts`) |
| Contacto para dados pessoais | `privacidade@lusorae.pt`, contacto e revisão registados em `src/legal/dono.ts` em 27/12/2026; reconfirmar entrega e acompanhamento após alterações à caixa. |
| Encarregado da proteção de dados | **Por decidir.** O art. 37.º obriga a ter um quando a atividade principal é seguir pessoas de forma regular e em grande escala. Uma rede social com muita gente pode lá chegar: decidir com o advogado antes de abrir e escrever aqui a razão. |
| Alojamento (subcontratante) | Hostinger, VPS em França (Paris), conforme `src/legal/dono.ts`. O [acordo de tratamento](https://www.hostinger.com/legal/dpa) (revisão de 27/11/2026) identifica a Hostinger International Ltd. (Chipre) e considera-se assinado quando o cliente aceita os termos. **Por confirmar:** que a conta da Hostinger está em nome do responsável; se passar a ser uma associação, a conta tem de passar para ela. |

## Atividades

A letra da base legal é a do art. 6.º, n.º 1. As tabelas de cada atividade estão no fim.

### 1. Conta e entrada

- **Para quê:** criar a conta, calcular o escalão etário declarado e deixar entrar só quem é dono dela. A data de nascimento não comprova a idade. A beta real está prevista para adultos; `server/config.ts` permite configuração explícita e `server/adult-beta.test.ts` especifica a recusa de novos menores, preservando apoio, segurança e direitos das contas anteriores. Confirmar a configuração efetiva antes de declarar o controlo operacional.
- **De quem:** novos titulares adultos (18+) na configuração de beta adulta; contas anteriores com idade declarada inferior ou desconhecida conservam o tratamento necessário à segurança e ao exercício de direitos, sem funções sociais. A admissão futura a partir dos 13 anos não é a política atual e exige avaliação prévia.
- **Que dados:** nome, nome de utilizador, data de nascimento, email ou telemóvel, palavra-passe transformada (scrypt), segundo passo, chaves de acesso, e, por cada sessão, IP, navegador e horas.
- **Base legal:** contrato (b). Segurança das sessões: interesse legítimo (f).
- **Quem recebe:** alojamento; serviço de email Hostinger (endereço destinatário e conteúdo transacional: códigos de confirmação, entrada e recuperação, e boas-vindas após confirmação do contacto); serviço de SMS apenas se configurado (contacto e texto); Google e Apple, só se a pessoa entrar por lá.
- **Até quando:** conta, até a pessoa a apagar. Sessões, 30 dias sem uso ou 90 no máximo. Códigos, 10 minutos nos casos habituais. Impressão do contacto de quem declarou ser menor, um dia.

### 2. Perfil e relações

- **Para quê:** mostrar quem se é e a quem se está ligado.
- **De quem:** pessoas com conta.
- **Que dados:** fotografia, apresentação, terra, trabalho, pronomes, ligações, nota do dia; amizades, pedidos, quem se segue, bloqueia, silencia ou põe nos próximos; listas; parabéns; localização aproximada optativa no mapa de amigos (adultos).
- **Base legal:** contrato (b).
- **Quem recebe:** as pessoas que cada um escolhe; alojamento. No perfil/pesquisa a apresentação, presença e campos pessoais de menores ou idade indeterminada só são revelados ao titular e amigos mútuos sem bloqueio, segundo as preferências aplicáveis; identidade básica pode permanecer visível; foto de perfil e capa são reservadas nas contas de menores/idade indeterminada e reavaliadas em cada pedido de ficheiro. Não retira cópias anteriores. As sugestões por encontros verificam a participação e associação atuais, e não apenas a presença histórica.
- **Até quando:** até a pessoa mudar ou apagar. A nota do dia sai ao fim de 24 horas, se não tiver outro prazo. O mapa de amigos oculta a localização logo após 24 horas (ou antes por revogação/idade/estado), eliminando no ciclo seguinte; cópias de segurança seguem protocolo de recuperação e conservação próprio. Um pedido de amizade sem resposta sai ao fim de 60 dias e um recusado ao fim de 30. O @ antigo fica reservado 30 dias.

### 3. Publicações, histórias, comunidades e encontros

- **Para quê:** publicar para a audiência escolhida e combinar coisas.
- **De quem:** pessoas com conta, quem aparece no que elas publicam e quem responde a um encontro sem conta, por uma ligação que o organizador abriu (declara ter 18 anos ou mais).
- **Que dados:** textos, fotografias, vídeos, sons, comentários, reações, votos, notas de contexto e avaliações ligadas às contas (sem revelar identidade do autor ou lista de votantes na interface de notas), identificações (marcas em fotos dependem da audiência, relações, bloqueios e aceitação; marcas pendentes não expõem a identidade a terceiros; novas marcas de menores exigem confirmação), lugares escritos (local estruturado só para adultos sem pessoas menores ou idade desconhecida identificadas, coordenadas aproximadas e revelação separada), álbuns (legendas, e momentos com nome, dia e sítio; o sítio no mapa só pode ser posto e visto por adultos, arredondado a cerca de 200 metros), cápsulas (com a condição de abertura e, se houver, o encontro a que estão ligadas), desafios, presença em encontros, pertença a comunidades; lições marcadas como feitas nos cursos (a equipa só vê somas, a partir de cinco pessoas); ofertas, pedidos e mentorias entre membros adultos, com a mensagem do pedido; de quem responde sem conta, o nome escrito, a resposta, quantas pessoas leva e o resumo criptográfico da chave do navegador (em `events.outs`; só o organizador vê nomes); anotações que a equipa de uma comunidade escreve sobre um membro (só ela as lê; seguem na exportação da pessoa visada sem o nome de quem escreveu; interesse legítimo, alínea f; um ano) e alertas de expressões vigiadas (só a equipa, os 60 mais recentes, até serem vistos ou o conteúdo sair). Nomes originais de novas fotos/áudio/vídeo são substituídos por etiquetas genéricas na preparação, persistência e leitura; nomes de anexos deliberados conservam-se. O legado pode subsistir em armazenamento e backups até avaliação. JPEG normal é recriado no navegador e o servidor rejeita segmentos de metadados não autorizados, sem alterar os bytes aceites. Novos GIF como fotos removem comentários/XMP sem descodificar os quadros. Novos uploads PNG e WebP normais são verificados pelo servidor e retiram blocos EXIF/texto (PNG) ou EXIF/XMP (WebP) antes de persistência; os anexos originais, outros formatos, PNG com outros metadados e ficheiros anteriores não beneficiam da mesma garantia.
- **Base legal:** contrato (b). Se alguém contar algo sobre saúde, religião, política ou vida íntima, é a própria pessoa que o torna visível a quem escolhe; confirmar com o advogado o enquadramento no art. 9.º.
- **Quem recebe:** a audiência escolhida; alojamento; nenhum fornecedor externo de IA recebe texto nas ajudas atuais, incluindo publicações públicas. O adaptador legado Anthropic está desativado; eventual reintrodução implica autorização, avaliação da base jurídica, contrato, transferências e limites de custo.
- **Até quando:** até se apagar cada coisa ou a conta. Respostas sem conta, sete dias depois do encontro. Pedidos de mentoria sem resposta, 30 dias; mentorias, até uma das partes terminar, sair ou apagar a conta. Lições feitas, enquanto durar a pertença à comunidade. O apagamento ativo inclui votos e notas próprias, reações a comentários eliminados e retirada de partilhas de coleções; o tratamento de provas de moderação e dados relacionais segue regras próprias. As histórias deixam de se ver ao fim de 24 horas e ficam no arquivo de quem as fez. Rascunhos locais de histórias (textos, autocolantes, locais/links, referências de ficheiros) são guardados no aparelho por conta, recuperáveis durante sete dias desde a última gravação. Expiração/invalidez é limpa no arranque da aplicação ou consulta; nos dois percursos de apagamento confirmado são removidos os rascunhos dessa conta no navegador. Escritas tardias de uma edição fechada/desmontada, descartada ou em publicação são invalidadas por geração; a mudança de conta fecha o editor. Outros aparelhos indisponíveis e armazenamento bloqueado limitam esta eliminação local. A camada de dados do servidor continua sujeita a retenção própria.

### 4. Mensagens e chamadas

- **Para quê:** conversar por escrito, por voz e por vídeo.
- **De quem:** pessoas com conta; quem entra numa chamada, com conta ou, se quem a abriu o permitir, sem ela (declara ter 18 anos ou mais).
- **Que dados:** mensagens, ficheiros, reações, posição partilhada numa conversa, quem entrou em cada chamada e quando, o nome e o estado de quem entra sem conta (em `rooms.guests`, só enquanto lá está ou espera à porta; os recados de ligação ficam apenas em memória), a ligação de um grupo a uma comunidade, o identificador do ecrã partilhado (a imagem vai diretamente entre os participantes), comentários de diretos e, no legado, gravações guardadas pelo anfitrião. Novas gravações nativas estão suspensas (LARGO-37), até existir uma forma de verificar a autorização adequada de cada participante. As conversas secretas chegam cifradas e o servidor não consegue ler o conteúdo cifrado; as outras não têm essa proteção. Denúncias de mensagens protegidas seguem a atividade 7; não decifram nem recolhem automaticamente o conteúdo/anexos. As ajudas de resumo e resposta em conversas não secretas são acionadas pelo utilizador, processadas por regras locais do servidor, não por fornecedor externo. Sinais reconhecidos de crise/luto/abuso suprimem sugestões de concordância, sem moderação ou denúncia automática. Rascunhos de mensagens e a fila de envio são mantidos em memória na beta real; a antiga fila em localStorage não é reintroduzida, e a sua eliminação local depende da disponibilidade do armazenamento. A exportação das mensagens enviadas preserva os textos próprios sem revelar guardados privados, ocultações, instantes individuais de abertura, respostas a chamadas ou jogadas ainda escondidas de terceiros. Pedidos individuais adicionais exigem avaliação dos direitos envolvidos; a exportação automática não é resposta exaustiva a todos os pedidos RGPD.
- **Base legal:** contrato (b). Posição, câmara e microfone dependem de autorização técnica no navegador; essa autorização, por si só, não prova consentimento válido nos termos do RGPD nem autorização para gravar terceiros. Avaliar o fundamento jurídico de cada finalidade e as condições de gravação e reutilização antes de reativar a funcionalidade.
- **Quem recebe:** quem está na conversa; alojamento; o nosso servidor de chamadas (TURN), quando configurado: o som e a imagem de quem tem conta passam por ele e os participantes não veem o IP uns dos outros. Sem ele não há servidor de terceiros e a ligação é direta, com o IP à vista. As gravações antigas ficam acessíveis apenas ao anfitrião enquanto autorizado, que as pode eliminar; a perda de autorização também impede o acesso direto ao ficheiro, e uma referência antiga numa publicação não reabre a gravação. O identificador do ficheiro não pode ser reutilizado noutros conteúdos. Não há novas repetições nativas.
- **Até quando:** até se apagarem, ou no prazo que a conversa tiver. Se a conta for apagada, o que enviou fica com quem recebeu, sem autor. Comentários de diretos, 7 dias. Para gravações antigas, não foi demonstrado um prazo máximo automático: falta inventariar o legado e justificar um prazo de conservação ou eliminação proporcional, preservando apenas provas com fundamento legítimo. Coordenadas de localização nas conversas privadas entre amigos adultos: pontual 24 horas; em direto até ao prazo escolhido, máximo 8 horas; revogação/expiração e eliminação no ciclo seguinte. Não reencaminháveis pela aplicação, sem fila de reenvio automático. O mapa externo é facultativo e comunica apenas a região dos mosaicos, não uma rota individual.

### 5. Ordem do Início, vistos e tempo de uso

- **Para quê:** pôr primeiro a gente e os assuntos de cada um, mostrar o que se perdeu e respeitar limites de tempo.
- **De quem:** pessoas com conta.
- **Que dados:** pontos por pessoa e por assunto, publicações e histórias vistas, guardados, lembretes, o que se pediu para não ver, minutos por dia, última visita. As respostas opcionais a «Valeu a pena?» ficam associadas à visualização. A comparação experimental de pesos está suspensa: não atribui variantes nem regista novas medições. Os totais anteriores não são apresentados; os registos legados permanecem restritos, aguardando avaliação de conservação e da prova de participação.
- **Base legal:** contrato (b). O separador Recente segue só a hora.
- **Quem recebe:** alojamento. Os painéis de qualidade restringem totais a amostras de pelo menos dez pessoas distintas; os acessos operacionais de gestão são separados. Agregação não prova anonimização; falta avaliação de inferência por comparação temporal e células raras.
- **Até quando:** publicações vistas, 60 dias. Os pontos podem ser limpos pela pessoa. O ensaio previsto até 26 de dezembro de 2027 está suspenso. Os totais legados ficam restritos até avaliação da necessidade e do prazo aplicável; não se presume anonimização. Minutos por dia, 190 dias. Vistos, respostas e reações a histórias saem ao fim de 60 dias ou antes, com a conta de quem viu ou a história (incluindo arquivo); saem ao apagar qualquer uma delas. A limpeza horária elimina registos órfãos antigos. A exportação de atividade inclui os dados da própria pessoa. A necessidade de um prazo máximo mesmo no arquivo ainda exige avaliação.

### 6. Notificações

- **Para quê:** avisar do que diz respeito a cada um.
- **De quem:** pessoas com conta.
- **Que dados:** o aviso, quem o causou e, se a pessoa as ligar no aparelho, o endereço de envio do navegador.
- **Base legal:** contrato (b); no aparelho, autorização (a).
- **Quem recebe:** o serviço do navegador (Google, Apple ou Mozilla); serviço de email, no resumo que a pessoa ligar.
- **Até quando:** 90 dias.

### 7. Denúncias, moderação e segurança

- **Para quê:** travar abusos, responder a denúncias e a recursos, cumprir as obrigações concretas do Regulamento dos Serviços Digitais quando aplicáveis.
- **De quem:** quem denuncia (com ou sem conta), quem é denunciado e a equipa.
- **Que dados:** motivo, texto, conteúdo em causa, decisão e recurso; para uma denúncia de mensagem cifrada ou de visualização única, referência, motivo e relato voluntário (além dos metadados normais do caso), sem cópia automática do conteúdo protegido/anexos nem acesso às chaves; contacto de quem denuncia sem conta; notas da equipa; para cada fotografia ou vídeo publicado (nunca os das mensagens privadas), um número de 0 a 100 com a probabilidade de ter nudez, calculado no nosso servidor e guardado com o ficheiro até este ser apagado, e um sinal de 64 bits do desenho da imagem; o sinal das que a equipa retira por nudez ou abuso fica à parte (`vedadas`), sem autor; o motivo e a hora de cada recusa ao publicar, durante um dia (`recusas`); sinais automáticos tirados do texto de publicações, comentários e histórias (burla, ameaça, ódio, ataque a uma pessoa, perigo para menores, conteúdo sexual, desinformação, venda proibida, spam ou pessoa em risco), nunca das mensagens; se várias pessoas atacam a mesma no mesmo dia, só para ordenar a fila e avisar quem recebe; se as últimas denúncias de quem denuncia tiveram razão e se vieram combinadas, só para ordenar a fila.
- **Base legal:** art. 6.º, n.º 1, c) e n.º 3, quando existir obrigação legal concreta (p. ex., art. 16.º do RSD para denúncias de conteúdo ilegal se aplicável); alínea f) para segurança e aplicação das regras internas, com avaliação documentada de necessidade e equilíbrio. A denúncia de uma regra interna não prova ilegalidade. A presença de dados de categorias especiais ou relativos a infrações exige avaliação adicional dos arts. 9.º e 10.º; esta validação é um bloqueio de lançamento, não uma base presumida.
- **Quem recebe:** a equipa da plataforma com permissão para casos; autoridades, quando a obrigação concreta e a autenticidade/competência forem verificadas; alojamento. A equipa comunitária recebe só sinais de possível spam interno sobre conteúdo atualmente acessível, sem dados do caso formal, prova, identidade de quem denuncia ou estado da decisão (#154).
- **Até quando:** 730 dias após a decisão mais recente (incluindo resposta a recurso); não apagar casos com contestação ou revisão pendente nem a medida associada. O contacto de quem não tem conta continua a sair após 182 dias da decisão inicial; o código permite consultar o processo. Rever a necessidade de retenção e duração de processos pendentes; não presumir conservação jurídica ilimitada.

### 8. Contas de menores

- **Para quê:** proteger contas anteriores dos 13 aos 17 anos (até completarem 18) e descrever o cenário futuro de admissão de menores. Na configuração real de beta adulta, a atividade social de menores está indisponível e a supervisão real não é ativada sem prova. A descrição não autoriza a admissão futura.
- **De quem:** a pessoa menor e quem a supervisiona.
- **Que dados:** a ligação entre as duas contas, o limite de tempo, o descanso e os pedidos de mais tempo. Também o nome, o dia e o sítio de um encontro a que a pessoa menor diga que vai, se quem o marcou não for seu amigo.
- **Base legal:** validar separadamente cada finalidade, o fundamento contratual aplicável e os tratamentos com base em consentimento. O artigo 16.º da Lei n.º 58/2019 permite consentimento autónomo aos 13 anos no âmbito do artigo 8.º do RGPD; a proteção interna até aos 18 anos é distinta. #107 bloqueia supervisões reais não verificadas.
- **Quem recebe:** na beta real, pedidos pendentes não dão acesso aos tempos, histórico, amigos ou encontros; ligações ativas antigas sem prova também não concedem poderes (PR #107). A demonstração fictícia simula a supervisão. Uma futura ativação exige prova de responsabilidade parental legítima, revisão da AIPD, controlo de acesso, revogação e avaliação das notificações. O alojamento real é a VPS Hostinger em França; os contratos e restantes transferências continuam por verificar.
- **Até quando:** até a supervisão acabar ou uma das contas ser apagada. Uma ligação antiga deixa de conceder acesso aos 18 anos, mas falta definir a eliminação automática e o prazo de conservação de registos de supervisão.

### 9. Apoio, equipa e registo de ações

- **Para quê:** responder a pedidos, gerir a equipa e poder provar quem fez o quê.
- **De quem:** quem pede apoio; pessoas da equipa.
- **Que dados:** pedidos e respostas, convites e cargos, avisos do site, e uma linha por cada ação da equipa (quem, o quê, sobre quem, quando).
- **Base legal:** contrato (b) no apoio; interesse legítimo (f) no registo de ações.
- **Quem recebe:** a equipa, conforme a permissão; alojamento.
- **Até quando:** pedidos, até a conta ser apagada. Registo de ações da equipa, dois anos.

### 10. Contas em memória

- **Para quê:** guardar a página de alguém que morreu, a pedido de quem essa pessoa escolheu.
- **De quem:** quem morreu (o RGPD não se aplica, mas o art. 17.º da Lei n.º 58/2019 protege alguns destes dados) e quem faz o pedido.
- **Que dados:** o pedido, a prova apresentada, quem cuida da página e a carta que a pessoa tenha deixado.
- **Base legal:** interesse legítimo (f); confirmar com o advogado.
- **Quem recebe:** a equipa que decide; alojamento.
- **Até quando:** enquanto a página existir. A prova apresentada sai 90 dias depois da decisão.

## Para fora da União Europeia

| Serviço | Quando | O que recebe | Em que assenta |
|---|---|---|---|
| Google e Apple | Entrar com essas contas; notificações no aparelho | Identificador, nome e email; endereço de envio | **Por confirmar** (decisão de adequação ou cláusulas-tipo) |
| Mozilla | Notificações no Firefox | Endereço de envio | **Por confirmar** |
| Anthropic (integração legada, desativada) | Nenhuma chamada nas ajudas atuais | Nenhum texto enviado | Dependência histórica; eventual reativação requer avaliação e autorização prévia |
| Email Hostinger | Códigos transacionais/autenticação e boas-vindas; caixa oficial e aliases | Endereço destinatário, texto da mensagem e metadados de entrega; correspondência recebida na caixa | [Acordo de tratamento](https://www.hostinger.com/legal/dpa) com cláusulas-tipo. **Por validar:** conservação e localização do email; TLS e SPF/DKIM/DMARC não substituem esta avaliação |
| SMS | Só se integrado e configurado | Contacto e texto | **Por preencher**; não declarar fornecedor ou entrega sem prova |

O OpenStreetMap Foundation recebe IP e área dos mosaicos de quem abre um mapa; usa cache/CDN global. O mapa de amigos é optativo, com lista sem fornecedor externo, zoom regional e sem envio de rotas individuais. Contrato/transferências e política de utilização ainda a validar. A MET Norway (Noruega) e o Open-Meteo (Suíça) recebem só a terra, pedida pelo servidor.

## Armazenamento no navegador

A beta real usa cache de recursos estáticos, sem manter cópia offline de pedidos de API ou multimédia privada; o arranque procura eliminar a antiga cache privada IndexedDB e confirmar a sessão no servidor. Rascunhos de publicações em edição e de mensagens ficam em memória na beta real. As mensagens escritas sem rede ficam cifradas no aparelho até serem enviadas, no máximo 24 horas, e são apagadas ao sair ou ao mudar de conta; tudo isto sem prejuízo de dados legados de versões antigas que o navegador ainda conserve. O armazenamento de rascunhos de histórias é descrito na atividade 3. A recuperação de posição na aplicação real guarda apenas a altura aproximada no Início, a chave opaca da entrada do histórico e a hora; a recuperação é possível por até 15 minutos, o registo é consumido ou descartado na leitura e limpo na transição de sessão quando o armazenamento estiver disponível. O mecanismo legado de caminho/pesquisa/ID é eliminado sem leitura; isto não apaga o histórico do navegador. As preferências, chaves de conversas secretas e outros dados necessários têm finalidade própria. O titular pode limpar os dados do sítio nas definições do navegador; não é possível apagar remotamente cópias em aparelhos indisponíveis. O recurso de dados guardados deliberadamente no servidor tem procedimento e conservação distintos. A avaliação de estrita necessidade/consentimento de cada mecanismo de armazenamento e a verificação em dispositivos reais continuam pendentes.

## Segurança (art. 32.º)

Palavras-passe com scrypt; segundo passo e chaves de acesso; sessões que acabam sozinhas; permissões verificadas no servidor em cada pedido; conversas secretas cifradas entre aparelhos; cópias da base de dados cifradas com AES-256-GCM, sem sessões nem ficheiros; a equipa entra com segundo passo e tudo o que faz fica escrito. O pormenor está em [docs/seguranca](../seguranca/01-seguranca.md).

## O que falta decidir antes de abrir

1. Preencher o responsável, o contacto, o alojamento e as empresas de email e SMS.
2. ~~Dar prazo aos minutos de uso, a quem viu cada história, ao registo de ações da equipa e às provas das contas em memória.~~ Aplicado em 02/01/2027 em `core/tick.ts`: 190 dias, 60 dias, 2 anos e 90 dias depois da decisão.
3. Decidir se é preciso encarregado da proteção de dados.
4. Assinar os contratos com quem trata dados por conta do Largo e escrever aqui a data de cada um.
5. As cópias da aplicação saem aos 30 dias, quando há uma mais recente (`server/backup.ts`). Falta dar o mesmo prazo às cópias feitas no servidor fora da aplicação e ativar o diário de eliminações (`server/deletionJournal.ts`) antes de qualquer restauro.

## Onde está cada coisa

Um teste (`src/legal/registo.test.ts`) falha se aparecer uma tabela nova que não esteja aqui: assim o registo não fica para trás.

| Atividade | Tabelas |
|---|---|
| 1. Conta e entrada | `users`, `creds`, `sessions`, `codes`, `passkeys`, `accountReviews` |
| 2. Perfil e relações | `edges`, `lists`, `wishes`, `highlights` |
| 3. Publicações, histórias, comunidades e encontros | `posts`, `comments`, `reactions`, `votes`, `stories`, `albums`, `capsules`, `challenges`, `media`, `groups`, `members`, `memberNotes`, `mentorships`, `asks`, `events`, `rsvps`, `notes`, `boxes` |
| 4. Mensagens e chamadas | `chats`, `chatMembers`, `messages`, `rooms`, `roomMembers`, `roomLines`, `callLinks`, `lives` |
| 5. Ordem do Início, vistos e tempo de uso | `signals`, `feedStudy`, `views`, `storyViews`, `hides`, `saves`, `marks`, `usage` |
| 6. Notificações | `notices`, `push` |
| 7. Denúncias, moderação e segurança | `vedadas`, `reports`, `appeals`, `staffNotes` |
| 8. Contas de menores | `guards` |
| 9. Apoio, equipa e registo de ações | `opsRecords`, `opsPilots`, `staffInvites`, `staffRoles`, `audit`, `site`, `adminConfig`, `adminRules`, `trendMeasures`, `kv` (chaves do próprio serviço) |
| 10. Contas em memória | `memorials` |

### Aceitação contratual e avisos (27/12/2026)

- O registo real e a criação/carregamento de UGC exigem a versão expressamente aceite dos termos e regras. Contas antigas reconfirmam em operação explícita; leitura, proteção, denúncia e direitos continuam disponíveis. `termsAccepted` guarda versão e instante do servidor associados à conta, sem recolher IP adicional. `termsNotice` regista a criação de um aviso autenticado, não a leitura nem aceitação. O campo legado `terms` é ambíguo e não prova aceitação; não o convertemos em prova. Ambos os novos campos são opcionais no JSON persistido e integram a exportação da conta. A eliminação da conta segue o processo existente.
- DSA art. 14.º, n.º 2, condicionado à aplicabilidade do regulamento; RGPD 6.º e 7.º. A aceitação contratual não constitui consentimento genérico para tratar dados. A base jurídica de cada finalidade e eventual nova aceitação de alterações contratuais materiais ainda exigem análise. O aviso não equivale a aceitação e não afirma entrega/leitura externa. A falta de aceitação da versão em vigor restringe criação/carregamento de UGC, não o exercício de direitos. A validação jurídica da conservação da prova e da versão histórica dos documentos permanece pendente.

**Rascunhos de formulários de registo e denúncia:** mantidos apenas em memória da aba para uma breve ida a páginas de informação; cópias recuperáveis expiram ao fim de 15 minutos sem escrita. As leituras não prolongam a conservação; sair explicitamente do registo elimina o rascunho, e a mudança de sessão também o elimina. A edição que estiver aberta pode continuar; o prazo limita a cópia recuperável, não apaga o formulário que a pessoa esteja a preencher. Não são guardados códigos, palavras-passe nem nome/email opcional de quem denuncia. Limpeza de versões antigas em armazenamento local é feita por tentativa; não se promete limpeza de cópias externas.
