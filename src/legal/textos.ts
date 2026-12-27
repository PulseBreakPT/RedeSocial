// Os textos legais. Só está aqui o que o Largo faz mesmo: quem mudar o motor (o que guarda, por quanto tempo, com quem
// partilha, como ordena o Início) atualiza estas linhas, o identificador e o arquivo versionado em docs/conformidade/versoes-legais. Ligações: [texto](/caminho).
import { BRAND } from '../brand';
import { OWNER } from './dono';

export type Block = string | { list: string[] } | { rows: [string, string][] };
export interface Doc { /** Explica, sem valor de contrato: não leva data. */ guide?: true; path: string; title: string; lead: string; short: string[]; parts: { id: string; title: string; body: Block[] }[] }
/** Marca o que falta preencher: a página mostra-o em destaque. */
export const MISSING = '⟦Por preencher⟧';
const or = (...v: string[]) => v.find(Boolean) || MISSING, mail = (v: string) => (v ? `[${v}](mailto:${v})` : MISSING);
export const CONTACT = mail(OWNER.email);
const PRIVACY = mail(OWNER.privacy || OWNER.email), AUTHORITIES = mail(OWNER.authorities || OWNER.email);
const CNPD = '[CNPD](https://www.cnpd.pt/)', ANACOM = '[ANACOM](https://www.anacom.pt/)';

