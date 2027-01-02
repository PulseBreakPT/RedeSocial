# Regras das páginas

Cada página tem cinco regras de **inteligência** (o que percebe sozinha para te ajudar) e cinco de **lógica** (o que nunca pode falhar).
As que dizem «(novo)» nasceram com este documento; as outras já se cumpriam e ficam escritas para não se perderem.
`src/regras.test.ts` confirma que nenhuma página fica sem as suas dez regras. Quem muda uma página muda também estas linhas.

## Início · `/`
**Inteligência**
1. «Para ti» vem por partes, com a tua gente primeiro.
2. Nos Contactos podes ver apenas os amigos online e voltar à lista completa.
3. O cartão de hoje junta anos, chamadas marcadas, festas e encontros de hoje e de amanhã. «À tua espera» vem por ordem de urgência: primeiro o que tem hora, depois salas, convites que estão quase, perguntas a que não respondeste e pedidos. Aprende com o que abres, só enquanto a página está aberta, e deixas qualquer coisa para depois com um toque.
4. A saudação muda com a hora do dia e passa para a coluna dos contactos em ecrãs largos.
5. Ajuda quem chega, um passo de cada vez, e junta o que se perdeu e as conversas a meio. (novo)

**Lógica**
1. As vistas ficam entre a caixa de publicação e o feed. Podes retirar «Só por ver» diretamente acima dos resultados. Publicações novas esperam num botão, com as caras de quem publicou, para a página não saltar enquanto lês. Noutra página, um ponto no Início diz que chegaram. No menu, Mensagens e Amigos mostram a cara de quem está à espera; conversas trancadas, secretas e pedidos de mensagem ficam sem cara. As tuas comunidades têm o mesmo ponto no menu quando há publicações por ver. Carregar em Início estando lá sobe ao topo e, já no topo, atualiza.
2. O separador escolhido mantém-se durante a visita.
3. Uma lista apagada devolve-te a «Para ti», em vez de um Início vazio. (novo)
4. «Recente» segue só a hora, sem algoritmo.
5. A mesma publicação nunca aparece duas vezes na lista.

## Vídeos · `/videos`
**Inteligência**
1. A ordem segue o teu gosto; a dois, segue o gosto dos dois.
2. Na poupança de dados, só tocam depois de um toque.
3. Manter o dedo acelera para o dobro; largar volta ao normal.
4. Os vídeos seguintes pedem-se antes de chegares ao fim.
5. A dois, mostra os assuntos que têm em comum.

**Lógica**
1. Só toca o vídeo que está à vista.
2. Os vídeos a dois são só entre amigos.
3. As teclas não mandam nos vídeos enquanto escreves.
4. Dois toques gostam, mas nunca de um vídeo teu.
5. Ver um vídeo não faz saltar nenhum dos seguintes. (novo)

## Explorar · `/explorar`
**Inteligência**
1. Só mostra gente de fora do teu círculo.
2. «Perto de ti» usa a terra do teu perfil ou o sítio da publicação.
3. Se não houver terra no perfil, convida-te a escrevê-la.
4. «Conversas» põe à frente onde há mais comentários.
5. Os temas que escolhes ali afinam logo o que vês.

**Lógica**
1. O filtro fica no endereço: recarregar não o perde. (novo)
2. Um filtro vazio oferece sempre a volta a «Tudo». (novo)
3. Só entram publicações para toda a gente.
4. Sem etiquetas seguidas, essa parte não aparece.
5. As tendências não se repetem na coluna do lado, e o mosaico não repete o que já mostrou.

## Pesquisar · `/pesquisa`
**Inteligência**
1. Percebe enganos e palavras com o mesmo sentido. (novo)
2. Uma pergunta oferece resposta com o que há na rede, e com fontes.
3. Cada separador diz quantos resultados tem. (novo)
4. Antes de escreveres, mostra pesquisas recentes, tendências e pessoas.
5. Sublinha nos resultados a palavra que procuraste.

**Lógica**
1. A pesquisa vive no endereço: abrir um resultado e voltar cai no mesmo sítio. (novo)
2. Um separador vazio diz que há resultados nos outros. (novo)
3. Se os filtros esconderem tudo, dá para os tirar ali. (novo)
4. As conversas secretas nunca entram na pesquisa.
5. As pesquisas recentes ficam só no aparelho e apagam-se uma a uma.