const privacy: Doc = {
  path: '/privacidade', title: 'Política de privacidade', lead: 'Que dados guardamos, para quê, durante quanto tempo e o que podes fazer com eles.',
  short: ['Não vendemos dados, não há publicidade e não usamos estatísticas de terceiros.', 'Guardamos o que escreves e o que é preciso para a rede funcionar e ser segura.', 'Podes levar uma cópia do que é teu ou apagar a conta quando quiseres, nas Definições.'],
  parts: [
    { id: 'quem', title: 'Quem é responsável', body: [`O responsável pelos teus dados é ${or(OWNER.name)}, com morada em ${or(OWNER.address)}. Para qualquer assunto sobre dados pessoais, escreve para ${PRIVACY}.`] },
    { id: 'dados', title: 'Que dados guardamos', body: [{ rows: [
      ['Conta', 'Nome, nome de utilizador, data de nascimento e o email ou telemóvel com que te registas. A palavra-passe fica transformada de maneira a que ninguém a consiga ler.'],
      ['Perfil', 'O que quiseres juntar: fotografia, apresentação, terra, trabalho, pronomes e ligações.'],
      ['O que fazes na rede', 'Publicações, histórias, comentários, reações, mensagens, ficheiros, álbuns, cápsulas do tempo, interesses que escolhes, comunidades, encontros, amizades e quem segues ou bloqueias.'],
      ['Uso', 'As publicações e histórias que já viste, os minutos de uso por dia e a última vez que cá estiveste, para te mostrar o que perdeste.'],
      ['Segurança', 'Endereço IP, dispositivo e navegador de cada sessão aberta, denúncias, decisões da moderação e notas que a equipa tenha escrito sobre a conta. Podes pedir para as ler.'],
      ['Localização', 'Só se a partilhares: a posição que envias numa conversa ou mostras aos amigos. O tempo que aparece no Início usa a terra que escreveste no perfil, e nunca a posição do aparelho.'],
    ] }, 'A data de nascimento serve para calcular o escalão etário declarado e lembrar os teus anos; por si só não comprova a idade real. A visibilidade do dia e do mês depende das tuas definições.', 'Os novos PNG e WebP enviados como fotografias na beta real são verificados e perdem os blocos EXIF e, respetivamente, texto incorporado ou XMP antes de serem guardados; podem incluir outros metadados. O JPEG normal é recriado no navegador e a beta real recusa JPEG com segmentos EXIF, XMP, IPTC, comentários ou miniaturas incorporadas não aceites; a fotografia JPEG ou WebP tem limite de 12 MB para proteger a capacidade do servidor. Se esta alteração comprometer credenciais de origem incorporadas, o envio é recusado. Ficheiros enviados como anexos originais, outros formatos e imagens mais antigas podem conservar localização, identificação do aparelho ou outras informações incorporadas. Revê o ficheiro antes de o partilhares; retirar metadados não torna uma imagem anónima. As informações incorporadas de autoria e licença também podem ser afetadas. Não publiques uma cópia alterada quando a licença ou o autor exigir a sua conservação; inclui os créditos devidos quando permitido.', 'Se escreveres sobre a tua saúde, religião, política ou vida íntima, essa informação fica visível para quem escolheres. Pensa nisso antes de publicares. Não usamos esses temas para te classificar nem para te mostrar publicidade.'] },
    { id: 'por-defeito', title: 'Privacidade ao criar conta', body: ['As novas contas reais começam privadas. O nome e o nome de utilizador permitem encontrar-te; os campos opcionais de cidade, trabalho, pronomes e ligações começam visíveis apenas para ti. A presença e as confirmações de leitura começam desligadas, e as mensagens, menções e convites ficam limitados aos amigos. As definições anteriores não são alteradas automaticamente. Quando restringes quem te pode escrever diretamente, as novas mensagens e as entregas agendadas ficam sujeitas à tua escolha atual, mesmo nas conversas existentes. O histórico não é apagado por essa alteração.', 'Podes rever as escolhas em [Definições de privacidade](/definicoes/privacidade). As proteções adicionais para menores continuam a aplicar-se.'] },
    { id: 'porque', title: 'Para que os usamos', body: [{ rows: [
      ['Fazer funcionar a tua conta', 'Mostrar o que publicas a quem escolheste, entregar mensagens, avisar-te. Base legal: o contrato que fazes connosco ao criares conta (RGPD, art. 6.º, n.º 1, b).'],
      ['Ordenar o Início', 'Pôr primeiro a tua gente e os assuntos de que gostas. Base legal: o mesmo contrato. Podes escolher o separador Recente, que segue só a hora.'],
      ['Perceber se a rede funciona', 'Contar quantas pessoas voltam, fazem uma amizade ou têm resposta. Nestes painéis de qualidade, a equipa autorizada vê totais agregados apenas quando existem pelo menos dez participantes na amostra relevante; não recebe a lista de participantes. Agregação por si só não garante anonimização. A gestão de contas, pedidos e segurança tem acessos operacionais distintos e limitados. Base legal: o interesse legítimo de melhorar o Largo (art. 6.º, n.º 1, f). Podes opor-te por email.'],
      ['Manter a rede segura', 'Travar burlas, contas falsas e abusos, e analisar denúncias. Base legal: o interesse legítimo de proteger as pessoas (art. 6.º, n.º 1, f) e, na resposta a denúncias, a obrigação legal (alínea c).'],
      ['Localização, câmara, microfone e notificações no aparelho', 'Só com a tua autorização, que o navegador te pede e que podes retirar quando quiseres (alínea a). No mapa de amigos, apenas adultos decidem partilhar a zona aproximada durante até 24 horas com os amigos escolhidos; podes parar a partilha a qualquer momento. Nas conversas, a localização do dispositivo só pode ser partilhada diretamente entre dois amigos adultos ativos. A localização pontual expira em 24 horas; a partilha em direto acaba no prazo escolhido (até 8 horas), pode ser retirada antes e não é reencaminhável na aplicação. Fechar a conversa ou ocultar a página interrompe a recolha; se não houver rede para comunicar a interrupção, o último ponto pode permanecer até ao termo do prazo. Nas publicações, os locais estruturados são reservados a adultos e ficam ocultos quando identificam pessoas menores ou de idade desconhecida. As coordenadas do aparelho são reduzidas a uma zona aproximada; a localização só é revelada após confirmação separada.'],
      ['Cumprir a lei', 'Responder a ordens de tribunais e autoridades (alínea c).'],
    ] }, 'O nome, a data de nascimento e um contacto são obrigatórios: sem eles não conseguimos criar a conta. O resto é opcional.'] },
    { id: 'automatico', title: 'O que é decidido por computador', body: ['A ordem do Início é calculada a partir das pessoas com quem mais falas e reages, dos assuntos em que mostras interesse, de quão recente é a publicação e da conversa que gerou. Das mensagens conta só quantas trocaste com cada pessoa, nunca o que dizem.', 'Há também uma deteção automática, que procura palavras e expressões no texto das publicações, dos comentários e das histórias. Procura possíveis burlas, ameaças, ódio, ataques a pessoas, perigo para menores, conteúdo sexual, mentiras perigosas sobre saúde ou eleições, venda de drogas, armas ou documentos falsos, spam e pessoas em risco. Não lê mensagens. Nunca apaga nem suspende sozinha: só chama uma pessoa da equipa, que decide.', 'Quando escreves que não estás bem, o teu aparelho mostra-te contactos de apoio.'] },
    { id: 'partilha', title: 'Com quem partilhamos', body: ['Com as outras pessoas da rede, conforme o público que escolhes em cada publicação e nas definições de privacidade. Além delas, alguns serviços recebem o mínimo para a rede funcionar:', { rows: [
      ['Alojamento', `${or(OWNER.host)}, onde ficam guardados os dados.`],
      ['Email e SMS', 'O teu contacto e o texto da mensagem, quando te enviamos um código ou um aviso.'],
      ['Google e Apple', 'Só se escolheres entrar com uma dessas contas. Recebemos delas um identificador, o nome e o email.'],
      ['OpenStreetMap', 'Quando abres um mapa, o teu navegador pede as imagens diretamente e esse serviço recebe o teu endereço IP e a área geográfica dos mosaicos pedidos. O mapa de amigos é opcional, só para adultos, usa pontos aproximados e a lista funciona sem carregar o mapa externo.'],
      ['Meteorologia (MET Norway e Open-Meteo)', 'Recebem o nome ou as coordenadas da terra, pedidos pelo nosso servidor. Não ficam a saber quem és.'],
      ['Notificações', 'Se as ligares, passam pelo serviço do teu navegador (Google, Apple ou Mozilla).'],
      ['Chamadas', 'O som e a imagem vão, sempre que possível, diretamente entre os participantes, que por isso podem ver o endereço IP uns dos outros. Para ligar os aparelhos é usado um servidor da Google.'],
      ['Inteligência artificial', 'Os resumos de conversas não secretas e sugestões de resposta usam regras do nosso servidor, sem envio do texto à Anthropic. Rascunhos e outros textos livres ficam excluídos da IA externa. Quando disponível, podes traduzir texto no próprio navegador; se a tradução local não existir, só uma publicação pública autorizada no servidor e sem sinal conhecido de sensibilidade pode ser enviada para tradução externa, se esse serviço estiver ligado. As perguntas na pesquisa são tratadas no nosso servidor, que extrai respostas das publicações que podes consultar; nem a pergunta nem as fontes são enviadas a um fornecedor externo de IA. Os pedidos de apoio reconhecidos encaminham para ajuda humana. Os filtros de sensibilidade da tradução externa não reconhecem todas as situações.'],
    ] }, 'Alguns destes serviços estão fora da União Europeia, sobretudo nos Estados Unidos. Nesses casos, a transferência tem de assentar numa decisão de adequação da Comissão Europeia ou em cláusulas contratuais-tipo. Podes pedir-nos mais informação sobre isso.', 'Só entregamos dados a autoridades quando a lei o exige.'] },
    { id: 'tempo', title: 'Durante quanto tempo', body: [{ rows: [
      ['Conta e o que publicas', 'Até apagares cada coisa ou a conta.'],
      ['Álbuns e cápsulas a várias mãos', 'Até serem apagados. Se saíres ou apagares a conta, o que lá puseste sai contigo.'],
      ['Mensagens', 'Até as apagares. Se apagares a conta, as que enviaste ficam com quem as recebeu, sem o teu nome. Localizações do dispositivo têm expiração própria e são retiradas antes se perderem autorização.'],
      ['Sessões, com IP e dispositivo', 'Até saíres, ao fim de 30 dias sem utilização ou, no máximo, 90 dias desde a entrada.'],
      ['Códigos de entrada', '10 minutos.'],
      ['Notificações', '90 dias.'],
      ['Publicações que já viste', '60 dias.'],
      ['Histórias que viste, respostas e reações a histórias', 'Enquanto a história e a tua conta existirem. Estes registos saem quando a história ou a tua conta é apagada. Uma história arquivada pode continuar a ter estes registos.'],
      ['Pedidos de amizade', 'Sem resposta, 60 dias. Recusados, 30 dias, para que a mesma pessoa não volte logo a pedir.'],
      ['O teu @ antigo', '30 dias depois de o mudares, para que as ligações antigas continuem a chegar ao teu perfil.'],
      ['Comentários em diretos', '7 dias.'],
      ['Denúncias e decisões', '730 dias depois da decisão, mesmo que a conta seja apagada, para travar abusos repetidos e responder a recursos.'],
      ['Contacto de quem denuncia sem conta', '182 dias depois da decisão.'],
    ] }] },
    { id: 'direitos', title: 'Os teus direitos', body: [{ list: ['**Ver e levar** uma cópia dos teus dados, em [Definições, Os teus dados](/definicoes/dados). A exportação de atividade inclui as tuas visualizações e interações com histórias.', '**Corrigir** o que estiver errado, no teu perfil.', '**Apagar** a conta, em [Definições, Conta](/definicoes/conta).', '**Limitar** ou **opor-te** a um uso, incluindo ao que fazemos por interesse legítimo.', '**Retirar** uma autorização que deste, sem efeito no que já foi feito.', '**Pedir que uma pessoa reveja** uma decisão que te afete.'] }, `Para o que não der para fazer sozinho, escreve para ${PRIVACY}. Respondemos no prazo de um mês. Se achares que não tratámos bem os teus dados, podes queixar-te à ${CNPD}, a autoridade portuguesa de proteção de dados.`] },
    { id: 'menores', title: 'Menores', body: ['A idade mínima prevista pelas regras internas da rede é 13 anos. Em Portugal, os 13 anos para consentir autonomamente no tratamento de dados têm um âmbito legal específico; isso não equivale a uma idade geral de acesso a redes sociais. A proteção voluntária até aos 18 anos inclui conta privada e restrições de contacto. As novas marcações de menores em publicações exigem aceitação; enquanto pendentes, a identidade marcada não é mostrada a outras pessoas além de quem publicou e de quem foi marcado. Depois, essa identidade só aparece a quem também tiver acesso à publicação e for amigo da pessoa menor. A aceitação de uma marcação não equivale à autorização jurídica para publicar uma fotografia.', 'Na beta privada real não existe ainda uma forma validada de comprovar a responsabilidade parental. O servidor não ativa supervisões nem concede poderes de ligações antigas sem prova; quem declarou ter menos de 18 anos não pode publicar ou conversar enquanto essa validação estiver em falta. Os pedidos de apoio continuam acessíveis em [Definições, Apoio e pedidos](/definicoes/apoio). A demonstração com dados fictícios apenas simula a supervisão.', 'Enquanto a supervisão real estiver suspensa, não é dado ao adulto acesso ao histórico de uso, lista de amigos ou avisos de encontros com base numa relação parental não verificada. Uma futura ativação exige prova proporcional, alternativas e revisão de segurança; não recolhemos documentos ou biometria para esse efeito nesta beta.', `Se suspeitares que uma conta declara a idade errada, [denuncia-a](/denunciar). A informação será analisada e serão tomadas as medidas adequadas, respeitando o direito a contestação e eventuais obrigações de conservação.`] },
    { id: 'seguranca', title: 'Segurança', body: ['Tens verificação em dois passos, chaves de acesso e a lista de sessões abertas nas Definições. As conversas secretas são cifradas entre os aparelhos, e nem nós as conseguimos ler. As outras mensagens ficam no servidor e não têm essa proteção.', 'Se houver uma fuga de dados com risco para as pessoas, avisamos a CNPD em 72 horas e, se o risco for elevado, avisamos-te também.'] },
    { id: 'mudancas', title: 'Mudanças', body: ['Se mudarmos algo importante nesta política, recebes um aviso dentro da rede.'] },
  ],
};

const terms: Doc = {
  path: '/termos', title: 'Termos e condições', lead: `O acordo entre ti e o ${BRAND}, em português que se entende.`,
  short: ['É gratuito e serve para conviver. Não é para vender nem para fazer publicidade.', 'O que publicas continua a ser teu.', 'Quem quebra as regras pode perder conteúdo ou a conta, sempre com explicação e direito a recurso.'],
  parts: [
    { id: 'servico', title: 'O serviço', body: [`O ${BRAND} é uma rede social para a comunidade portuguesa, dedicada ao convívio. É gratuita, sem publicidade e sem contas de empresa. O responsável está identificado no [aviso legal](/aviso-legal).`, 'Ao criares uma conta real, confirmas expressamente a versão destes termos e das [regras da comunidade](/regras). A [política de privacidade](/privacidade) explica o tratamento dos teus dados: aceitar os termos não equivale a consentir em todos os tratamentos. Quando houver mudanças significativas, é criado um aviso na lista da tua conta; este aviso por si só não significa que leste ou aceitaste a nova versão.'] },
    { id: 'conta', title: 'A tua conta', body: [{ list: ['A regra interna prevê uma idade mínima de 13 anos. A rede está em beta privada; para quem declara ter 13 a 17 anos, publicar e conversar ficam bloqueados até existir um processo seguro de validação da responsabilidade parental. A mera escolha de uma conta adulta não autoriza acesso.', 'Dá a tua data de nascimento verdadeira e não te faças passar por outra pessoa.', 'Protege a tua palavra-passe. Se achares que alguém entrou na tua conta, termina as sessões nas Definições e muda-a.', 'Podes fazer uma pausa ou apagar a conta quando quiseres, sem dares explicações.'] }] },
    { id: 'conteudo', title: 'O que publicas', body: ['O que publicas é teu e é da tua responsabilidade. Para o podermos mostrar, dás-nos uma autorização gratuita e não exclusiva para o guardar, adaptar ao formato de cada ecrã e apresentar a quem escolheste. Essa autorização termina quando apagas o conteúdo, exceto no que outras pessoas já receberam ou guardaram, como as mensagens.', 'Publica só o que tens direito a publicar. Pede autorização antes de mostrares outras pessoas, sobretudo crianças.'] },
    { id: 'moderacao', title: 'O que não é permitido e como moderamos', body: ['Não é permitido conteúdo ilegal nem o que vai contra as [regras da comunidade](/regras).', { rows: [
      ['Como sabemos', 'Por denúncias, de quem tem conta e [de quem não tem](/denunciar), e por uma deteção automática que procura [sinais no texto](/privacidade#automatico) de burla, ameaças, ódio, ataques a pessoas, perigo para menores, conteúdo sexual, spam e pessoas em risco. Pode enganar-se, por isso quem decide é sempre uma pessoa.'],
      ['Quem decide', 'Sempre uma pessoa da equipa. O computador só chama a atenção: não apaga nem suspende sozinho.'],
      ['O que pode acontecer', 'Aviso, marcação como conteúdo sensível, remoção do conteúdo, suspensão de 7 ou de 30 dias, ou encerramento da conta. Pesa a gravidade, a intenção e se já aconteceu antes.'],
      ['O que ficas a saber', 'Recebes a decisão e o motivo em [Definições, Denúncias e recursos](/definicoes/casos). Quem denunciou também sabe o resultado.'],
    ] }, 'As comunidades têm quem as administre e podem ter regras próprias, desde que não contrariem estas.'] },
    { id: 'recurso', title: 'Se não concordares com uma decisão', body: ['Podes recorrer, de graça, em [Definições, Denúncias e recursos](/definicoes/casos), mesmo com a conta suspensa. Se denunciaste algo e a equipa decidiu não agir, também podes pedir revisão. Sem conta, usa o código privado de acompanhamento em [Denunciar conteúdo](/denunciar). Um recurso aceite nesse caso reabre a denúncia: não aplica uma sanção automática. Sempre que a equipa tiver mais do que uma pessoa elegível, quem analisa o recurso não é quem decidiu.', `Podes também queixar-te à ${ANACOM}, que coordena os serviços digitais em Portugal, ou ir a tribunal.`] },
    { id: 'inicio', title: 'Como escolhemos o que vês', body: ['No separador Para ti, a ordem depende, por esta importância, de:', { list: ['quem é (30%): amigos, favoritos, comunidades tuas e pessoas com quem mais falas e reages;', 'de que fala (25%): assuntos de que mostraste gostar, ou que pediste para ver mais ou menos;', 'quando foi (20%): o que é recente aparece antes;', 'a conversa que gerou (15%), sobretudo entre amigos teus, contando pessoas e não cliques repetidos;', 'variedade (10%): quem tens visto menos ganha vez.'] }, 'Estes pesos são um ponto de partida e podem ser afinados. Antes deles vem sempre a privacidade: o que não podes ver, ou é de alguém bloqueado, nem entra na conta.', 'Ninguém pode pagar para aparecer mais. Em cada publicação, «Porque estou a ver isto?» mostra-te os motivos. Em [Definições, O que vês](/definicoes/feed) mudas os assuntos, e o separador Recente mostra tudo por ordem de chegada, sem escolha nossa.'] },
    { id: 'responsabilidade', title: 'O que podes esperar de nós', body: ['Fazemos o possível para que a rede funcione bem e sem falhas, mas não o podemos garantir sempre. Guarda cópia do que for importante para ti.', 'Não controlamos o que cada pessoa publica antes de aparecer. Quando nos avisam de conteúdo ilegal, analisamos e agimos. Nada nestes termos retira direitos que a lei te dá, nem afasta a nossa responsabilidade quando a lei não o permite.'] },
    { id: 'mudancas', title: 'Mudanças e fim', body: ['Se mudarmos estes termos de forma importante, recebes um aviso dentro da rede. Se não concordares, podes apagar a conta.', 'Se um dia a rede fechar, avisamos com antecedência para poderes levar os teus dados.'] },
    { id: 'lei', title: 'Lei aplicável', body: ['Aplica-se a lei portuguesa. Se fores consumidor e viveres noutro país da União Europeia, manténs a proteção que a lei desse país te dá, e podes recorrer aos tribunais de lá.'] },
  ],
};