## Etiqueta · `/etiqueta/:tag`
**Inteligência**
1. Diz quantas publicações e pessoas a usaram.
2. Mostra que amigos teus já a usaram.
3. Segui-la traz mais desse assunto ao Início.
4. «Publicar» já abre com a etiqueta escrita.
5. Uma etiqueta sem uso oferece procurar a palavra em toda a rede. (novo)

**Lógica**
1. Maiúsculas e acentos não fazem etiquetas diferentes.
2. Conta só publicações para toda a gente.
3. O botão mostra se já a segues.
4. Não se carrega duas vezes enquanto o pedido segue.
5. Mudar de etiqueta começa uma lista nova.

## Publicação · `/p/:id`
**Inteligência**
1. Se fizer parte de um fio, mostra o fio inteiro.
2. Abre já na parte que pediste.
3. No fim de um fio teu, oferece continuá-lo.
4. O título diz de quem é.
5. Num fio, só a parte pedida vem aberta.

**Lógica**
1. Quem não a pode ver recebe o motivo e uma saída.
2. O fio só aparece quando chegou inteiro.
3. «Continuar o fio» só aparece ao autor.
4. As partes ficam pela ordem em que foram escritas.
5. Uma publicação sozinha não finge ser um fio.

## Som · `/som/:id`
**Inteligência**
1. Encontra o vídeo onde o som começou.
2. Ouve-se ali, sem abrir nenhum vídeo.
3. Conta quantos vídeos o usam.
4. Sugere outros sons, sem repetir este.
5. Carregar em ouvir liga o som, mesmo que estivesse desligado.

**Lógica**
1. «Usar este som» só aparece se o autor deixar.
2. Se o autor não deixa, a página diz porquê.
3. Mudar de som pára o que tocava.
4. Os vídeos mais recentes vêm primeiro.
5. Uma publicação sem som não abre esta página.

## A tua atividade · `/atividade`
**Inteligência**
1. Agrupa tudo por dia.
2. A pesquisa só aparece quando há muito para procurar.
3. Procura pela palavra ou pelo nome de quem publicou.
4. Envia primeiro o que acabaste de ver, para a lista vir completa.
5. Explica, antes de apagar, o que muda para os outros.

**Lógica**
1. Só tu vês esta página.
2. Apagar comentários ou limpar tudo pede confirmação.
3. O separador fica no endereço.
4. Mudar de separador esquece o que estava escolhido.
5. Em pausa, o histórico não guarda nada de novo.

## Nós os dois · `/nos/:id`
**Inteligência**
1. Mostra para que lado pendem as reações, os comentários e as marcações.
2. Junta amigos, comunidades e eventos em comum.
3. Ao fim de 30 dias sem falar, oferece «Dizer olá». (novo)
4. Sem encontros, oferece marcar o primeiro. (novo)
5. Conta desde quando são amigos e quantas mensagens trocaram.

**Lógica**
1. Uma conta em memória não recebe convites nem mensagens.
2. Cada momento leva ao sítio onde aconteceu.
3. Um cartão sem nada em comum não aparece.
4. Com tudo a zero, as barras não inventam vantagem.
5. O último encontro só conta se aconteceu mesmo.

## Convite para chamada · `/chamada/:code`
**Inteligência**
1. Mostra quem já lá está antes de entrares.
2. Diz se vai pedir só o microfone ou também a câmara.
3. Diz até quando funciona a ligação.
4. Se és tu o dono e não há ninguém, oferece convidar. (novo)
5. O sinal muda conforme é voz, vídeo ou porta fechada.

**Lógica**
1. Se já estás noutra chamada, explica porque não podes entrar. (novo)
2. Uma chamada cheia não deixa entrar.
3. Com a porta fechada, diz a quem pedir.
4. Uma ligação que já não funciona manda pedir outra.
5. Nunca se entra sem carregar no botão.

## Perfil · `/perfil/:id`
**Inteligência**
1. Os gestos mudam conforme és amigo, seguidor ou dono.
2. Mostra os amigos em comum.
3. Diz se a pessoa está cá ou quando cá esteve, se ela deixar.
4. Podes ver o teu perfil como os outros o veem.
5. Um perfil que não abre oferece procurar o nome. (novo)

**Lógica**
1. O separador fica no endereço.
2. Rascunhos, agendadas e arquivo são só teus.
3. Bloquear pede confirmação.
4. Num perfil em memória, só se partilha e se recorda.
5. Mudar de separador não te tira do sítio.

## Amigos · `/amigos`
**Inteligência**
1. Com pedidos à espera, abre logo neles.
2. Quem está cá agora vem à frente.
3. Pode ordenar por há mais tempo sem falar.
4. Cada sugestão diz porque aparece, também por interesses em comum. (novo)
5. Se o nome não estiver nos amigos, oferece procurar em toda a rede. (novo)

**Lógica**
1. Um filtro vazio dá sempre a volta a «Todos». (novo)
2. Apagar uma lista pede confirmação. (novo)
3. Um separador que não existe abre a lista, e não o mapa. (novo)
4. Os contactos comparam-se uma vez e deitam-se fora.
5. A posição no mapa apaga-se ao fim de 24 horas.

## Aniversários · `/aniversarios`
**Inteligência**
1. O topo, ou a lista no telemóvel, diz quem faz anos a seguir e quando. (novo)
2. Hoje vem primeiro e em grande, com os parabéns escritos e enviados ali mesmo.
3. O resto agrupa-se por mês.
4. Lembra também as amizades que fazem anos. (novo)
5. O botão muda conforme já mostras o teu dia ou não.

**Lógica**
1. Só aparece quem escolheu mostrar o dia.
2. O ano nunca se vê.
3. A ordem é por dias que faltam, mesmo na passagem do ano.
4. No mesmo dia, a ordem é a do nome.
5. O mês de hoje separa o que falta do que já passou.

## Guardados · `/guardados`
**Inteligência**
1. Lembra-se se preferes mosaico ou lista. (novo)
2. A pesquisa só aparece quando há o que procurar.
3. Sem coleções, sugere quatro para começar; uma coleção vazia explica como se enche. (novo)
4. Os lembretes têm separador próprio.
5. Cada coleção mostra quantas publicações tem.

**Lógica**
1. A coleção aberta fica no endereço. (novo)
2. Uma coleção apagada devolve-te a «Tudo». (novo)
3. Apagar uma coleção nunca apaga o que guardaste.
4. Só o dono muda, partilha ou apaga a coleção.
5. Diz sempre quem mais a vê.

## Arquivo de histórias · `/arquivo`
**Inteligência**
1. Junta as histórias por mês, da mais recente para a mais antiga.
2. Ao abrir uma, segue pelas que publicaste a seguir a ela.
3. O filtro por ano só aparece com mais de um ano de histórias.
4. Dali cria-se um destaque com histórias antigas.
5. Vazio, explica quando é que as histórias lá chegam.

**Lógica**
1. Só o próprio vê o seu arquivo.
2. Uma história apagada sai também daqui.
3. Estar arquivada não a volta a mostrar a ninguém.
4. O ano escolhido fica no endereço da página.
5. Mostra as trezentas mais recentes, para abrir depressa.

## Recordações · `/memorias`
**Inteligência**
1. Sem nada neste dia, procura nos dias à volta.
2. Junta publicações, encontros e amizades do mesmo dia.
3. Oferece repetir um encontro com as mesmas pessoas, ou lembrar aos amigos.
4. Os álbuns juntam as fotografias de várias pessoas. (novo)
5. A cápsula que acabou de abrir vem primeiro. (novo)

**Lógica**
1. O ano corrente não conta como memória.
2. Os anos mais recentes vêm primeiro.
3. Um encontro cancelado não aparece.
4. Uma cápsula fechada não mostra o que tem, nem a quem a fez. (novo)
5. Quem sai de um álbum leva as suas fotografias. (novo)

## Pergunta do dia · `/pergunta`
**Inteligência**
1. A mesma pergunta chega a toda a gente no mesmo dia.
2. Diz com quem partilhas um interesse, entre quem respondeu. (novo)
3. Depois de responderes, o botão deixa de insistir. (novo)
4. Guarda as perguntas dos seis dias anteriores.
5. Os dias antigos aparecem pelo nome do dia.

**Lógica**
1. O dia escolhido fica no endereço. (novo)
2. Só se responde à pergunta de hoje.
3. As respostas antigas ficam para ler.
4. Um dia sem respostas di-lo, e não convida a responder.
5. A tua resposta conta no total.