const rules: Doc = {
  path: '/regras', title: 'Regras da comunidade', lead: 'Para que toda a gente se sinta à vontade para estar e conversar.',
  short: ['Trata os outros como tratarias um vizinho.', 'Discordar é bem-vindo. Humilhar, ameaçar ou enganar, não.', 'Se vires alguma coisa errada, denuncia. A outra pessoa não fica a saber que foste tu.'],
  parts: [
    { id: 'nunca', title: 'Nunca é permitido', body: [{ rows: [
      ['Abuso de menores', 'Conteúdo de exploração, abuso ou sexualização de crianças e condutas que as coloquem em risco. Os casos são prioritários; a equipa avalia as medidas de proteção e sanções adequadas e aciona as autoridades nas condições legais aplicáveis.'],
      ['Ameaças e violência', 'Ameaçar, incitar à violência, ou apoiar terrorismo.'],
      ['Ódio', 'Atacar alguém pela origem, cor, nacionalidade, religião, sexo, orientação sexual, identidade de género, deficiência ou idade.'],
      ['Bullying e assédio', 'Perseguir, humilhar, insultar de forma repetida, pôr de parte de propósito ou juntar gente contra uma pessoa. Se é contigo, vê [o que podes fazer](/ajuda#bullying).'],
      ['Imagens íntimas', 'Mostrar ou ameaçar mostrar imagens íntimas de alguém sem autorização, mesmo que sejam falsas.'],
      ['Burlas', 'Enganar para obter dinheiro, códigos, palavras-passe ou dados.'],
      ['Drogas, armas e outros crimes', 'Vender ou organizar o que a lei proíbe.'],
    ] }] },
    { id: 'evita', title: 'Também não é para aqui', body: [{ list: ['**Nudez e conteúdo sexual** explícito.', '**Violência gráfica**. Se tiver interesse público, marca-a como sensível.', '**Passar-se por outra pessoa**. Contas de humor têm de se perceber que o são.', '**Dados dos outros**, como morada, telefone ou documentos, sem autorização.', '**Informação falsa** que possa causar danos, por exemplo sobre saúde ou eleições.', '**Obras de outros** sem autorização.', '**Spam e vendas**. Esta rede é para conviver, não para fazer negócio.'] }, 'Se usares inteligência artificial para criar uma imagem ou um vídeo que pareça real, di-lo no texto da publicação.'] },
    { id: 'risco', title: 'Quando alguém está em risco', body: ['Em Portugal, se há perigo imediato, liga **112**; noutro país, usa os serviços de emergência locais. A denúncia na rede não substitui ajuda de emergência.', { list: ['**Linha 1411**, prevenção do suicídio e apoio psicológico, gratuita e a qualquer hora.', '**SOS Voz Amiga**, apoio emocional, das 15h30 à 0h30: 213 544 545.', '**SNS 24**, saúde e apoio psicológico: 808 24 24 24.', '**Violência doméstica**, gratuita e a qualquer hora: 800 202 148, ou SMS para o 3060.', '**APAV**, apoio à vítima, gratuita, nos dias úteis das 8h às 23h: 116 006.', '**SOS Criança**, para crianças e jovens, também em casos de bullying: 116 111.', '**Linha Internet Segura**, da APAV, nos dias úteis: 800 21 90 90.'] }, 'Se vires na rede uma publicação de alguém que pode magoar-se, denuncia com o motivo «Suicídio ou autolesão». Essas denúncias passam à frente. Pedir ajuda, falar de recuperação ou partilhar informação preventiva não é, por si só, uma infração. A deteção automática pode enganar-se: não é um diagnóstico. As sugestões individuais de apoio e proteção ficam na tua lista de avisos autenticada; não são enviadas por email nem por notificações push. [Informação oficial do SNS 24 sobre a linha 1411](https://www.sns24.gov.pt/pt/servico/linha-nacional-de-prevencao-do-suicidio/).'] },
    { id: 'acontece', title: 'O que acontece a quem não cumpre', body: ['Uma pessoa da equipa analisa e decide: aviso, remoção, suspensão de 7 ou 30 dias, ou encerramento da conta nos casos graves ou repetidos. Quem for afetado recebe o motivo e pode recorrer. Está tudo nos [termos](/termos#moderacao).', 'Muitas denúncias ao mesmo tempo não tornam um caso mais certo: amigos que denunciam a mesma coisa na mesma hora contam como um. Quem denuncia quase sempre sem razão passa menos à frente na fila, e quem fizer denúncias falsas de propósito e várias vezes pode também ser suspenso.', 'Quando houver informação que faça surgir suspeita de um crime que ameace a vida ou a segurança de pessoas, o procedimento prevê encaminhamento urgente, preservação proporcional de elementos e comunicação às autoridades quando a obrigação legal se aplique. Em perigo imediato, liga 112.'] },
  ],
};