## Notificações · `/notificacoes`
**Inteligência**
1. Cada aviso traz o gesto que pede: aceitar, responder ou combinar.
2. Junta várias pessoas no mesmo aviso.
3. Separa hoje, esta semana e antes.
4. Só oferece os filtros de que há avisos.
5. A cor do selo distingue gostos, pessoas e datas.

**Lógica**
1. O separador e o filtro ficam no endereço. (novo)
2. Uma vista vazia tem volta a «Todas» quando há outros avisos. (novo)
3. Apagar espera seis segundos e dá para anular.
4. Abrir um aviso marca-o como visto.
5. Os avisos de segurança não se desligam pelo menu.

## Comunidades · `/grupos`
**Inteligência**
1. Abre nas novidades das tuas comunidades; sem nenhuma, abre em «Descobrir».
2. Os convites por responder vêm primeiro. (novo)
3. Depois vêm as que têm novidades.
4. Em «Descobrir», primeiro onde há amigos, interesses ou a tua terra. (novo)
5. Se não existir, oferece criá-la já com esse nome. (novo)

**Lógica**
1. O separador fica no endereço. (novo)
2. Sem resultado aqui, diz quantos há no outro separador. (novo)
3. Procura no nome, na descrição e no tema.
4. Um círculo é sempre secreto e só quem o criou convida. (novo)
5. O vazio de cada separador diz a verdade desse separador. (novo)

## Comunidade · `/grupos/:id`
**Inteligência**
1. Conta à chegada quantas publicações são novas.
2. Mostra os amigos que lá estão.
3. Assinala quem é novo por cá.
4. «Gerir» diz quantos assuntos esperam por ti.
5. A frase da capa não se repete ao lado se já se leu toda.

**Lógica**
1. Quem não é membro não vê o que é só de membros.
2. Os canais só abrem a membros, mesmo pelo endereço. (novo)
3. A pesquisa fecha ao mudar de separador.
4. Só a equipa vê «Gerir».
5. Só quem pertence publica ou marca eventos.

## Gerir comunidade · `/grupos/:id/gestao`
**Inteligência**
1. Abre onde há trabalho: pedidos primeiro, depois publicações. (novo)
2. Cada separador conta o que falta.
3. As etiquetas podem ser escolhidas por cada um, se deixares.
4. As regras ficam à vista enquanto decides.
5. Explica que as etiquetas não dão poderes.

**Lógica**
1. Apagar a comunidade pede o nome certo; se não for igual, avisa e não apaga. (novo)
2. Apagar uma etiqueta pede confirmação. (novo)
3. Ninguém mexe em quem tem cargo igual ou acima.
4. Só o dono apaga ou passa a comunidade.
5. Quem não administra recebe a razão, e não uma página partida.

## Canal · `/grupos/:id/canais/:chat`
**Inteligência**
1. O que está por ler fica a negrito e com número.
2. Uma menção troca o número por @.
3. Um canal de voz com gente di-lo.
4. A chamada do canal abre no topo da conversa.
5. Dá para marcar tudo como lido de uma vez.

**Lógica**
1. Num canal de difusão, só escreve quem administra.
2. Criar, editar e apagar canais é só da administração.
3. Apagar um canal pede confirmação.
4. Voltar leva à lista de canais, e não ao início.
5. Uma ligação para uma mensagem abre nela.

## Eventos · `/eventos`
**Inteligência**
1. O próximo encontro vem em grande.
2. Avisa se já vais a outro à mesma hora. (novo)
3. Diz quando um encontro está a acontecer agora. (novo)
4. Mostra que amigos vão.
5. Aproxima a próxima festa do calendário português.

**Lógica**
1. O separador fica no endereço. (novo)
2. Sem nada marcado, oferece combinar. (novo)
3. Cheio, o botão passa a «Esperar vaga».
4. Um encontro cancelado ou passado já não aceita respostas.
5. Os próximos ordenam-se pelo que está mais perto; os passados, pelo mais recente.

## Evento · `/eventos/:id`
**Inteligência**
1. Avisa se tens outro encontro à mesma hora, com ligação para ele. (novo)
2. Diz «A acontecer agora» enquanto dura. (novo)
3. Mostra o tempo previsto para lá.
4. Divide quem vai, quem espera, talvez e convidados.
5. Cria a conversa de quem vai.

**Lógica**
1. Só quem organiza edita ou cancela.
2. Cancelar pede confirmação e avisa quem ia.
3. Só vai para o calendário depois de haver dia.
4. A conversa é só para quem vai, talvez vá ou organiza.
5. Sem hora de fim, contam-se duas horas. (novo)

## Mensagens · `/mensagens`
**Inteligência**
1. Mostra o rascunho por enviar na própria linha.
2. As notas e os amigos online ficam à mão.
3. Sem conversa com esse nome, oferece procurar dentro das mensagens. (novo)
4. Pedidos, arquivo e trancadas só aparecem se existirem.
5. Diz quem está a escrever sem abrires a conversa.

**Lógica**
1. Quem não conheces vai para Pedidos.
2. As trancadas pedem desbloqueio.
3. O rascunho de uma conversa trancada ou secreta não aparece na lista.
4. Uma conversa silenciada não chama com a mesma cor.
5. Com tudo lido, dá a volta a «Todas». (novo)

## Conversa · `/mensagens/:id`
**Inteligência**
1. Marca onde começam as mensagens novas.
2. Num pedido, mostra o que têm em comum antes de decidires.
3. Junta as mensagens seguidas da mesma pessoa.
4. Oferece ir para o fim quando estás longe dele.
5. Diz quando sai a próxima mensagem agendada.

**Lógica**
1. Só marca como lido o que está mesmo à vista.
2. Carregar mensagens antigas não te tira do sítio.
3. Sem rede, a mensagem espera e segue depois.
4. O rascunho guarda-se ao sair.
5. Numa conversa secreta, tapa-se tudo quando sais da janela.

## Convite para conversa · `/convite/:code`
**Inteligência**
1. Explica o que os outros passam a ver antes de entrares.
2. Se falhar, diz a razão. (novo)
3. Se falhar, oferece tentar de novo. (novo)
4. Se falhar, oferece ir para as mensagens. (novo)
5. Depois de entrares, abre logo a conversa.

**Lógica**
1. Nunca se entra sem carregar no botão.
2. Voltar atrás não te põe outra vez no convite.
3. Quem está bloqueado não entra.
4. Uma conversa fechada não aceita ninguém.
5. Usar o convite duas vezes não te junta duas vezes.

## Diretos · `/diretos`
**Inteligência**
1. Primeiro onde estão amigos teus. (novo)
2. Depois onde há mais gente. (novo)
3. Sem diretos, propõe começar um.
4. Mostra os amigos que estão cá.
5. Diz quantas pessoas cabem em cada tipo.

**Lógica**
1. As repetições antigas ficam separadas do que está a acontecer e são reservadas ao titular autorizado; novas gravações suspensas até haver autorização verificável.
2. Uma secção vazia não aparece.
3. Escolhe-se quem pode entrar antes de começar.
4. Começa por «Amigos», e não por toda a gente.
5. Dentro de uma comunidade, fica só para ela.

## Direto · `/direto/:id`
**Inteligência**
1. As perguntas ficam marcadas, para nenhuma se perder.
2. As perguntas por responder vêm primeiro.
3. Quem pede a palavra vê o lugar na fila.
4. A grelha ajusta-se a quantos estão a falar.
5. Um comentário importante pode ficar no topo.

**Lógica**
1. Só o anfitrião dá e tira a palavra.
2. Terminar para todos pede confirmação.
3. Só escreve quem já entrou.
4. Se já estás noutra chamada, não entra sozinho.
5. Terminado, só o titular autorizado vê uma repetição antiga; novas gravações ficam suspensas.

## Moderação · `/moderacao`
**Inteligência**
1. O mais grave vem primeiro e, no mesmo grau, o mais antigo.
2. Assinala o que espera há mais de um dia. (novo)
3. Conta o que falta em cada separador. (novo)
4. Mostra se já houve decisões anteriores.
5. Junta as contas suspeitas, cada uma com as razões à vista.

**Lógica**
1. Só a equipa entra, e só para ela se pedem os dados. (novo)
2. Nenhuma medida segue sem explicação escrita.
3. Quem decidiu não analisa o recurso.
4. O separador fica no endereço. (novo)
5. Tudo fica no registo.