const cookies: Doc = {
  path: '/cookies', title: 'Cookies e dados no aparelho', lead: 'O que fica guardado no teu navegador, e porquê.',
  short: ['Só usamos o que é preciso para a rede funcionar.', 'Não há cookies de publicidade nem de estatística.', 'Por isso não te pedimos autorização com uma faixa a tapar o ecrã.'],
  parts: [
    { id: 'cookies', title: 'Cookies', body: [{ rows: [
      ['contas', 'Mantém a tua sessão aberta. Dura até saíres, no máximo 90 dias.'],
      ['ida', 'Existe só enquanto entras com Google ou Apple, para confirmar que foste tu que pediste. Dura 10 minutos.'],
    ] }, 'Em ligações seguras os nomes começam por «__Host-».'] },
    { id: 'aparelho', title: 'O que fica no aparelho', body: ['Além dos cookies, o navegador guarda informação que te poupa trabalho. Fica no teu aparelho:', { list: ['aspeto, tamanho do texto e outras preferências;', 'se há uma conta aberta neste navegador, sem dizer qual, para o Largo abrir logo no sítio certo;', 'rascunhos de publicações, histórias e mensagens;', 'o que escreves ao criar conta ou ao denunciar, sem palavras-passe, apenas em memória até enviares, mudares de sessão ou fechares ou recarregares o separador;', 'mensagens e publicações por enviar quando ficas sem rede;', 'pesquisas recentes e guardadas apenas em memória durante a sessão do separador; procuras reconhecidas como pedidos de apoio não são adicionadas a essas listas. Os endereços consultados podem permanecer no histórico do próprio navegador;', 'o sítio da página onde ias, para lá voltares quando recarregas, só até fechares o separador;', 'as chaves das conversas secretas;', 'uma cópia do sítio e do que viste há pouco, para abrir mais depressa e sem rede.'] }] },
    { id: 'lei', title: 'Porque não pedimos autorização', body: ['A lei portuguesa (Lei n.º 41/2004, art. 5.º) dispensa o consentimento para o que é estritamente necessário ao serviço que pediste. Se um dia usarmos outra coisa, pedimos-te primeiro.'] },
    { id: 'apagar', title: 'Como apagar', body: ['Sai da conta e limpa os dados deste sítio nas definições do navegador. Perdes os rascunhos, as preferências e, se não as tiveres noutro aparelho, as chaves das conversas secretas.'] },
  ],
};