## Administração · `/administracao`
**Inteligência**
1. Primeiro o que espera pela equipa, depois os números.
2. Cada número compara-se com o período anterior; com poucos casos diz a diferença e não uma percentagem.
3. Mostra a que horas há mais gente, em hora de Portugal, para a equipa saber quando faz mais falta.
4. A ficha de uma conta junta casos, sinais, notas e o que já se fez, antes de alguém decidir.
5. É uma página à parte, com «Voltar ao site» sempre no topo, e uma só caixa leva a uma secção, conta ou comunidade.

**Lógica**
1. Só a equipa entra, e é o servidor que o garante em cada pedido.
2. Cargos, selos, sessões, avisos, pausas e sistema são só da administração.
3. Ninguém decide sobre si, e tudo o que se muda fica num registo que não se apaga.
4. Uma suspensão leva sempre uma explicação, chega à pessoa e tem recurso.
5. Nunca mostra conversas nem contactos: só somas e o que alguém denunciou.

## Definições · `/definicoes`
**Inteligência**
1. Procura também por outras palavras, como «senha» ou «escuro». (novo)
2. Cada linha diz o que se encontra lá dentro.
3. Agrupa pelo que a pessoa quer fazer.
4. O perfil está logo no topo, com «Editar».
5. A ajuda e os textos legais ficam no fim.

**Lógica**
1. Sem resultado, di-lo. (novo)
2. Limpar a pesquisa traz os grupos de volta. (novo)
3. Cada parte aparece num só grupo.
4. Um endereço que não existe volta aqui.
5. Acentos e maiúsculas não contam na pesquisa. (novo)

## Uma definição · `/definicoes/:sec`
**Inteligência**
1. Na Privacidade, começa por uma revisão do que está aberto.
2. O tempo de uso compara-se com a semana anterior.
3. «O que vês» mostra o que se aprendeu, para corrigires.
4. O tamanho do texto, o contraste e o movimento afinam-se por aparelho e veem-se logo.
5. A cópia dos dados pode ser para ler ou para outro programa.

**Lógica**
1. Cada escolha guarda-se logo.
2. Mudar a palavra-passe ou um contacto pede prova de quem és.
3. Apagar a conta pede o nome de utilizador e prova.
4. Os avisos do navegador só ficam ligados se ele autorizar.
5. Exportar pede pelo menos uma parte escolhida.

## Página que não existe · `*`
**Inteligência**
1. Sugere a página mais parecida com o que escreveste. (novo)
2. Percebe acentos e maiúsculas no endereço. (novo)
3. Percebe «comunidades», mesmo que o endereço seja outro. (novo)
4. Sem parecença, oferece a pesquisa. (novo)
5. Explica as duas razões mais prováveis.

**Lógica**
1. Só sugere se for mesmo parecido. (novo)
2. Nunca te leva a lado nenhum sem carregares.
3. Tem sempre a volta ao início.
4. Um endereço mal escrito não parte a página. (novo)
5. O menu continua disponível.

## Entrar · `/entrar`
**Inteligência**
1. Avisa na hora se a idade não chega ou se é preciso um responsável. (novo)
2. Propõe o nome de utilizador e diz se está livre.
3. Se tiver dono, sugere outros parecidos.
4. Mede a força da palavra-passe enquanto escreves, e o botão enche de água à medida que o formulário fica certo.
5. Mostra as contas que já usaste neste aparelho.

**Lógica**
1. Ler os Termos a meio não apaga o que escreveste. (novo)
2. A palavra-passe e os códigos nunca ficam guardados. (novo)
3. Depois de entrares, abre a página que querias.
4. Nunca revela se um contacto tem conta.
5. Quem já entrou não volta a ver esta página, a não ser para juntar outra conta.

## Sobre · `/sobre`
**Inteligência**
1. Começa por três frases que chegam para perceber.
2. Explica o nome.
3. Diz o que se faz aqui com cinco verbos.
4. Diz no que não cede.
5. Acaba com o caminho para criar conta.

**Lógica**
1. Abre sem conta.
2. Só fala do que existe mesmo.
3. As ligações são confirmadas por um teste.
4. Não leva data, porque não é um contrato.
5. Quem está por trás está no aviso legal, e só lá.

## Ajuda · `/ajuda`
**Inteligência**
1. Entende outras palavras, como «senha» ou «story».
2. Primeiro as perguntas com todas as palavras; depois, com alguma.
3. Com poucos resultados, abre logo as respostas.
4. Ignora palavras curtas que não ajudam.
5. Sem resposta, leva aos contactos.

**Lógica**
1. Abre sem conta, porque quem mais precisa pode não conseguir entrar.
2. Cada pergunta tem endereço próprio.
3. Um teste confirma que os botões citados existem.
4. Quem diz que a resposta não ajudou é levado aos contactos.
5. O número de resultados é dito a quem não vê o ecrã.

## Privacidade · `/privacidade`
**Inteligência**
1. Resume tudo em três frases.
2. Diz para que serve cada dado, um a um.
3. Diz quanto tempo se guarda cada coisa.
4. Explica o que é decidido por computador.
5. Leva direto a exportar ou apagar.

**Lógica**
1. Abre sem conta.
2. Só descreve o que a rede faz mesmo.
3. Cada uso tem a sua base legal.
4. O que falta preencher está assinalado.
5. Tem a data desde quando vale.

## Termos · `/termos`
**Inteligência**
1. Está em português que se entende.
2. Explica por que ordem se mostra o Início, com o peso de cada coisa. (novo)
3. Mostra as decisões possíveis da moderação.
4. Diz como a equipa fica a saber dos problemas.
5. Diz o que acontece se a rede fechar.

**Lógica**
1. Abre sem conta, antes de aceitares.
2. O que publicas continua teu.
3. Toda a decisão tem motivo e recurso.
4. Uma mudança importante traz aviso.
5. Aplica-se a lei portuguesa, sem tirar direitos a quem vive fora.

## Regras da comunidade · `/regras`
**Inteligência**
1. Começa pela regra do bom vizinho.
2. Separa o que é grave do que não é para aqui.
3. Explica cada regra com o que ela significa.
4. Tem os números de apoio para quem está em risco.
5. Diz que discordar é bem-vindo.

**Lógica**
1. Abre sem conta.
2. Quem é denunciado não sabe por quem.
3. A consequência depende da gravidade e da repetição.
4. O perigo imediato manda sempre para o 112.
5. Cada endereço de secção abre nela.

## Cookies · `/cookies`
**Inteligência**
1. Diz o nome de cada cookie.
2. Diz quanto tempo dura cada um.
3. Explica o que fica no aparelho além dos cookies.
4. Explica porque não há faixa a tapar o ecrã.
5. Avisa do que se perde ao apagar.

**Lógica**
1. Abre sem conta.
2. Só se usa o necessário.
3. Não há publicidade nem estatística de terceiros.
4. Outro uso obriga a perguntar primeiro.
5. Os formulários guardados a meio também estão declarados. (novo)

## Direitos de autor · `/direitos-de-autor`
**Inteligência**
1. Leva à denúncia já com o motivo escolhido.
2. Lista o que escrever para se decidir depressa.
3. Explica o que fazer se te retiraram algo.
4. Desfaz enganos comuns, como «basta dizer o autor».
5. Sugere partilhar a ligação original.

**Lógica**
1. Abre sem conta.
2. O que crias é teu sem registo.
3. Decide sempre uma pessoa.
4. Há sempre recurso.
5. A denúncia falsa repetida também tem consequência.

## Contactos · `/contactos`
**Inteligência**
1. Manda primeiro à Ajuda, que responde logo.
2. Separa pessoas, denúncias e autoridades.
3. Diz a quem mais te podes queixar.
4. Mostra o caminho com conta e sem conta.
5. Lembra o 112 no resumo.

**Lógica**
1. Abre sem conta.
2. Responde uma pessoa, não uma máquina.
3. Um contacto por preencher está assinalado, não inventado.
4. As denúncias têm formulário próprio.
5. Diz em que línguas responde às autoridades.

## Aviso legal · `/aviso-legal`
**Inteligência**
1. Diz porque a lei obriga a esta página.
2. Junta a identificação numa só lista.
3. Dá crédito aos mapas, ao tempo e às letras.
4. Leva à página de direitos de autor.
5. O registo só aparece se houver um.

**Lógica**
1. Abre sem conta.
2. Os dados do dono vêm de um só ficheiro.
3. O que falta está assinalado, nunca inventado.
4. O que cada pessoa publica pertence a essa pessoa.
5. As licenças de terceiros estão identificadas.