const contacts: Doc = {
  path: '/contactos', title: 'Contactos', lead: 'Uma pessoa lê o que nos escreves.',
  short: ['Muitas dúvidas já têm resposta na [Ajuda](/ajuda).', 'Para denunciar conteúdo, usa o formulário: chega mais depressa a quem decide.', 'Se há perigo imediato, liga 112.'],
  parts: [
    { id: 'pessoas', title: 'Para quem usa a rede', body: [`Escreve para ${CONTACT}. É o ponto único de contacto para utilizadores (Regulamento (UE) 2022/2065, art. 12.º). Quem responde é uma pessoa, não uma máquina.`, `Dados pessoais: ${PRIVACY}.`] },
    { id: 'denunciar', title: 'Para denunciar conteúdo', body: ['Com conta, usa «Denunciar» no menu de cada publicação, comentário, mensagem ou perfil. Sem conta, [usa este formulário](/denunciar).'] },
    { id: 'autoridades', title: 'Para autoridades', body: [`Ponto único de contacto para as autoridades dos Estados-Membros, a Comissão Europeia e o Comité Europeu dos Serviços Digitais (art. 11.º): ${AUTHORITIES}. Línguas: português e inglês.`] },
    { id: 'queixas', title: 'Queixas a outras entidades', body: [{ rows: [['Serviços digitais e moderação', ANACOM], ['Dados pessoais', CNPD], ['Crimes na internet', '[Gabinete Cibercrime, do Ministério Público](https://cibercrime.ministeriopublico.pt/)']] }] },
  ],
};

const legal: Doc = {
  path: '/aviso-legal', title: 'Aviso legal', lead: 'Quem está por trás desta rede.',
  short: ['A lei obriga a que estes dados estejam sempre à vista (Decreto-Lei n.º 7/2004, art. 10.º).'],
  parts: [
    { id: 'quem', title: 'Identificação', body: [{ rows: [['Nome', or(OWNER.name)], ['Morada', or(OWNER.address)], ['Email', CONTACT], ['NIF', or(OWNER.nif)], ...(OWNER.registry ? [['Registo', OWNER.registry] as [string, string]] : []), ['Alojamento', or(OWNER.host)]] }] },
    { id: 'autores', title: 'Direitos de autor', body: [`O nome, o símbolo e o desenho do ${BRAND} pertencem ao responsável. O que cada pessoa publica pertence a essa pessoa. Se usaram uma obra tua sem autorização, vê [o que podes fazer](/direitos-de-autor).`] },
    { id: 'terceiros', title: 'O que usamos de outros', body: [{ list: ['Mapas: © contribuidores do [OpenStreetMap](https://www.openstreetmap.org/copyright), licença ODbL.', 'Meteorologia: [MET Norway](https://api.met.no/) e [Open-Meteo](https://open-meteo.com/), licença CC BY 4.0.', 'Nomes de terras: [GeoNames](https://www.geonames.org/), licença CC BY 4.0.', 'Letras e código: feitos por muita gente, todos com autor e licença na página [Licenças](/licencas).'] }] },
  ],
};