## Licenças · `/licencas`
**Inteligência**
1. A lista de código faz-se sozinha em cada publicação.
2. Separa o que chega ao navegador do que só corre no servidor.
3. O texto de cada licença só se abre quando se pede.
4. Diz para que serve cada letra.
5. Leva à origem de cada peça.

**Lógica**
1. Abre sem conta e também sem JavaScript.
2. Um pacote sem texto de licença faz falhar os testes.
3. Só entram licenças que alguém já leu e aceitou.
4. Cada letra tem o autor na página e junto do ficheiro.
5. Textos iguais guardam-se uma só vez.

## Denunciar · `/denunciar`
**Inteligência**
1. Avisa se a ligação não é do Largo. (novo)
2. Vem com a ligação e o motivo já escolhidos, se os trouxeres.
3. Denunciar abuso de menores pode ser anónimo.
4. Dá um código para veres o estado depois.
5. Põe os números de urgência antes do formulário.

**Lógica**
1. Ir ler as regras a meio não apaga o que escreveste. (novo)
2. O nome e o email não ficam guardados no navegador. (novo)
3. Depois de enviada, o que escreveste sai do navegador. (novo)
4. Não segue sem motivo nem sem confirmares que é verdade.
5. Quem consulta o código vê o estado, e nunca quem denunciou.

## Apagar conta · `/apagar-conta`
**Inteligência**
1. Identifica o Lusorae e a finalidade da página antes da autenticação.
2. Distingue a versão demonstrativa do serviço real.
3. Explica a exportação prévia e as consequências do apagamento.
4. Apresenta a via para entrar na conta e regressar ao pedido.
5. Explica a limitação atual de recuperação de acesso sem inventar contactos.

**Lógica**
1. As instruções são acessíveis sem uma sessão da aplicação; mantém-se o gate externo da beta.
2. O formulário exige sessão válida, confirmação de identidade própria e os controlos de prova existentes.
3. O servidor não aceita um identificador de uma conta alheia para apagamento.
4. A intenção de regresso é fixa e não autoriza redirecionamentos arbitrários.
5. O sucesso só é mostrado depois de o servidor confirmar a operação.

## Ver sem conta · `/ver/:token`
**Inteligência**
1. Mostra a publicação como na aplicação, com fotografias, vídeos e som, sem pedir conta.
2. Diz a quem chega que foi o autor que abriu a página, e o que fica por ver.
3. Quem já tem sessão vê logo o botão para abrir na aplicação.
4. Depois de entrar ou de criar conta, a pessoa vai dar ao que veio ver.
5. Num perfil aberto, junta só as publicações que são apenas dessa pessoa.

**Lógica**
1. Só o autor adulto, com a conta ativa e sem perfil privado, abre ou renova a ligação, e só ao que é dele.
2. A cada pedido o servidor volta a confirmar a audiência, a conta e o prazo de 30 dias.
3. Fechada, caducada ou inventada, a ligação responde sempre o mesmo.
4. Comunidades, pessoas marcadas, conteúdo sensível, partilhas e encontros nunca passam por aqui.
5. Um ficheiro só é entregue se estiver à vista nessa ligação; o identificador sozinho não chega.

## Encontro ou chamada sem conta · `/visita/:token`
**Inteligência**
1. Reconhece se a ligação é de um encontro ou de uma chamada e mostra só o que interessa a cada um.
2. Lembra-se, neste navegador, de quem respondeu, para se poder mudar de ideias sem recomeçar.
3. Quem já tem sessão e pode ver aquilo por dentro tem logo o botão para abrir com a sua conta.
4. Enquanto ninguém entra na chamada, espera e bate à porta sozinha assim que alguém chega.
5. Se a rede falhar, volta a tentar por si e diz o que se passa.

**Lógica**
1. Só quem organiza o encontro ou abriu a chamada liga e desliga a ligação.
2. Numa chamada ninguém entra sem que alguém de dentro, com poder para isso, deixe.
3. O sítio do encontro e o acesso só aparecem a quem disse que vai.
4. Quem entra declara ter 18 anos ou mais, e uma chamada com menores não aceita pessoas sem conta.
5. As respostas apagam-se sete dias depois do encontro e o nome de quem entra numa chamada sai com a pessoa.