const about: Doc = {
  guide: true, path: '/sobre', title: `Sobre o ${BRAND}`, lead: 'Uma rede social para a comunidade portuguesa, feita para conviver.',
  short: ['Para falar com quem conheces e combinar coisas fora do ecrã.', 'Sem publicidade, sem contas de empresa e sem nada à venda.', 'Para quem vive em Portugal e para quem está longe.'],
  parts: [
    { id: 'nome', title: 'Porquê este nome', body: ['O largo é onde a terra se encontra: dá para parar, conversar, ouvir as novidades e combinar o resto do dia. É essa a ideia.'] },
    { id: 'fazer', title: 'O que podes fazer', body: [{ rows: [
      ['Contar', 'Publicações, histórias que duram 24 horas, vídeos e notas curtas, para toda a gente, só para amigos ou só para os mais próximos.'],
      ['Falar', 'Mensagens, chamadas de voz e vídeo, e conversas secretas cifradas entre os aparelhos.'],
      ['Encontrar', 'Eventos para combinar o café, a festa da terra ou o jantar de anos, com quem vem e quem leva o quê.'],
      ['Pertencer', 'Comunidades com regras próprias, administradas por quem faz parte delas.'],
      ['Lembrar', 'Aniversários, dias festivos e recordações do que já passaram juntos.'],
    ] }] },
    { id: 'principios', title: 'No que não cedemos', body: [{ list: ['**As pessoas primeiro.** O Início começa pela tua gente, e ninguém pode pagar para aparecer mais.', '**Sabes sempre porquê.** Cada publicação diz porque te apareceu, e podes ver tudo só por ordem de chegada.', '**Os dados são teus.** Não os vendemos, e podes levá-los ou apagá-los quando quiseres.', '**Decide uma pessoa.** Nenhum conteúdo é apagado por um computador sozinho, e podes sempre recorrer.', '**O teu tempo conta.** Podes pôr um limite por dia, horas de silêncio e lembretes para fazer uma pausa.'] }] },
    { id: 'quem', title: 'Quem está por trás', body: ['Está tudo no [aviso legal](/aviso-legal). Se quiseres falar connosco, vê os [contactos](/contactos).'] },
    { id: 'comecar', title: 'Começar', body: ['É gratuito, a partir dos 13 anos. [Cria a tua conta](/entrar) ou vê primeiro as [perguntas frequentes](/ajuda).'] },
  ],
};

const authors: Doc = {
  guide: true, path: '/direitos-de-autor', title: 'Direitos de autor', lead: 'O que fazer quando usam uma obra tua, e o que ter em conta antes de publicares a dos outros.',
  short: ['O que crias é teu, sem precisares de o registar.', 'Se publicaram uma obra tua sem autorização, avisa-nos e analisamos.', 'Se retirarmos algo teu por engano, podes recorrer.'],
  parts: [
    { id: 'avisar', title: 'Usaram uma obra minha', body: ['[Faz uma denúncia por direitos de autor](/denunciar?motivo=direitos). Não precisas de ter conta. Para decidirmos depressa, escreve:', { list: ['qual é a obra, com uma ligação para o original, se houver;', 'que és quem a criou, ou que representas essa pessoa;', 'a ligação da publicação ou do perfil onde ela está;', 'se pedes que seja retirada ou que passe a ter o teu nome.'] }, 'Uma pessoa da equipa analisa e responde-te com a decisão.'] },
    { id: 'retirado', title: 'Retiraram uma publicação minha', body: ['Recebes o motivo em [Definições, Denúncias e recursos](/definicoes/casos), e é lá que podes recorrer. Explica porque a podias publicar: por exemplo, porque a obra é tua, tens autorização ou a lei permite esse uso.'] },
    { id: 'antes', title: 'Antes de publicares', body: [{ list: ['**Dizer quem é o autor não chega.** Se a obra não é tua, em regra precisas de autorização.', '**Uma fotografia encontrada na internet** tem quase sempre dono.', '**Música, filmes e jogos** também estão protegidos, mesmo em partes curtas.', '**Citar, criticar ou fazer uma paródia** pode ser permitido, dentro dos limites da lei e com o nome do autor.', '**Partilhar uma ligação** para a página original é quase sempre o caminho mais simples.'] }] },
    { id: 'repetido', title: 'Quem o faz várias vezes', body: ['Quem publicar repetidamente obras de outros sem autorização pode ver a conta suspensa ou encerrada, como dizem os [termos](/termos#moderacao).'] },
    { id: 'falsas', title: 'Denúncias falsas', body: ['Denunciar uma obra que sabes que não é tua prejudica quem a publicou. Quem o fizer de propósito e várias vezes também pode ser suspenso.'] },
  ],
};

export const DOCS: Doc[] = [about, privacy, terms, rules, cookies, authors, contacts, legal];
