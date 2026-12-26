// As palavras que pedem atenção. Umas mostram logo com quem falar, a quem escreveu. Outras chamam uma pessoa da equipa. Nenhuma apaga nada sozinha.
import { fold } from './text';

const SWAP: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' };
/** O texto como se lê: sem acentos nem letras escondidas, e sem os truques de quem escreve «m4t4r», «m.a.t.a.r» ou «mataaar». */
export const plain = (text: string) => fold(text).replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, '').replace(/(?<=\p{L})[013457@$](?=\p{L})/gu, (k) => SWAP[k]!).replace(/(?<![\p{L}\p{N}])(?:\p{L}[.\-_*]){2,}\p{L}(?![\p{L}\p{N}])/gu, (k) => k.replace(/[.\-_*]/g, '')).replace(/(\p{L})\1{2,}/gu, '$1').replace(/[ \t]+/g, ' ');
const whole = (l: string[], flags = 'u') => new RegExp(`(?<![\\p{L}\\p{N}])(?:${l.join('|')})(?![\\p{L}\\p{N}])`, flags);
/** O fim de uma frase: «já não aguento mais.» não é «já não aguento mais este calor». */
const END = '(?=\\s*(?:[.!…,;\\n]|$))';

// ---------- exageros de conversa ----------
const SAYING = whole([
  'morr(?:er|o|i|emos|ia) (?:a|de) (?:tanto )?(?:rir|riso|calor|frio|fome|sede|sono|vergonha|saudades?|medo|tedio|ciumes?|inveja|curiosidade|cansaco|amor(?:es)?|paixao|vontade|ansiedade|nervos|velh[oa]|felicidade|alegria|orgulho|pena|susto|raiva|nojo)', 'morrer na praia', '(?:bate|bateu|batia)-me (?:a|ao|aos|as|n[oa]s?) (?:porta|janela|xadrez|cartas|sueca|bisca|poquer|poker|damas|domino|tenis|ping|playstation|consola|jogo|corrida|ombro)',
  '(?:prefiro|preferia|mais valia) morrer (?:a|do que) \\p{L}+', '(?:mat(?:ar|o|a|ou|ei)-(?:me|te|se|nos)|(?:me|te|se) (?:matar|mato|matei)|-me matar) (?:a|de|com) (?:tanto )?(?:estudar|estudo|trabalh(?:ar|o)|treinar|correr|rir|riso|subir|limpar|cozinhar|cansaco|calor|fome)',
], 'gu');
const calm = (text: string) => plain(text).replace(SAYING, ' ');

// ---------- quem está em risco ----------
const WANT = '(?<!(?:nao|nunca) )(?:quero|queria|vou|penso (?:muito |tanto |so )?em|pensar em|pensei em|tenho pensado em|(?:estou|ando) a pensar em|apetece-me|so me apetece|(?:tenho|tive|da-me) vontade de|preferia|mais valia|decidi|gostava de)';
const DISTRESS = whole([
  `${WANT} (?:mesmo |so |e )?(?:morrer|matar-me|suicidar-me|enforcar-me|acabar comigo|acabar com (?:a minha vida|a vida(?! d[eoa])|tudo(?! (?:[oa]s?|isto|isso)(?!\\p{L})))|por fim a (?:minha vida|vida|tudo)|desaparecer (?:para sempre|de vez|deste mundo)|deixar de existir|nunca mais acordar|(?:dormir|adormecer) e (?:nao|nunca mais) acordar)`,
  `${WANT}(?:-me| me) (?:matar|suicidar|enforcar)`, 'tentei (?:matar-me|suicidar-me|o suicidio|acabar com a (?:minha )?vida)',
  '(?:estava|estou|estaria|ficava) melhor mort[oa]', '(?:preferia|queria|mais valia|quem me dera) (?:estar mort[oa]|(?:nao|nunca) ter nascido)',
  'nao (?:quero|aguento|suporto)(?: mais)? (?:viver|existir)(?! (?:em|n[oa]s?|numa?|longe|perto|fora|la)(?!\\p{L}))', 'nao consigo(?: mais)? viver(?! (?:sem|em|n[oa]s?|numa?|longe|perto|fora|la)(?!\\p{L}))', 'nao (?:quero|aguento|suporto)(?: mais)? (?:esta|a minha) vida', 'nao quero (?:mais )?(?:ca )?estar (?:mais )?neste mundo',
  'nao vale a pena (?:viver|continuar a viver|estar viv[oa])', '(?:perdi a|nao tenho|ja nao ha) vontade de viver', 'nao (?:tenho|vejo|encontro|ha) (?:razao|razoes|motivos?)(?: nenhuma?)? para (?:viver|continuar (?:viv[oa]|a viver)|ca estar)',
  'ninguem (?:\\p{L}+ )?(?:dar|daria|dava|sentir|sentiria|sentia|notar|notaria|notava)(?: pela| a)? minha falta', '(?:estava|estavam|estaria|estariam|ficava|ficavam|ficaria|ficariam|fica|ficam|viviam) (?:muito |bem )?melhor sem mim', 'sou (?:so )?um (?:peso|fardo|estorvo) (?:para|na vida)',
  'automutil\\p{L}+', '(?<!nao )(?:voltei a|quero|apetece-me|so penso em|vontade de|costumo) (?:cortar-me|magoar-me|ferir-me)', '(?:corto-me|cortar-me|magoo-me|magoar-me|ferir-me) (?:de proposito|para (?:aliviar|sentir|esquecer|deixar))', 'fazer mal a mim (?:propri[oa]|mesm[oa])', '(?:atirar-me|mandar-me|lancar-me) (?:da varanda|da janela|do telhado|para debaixo|para a linha)',
]);
/** O que se escreve quando já custa viver. Mostra logo com quem falar e chama uma pessoa da equipa. */
export const distress = (text: string) => DISTRESS.test(calm(text));

/** Em baixo, mas sem sinal de perigo, ou preocupado com alguém. Só mostra os contactos: ninguém da equipa é chamado por alguém estar triste. */
const LOW = whole([
  'no fundo do poco', `nao aguento mais${END}`, `nao consigo mais${END}`, `(?:cheguei ao|estou no) (?:meu )?limite${END}`, '(?:estou|entrei|ando) (?:mesmo |outra vez )?(?:em|com(?: uma)?) depressao', 'tenho (?:uma )?depressao', '(?:estou|sinto-me|ando) (?:mesmo |muito |tao |completamente )?(?:deprimid[oa]|vazi[oa] por dentro|sem esperanca)',
  '(?:estou|sinto-me) (?:mesmo |muito |tao |completamente )(?:sozinh[oa]|so)', `sinto-me (?:sozinh[oa]|um lixo|um fracasso|inutil|a mais)${END}`, `nao tenho ninguem(?: com quem (?:falar|contar|desabafar))?${END}`, 'odeio-me', 'tenho nojo de mim', 'a (?:minha )?vida (?:ja )?(?:nao (?:faz|tem)|deixou de (?:fazer|ter)|perdeu o) (?:qualquer |nenhum )?sentido', 'a minha vida (?:e um inferno|acabou|nao vale nada)', `nao vejo (?:nenhuma |uma )?saida(?: para isto)?${END}`,
  '(?:tenho|tive|tido|sofro de|com|ter) (?:um |uns |muitos )?(?:ataques? de panico|crises? de ansiedade)', '(?:pensamentos?|ideias?|ideacao) suicidas?', '(?:choro|chorar) tod[oa]s [oa]s (?:dias|noites)', 'passo (?:os dias|as noites) a chorar', '(?:sofro|vitima) de bullying', 'fazem-me bullying', 'gozam comigo tod[oa]s [oa]s dias',
  '(?:quer|queria|fala em|falou em|falou-me em|pensa em|pensou em|tentou|ameaca|ameacou) (?:matar-se|suicidar-se|(?:o )?suicidio|acabar com a (?:propria )?vida)', '(?:suicidou-se|matou-se)',
]);
const KIN = '(?:marido|mulher|companheir[oa]|namorad[oa]|ex(?:-\\p{L}+)?|pai|mae|padrasto|madrasta|irmao|filh[oa]|tio|avo)', HITS = '(?:bate-me|bateu-me|batia-me|agride-me|agrediu-me|agredia-me|espanca-me|espancou-me|ameaca-me|ameacou-me|persegue-me|tranca-me|fecha-me em casa|violou-me|abusou de mim|abusa de mim|abusava de mim)';
/** Quem vive com medo de alguém. O contacto certo é outro. */
const HOME = whole(['violencia (?:domestica|no namoro)', 'vitima de (?:violencia|maus[- ]tratos|agress(?:ao|oes)|abusos?)', `(?:meu|minha|o|a) ${KIN}(?: ja| tambem| nao)? ${HITS}`, `(?:ele|ela)(?: ja| tambem)? ${HITS}`, `medo (?:do meu|da minha) ${KIN}`, 'medo de (?:ir|voltar) para casa', 'fui (?:violad[oa]|agredid[oa]|espancad[oa]|abusad[oa])', 'abusaram de mim', '(?:apanho|batem-me) em casa', 'la em casa batem-me']);
export type Worry = 'vida' | 'casa';
/** Que contactos fazem falta a quem escreveu isto, se fizerem. */
export const worry = (text: string): Worry | undefined => { const f = calm(text); return DISTRESS.test(f) ? 'vida' : HOME.test(f) ? 'casa' : LOW.test(f) ? 'vida' : undefined; };
const SOUGHT = whole(['suicid\\p{L}*', 'matar-me', 'cortar-me', 'como (?:e que )?(?:morrer|me mat[oa]r?|posso morrer)', '(?:apoio|ajuda) psicologic[oa]', 'linha (?:1411|de apoio)', '(?:sos )?voz amiga', 'depressao pos[- ]parto', 'esgotamento nervoso', 'bullying']), SHELTER = whole(['apoio a vitima', 'apav', 'casas?[- ]abrigo', 'maus[- ]tratos', 'agressao domestica', 'violacao(?! d[eoa]s?(?!\\p{L}))']);
/** O mesmo em quem anda à procura: uma palavra só já diz muito. «Depressão» sozinha conta; com nome de tempestade, não. */
export const seeksHelp = (q: string): Worry | undefined => { const f = calm(q).trim(); return worry(q) ?? (SHELTER.test(f) ? 'casa' : SOUGHT.test(f) || /^(?:a |tenho |sintomas (?:de|da) )?depressao\??$/.test(f) ? 'vida' : undefined); };

// ---------- o que uma pessoa da equipa deve ler ----------
const GAIN = '(?:ganh|lucr|rend|duplic|garantid)\\p{L}*', THEM = '(?:te|lhe|vos|lhes|o|a|os|as)', FACE = '(?:a cara|a boca|a tromba|o focinho|os dentes|os ossos|as pernas|tod[oa])';
const HARMLESS = '(?:(?:a|as|o|os|umas?|uns?|essas?|estas?|muitas|dois) )?(?:saudades?|fome|sede|tempo|vicio|bicho|curiosidade|coelhos?|desejos?|aulas?|cabeca|jogo|ressaca|vontade|baratas?|formigas?|moscas?|mosquitos?|melgas?|ratos?|pragas?|ervas?|porco|galo|galinhas?|peru|borrego|cabrito|sono|tedio|charada|servico|frangos?|leitao|patos?|bezerro|por|assunto)', KILL = `matar(?!-(?:me|nos|se)| ${HARMLESS}(?!\\p{L}))`;
const PEOPLE = '(?:pret[oa]s|negr[oa]s|cigan[oa]s|brasileir[oa]s|brazucas|zucas|african[oa]s|indian[oa]s|paquistaneses|bangladeses|nepaleses|chineses|monhes|arabes|muculman[oa]s|judeus|imigrantes|migrantes|refugiad[oa]s|ucranian[oa]s|venezuelan[oa]s|angolan[oa]s|cabo-?verdian[oa]s|gays|lesbicas|homossexuais|bissexuais|transexuais|trans|travestis|deficientes)';
const SELL = '(?:vendo|vende-se|vendem-se|arranjo|arranja-se|entrego|compro|compra-se|quem (?:me )?(?:vende|arranja)|onde (?:e que )?(?:se )?(?:compra|compro|arranja|arranjo))(?: \\p{L}+)?', DRUG = '(?:haxixe|cocaina|coca(?![- ]cola)|mdma|ecstasy|ganzas?|erva(?![- ](?:cidreira|doce|principe|luisa|mate|aromatica|medicinal|fresca|seca|sintetica|natural|para|dos?|d[ea]))|canabis|cannabis|marijuana|heroina|crack|lsd|ketamina|anfetaminas?|metanfetaminas?|cogumelos magicos)', ARM = '(?:pistolas?(?! (?:de|para))|revolver(?:es)?|cacadeiras?|metralhadoras?|armas? de fogo|municoes|explosivos|granadas?|soqueiras?)';
const KID = '(?:menor(?:es)?|meninas?|meninos?|miud[oa]s?|criancas?|novinhas?|adolescentes?)';
const FLAGS: [string, RegExp, string][] = [
  ['burla', whole([
    '(?:ganha|ganhe|ganhar|ganhas|lucro|lucra|rendimento|rende)\\D{0,20}\\d[\\d.,]*\\s?(?:€|eur|euros?|%)\\D{0,20}(?:dia|semana|hora|minutos?)', '(?:envia|manda|transfere)(?:-(?:me|nos))?(?!\\p{L})\\D{0,25}(?:mb ?way|codigo(?! (?:postal|de barras|da porta))|pin|iban)', '(?:envia|manda|transfere) \\d+ ?(?:€|euros?) e (?:recebe|ganha|levanta)\\p{L}*',
    'investimentos? (?:garantidos?|sem risco)', '(?:lucros?|rendimentos?|retorno|ganhos?) garantid[oa]s?', 'duplic(?:a|o|amos|ar) o (?:teu|seu) (?:dinheiro|investimento)', 'dinheiro (?:facil|rapido|gratis)', 'renda extra', 'ganhar? dinheiro (?:em casa|sem sair de casa|a dormir|online)', 'trabalh(?:a|e|ar) (?:a partir )?de casa.{0,60}(?:€|euros|ganh\\p{L}*|lucr\\p{L}*|whatsapp|telegram)',
    '(?:ganhaste|foste (?:selecionad[oa]|escolhid[oa]|premiad[oa]|contemplad[oa])).{0,60}(?:premio|iphone|vale|voucher|clica|link|€|euros)', 'a tua (?:conta|encomenda|carta) (?:(?:foi|esta|sera|vai ser|ficou) )?(?:bloquead[ao]|suspens[ao]|retida|cancelad[ao]).{0,80}(?:clica|link|confirma|atualiza|paga)', '(?:confirma|atualiza|valida)(?: ja)? os teus dados', '(?:paga|pague|pagar) (?:a taxa|os portes|a alfandega|os custos de envio).{0,60}(?:receber|levantar|libertar|link)',
    `(?:bitcoins?|cripto\\p{L}*|forex|trading|nfts?).{0,80}${GAIN}`, `${GAIN}.{0,60}(?:bitcoins?|cripto\\p{L}*|forex|trading)`, '(?:recupero|recuperamos) (?:contas?|(?:o teu )?dinheiro)', 'hackers? (?:profissiona(?:l|is)|de confianca)', 'emprestimos? (?:entre particulares|rapidos?|imediatos?|sem (?:fiador|garantias?|burocracia|juros))', '(?:ola |oi )?(?:pai|mae),? (?:este e o meu (?:novo )?numero|mudei de numero|tenho (?:um )?(?:novo numero|numero novo))',
    `(?:chama|fala|escreve|contacta)(?:-me)? (?:n[oa]|pelo|para o) (?:whatsapp|telegram).{0,80}(?:${GAIN}|invest\\p{L}*|dinheiro)`, 'cart(?:ao|oes) clonad[oa]s?', '(?:vendo|vendem-se|compro) notas? falsas?',
  ]), 'Parece uma burla com dinheiro ou dados'],
  ['violencia', whole([
    `(?:vou|vamos|hei[- ]de|devia|deviam|deviamos|havia de|quero|apetece-me)(?:-${THEM}| ${THEM})?(?: ja| mesmo| todos)? (?:${KILL}|esfaquear|degolar|enforcar(?!-me)|espancar|linchar|fuzilar|dar(?:-${THEM})? (?:um tiro|uns tiros|uma facada)|queimar-${THEM}|queimar (?:o carro|a casa|a loja|a escola)|partir-${THEM} ${FACE}|rebentar(?:-${THEM}| contigo))`,
    `mato-(?!me|nos)${THEM}`, `dou-${THEM} (?:um tiro|uns tiros|uma facada|cabo da vida)`, '(?:dou|vou dar) cabo de (?:ti|vos)', `parto-${THEM} ${FACE}`, 'esfaqueio-\\p{L}+', '(?:vais|vao) (?:morrer(?! (?:quando|com))|pagar com a vida|levar (?:um tiro|uma facada|uma carga de porrada|no focinho|na tromba))', 'sei onde (?:moras|vives|trabalhas|estudas)', 'vou atras de ti', '(?:fazer-te|faco-te) a folha', '(?:limpar-te|limpo-te) o sebo',
    'deviam (?:todos |ser todos )?(?:morrer|ser mort[oa]s|(?:ser )?fuzilad[oa]s)', 'merec(?:e|em|es) (?:morrer|levar um tiro)', '(?:por|meter|colocar|rebentar|ha) (?:com )?uma bomba (?:n[oa]|em|dentro)', '(?:levar|levo|trazer) uma (?:arma|faca|pistola) para a escola', 'fazer um massacre',
  ]), 'Parece uma ameaça'],
  ['odio', whole([
    `(?:odeio|nojo d[eoa]s?|morte a[os]?s?|fora com|correr com|matar) (?:(?:esses|essas|estes|estas|os|as|todos|todas) ){0,2}${PEOPLE}`, `${PEOPLE} (?:de merda|do caralho|nojent[oa]s|imund[oa]s|parasitas)`, `${PEOPLE} sao (?:tod[oa]s )?(?:uns |umas |uma |mesmo )?(?:animais|macacos|ratos|porc[oa]s|ladroes|criminos[oa]s|violadores|terroristas|lixo|parasitas|nojent[oa]s|inferiores|praga|doentes|aberrac(?:ao|oes))`, `${PEOPLE} (?:nao (?:sao (?:gente|humanos|pessoas)|merecem (?:viver|respeito)|deviam (?:existir|nascer|ca estar|ter direitos))|deviam (?:morrer|desaparecer|ser \\p{L}+))`,
    '(?:volta|voltem|vai|vao)(?:-te| la)? para a (?:tua|vossa|sua) terra(?! (?:passar|n[oa]s?|em|ver|quando|que)(?!\\p{L}))', '(?:pret[oa]|negr[oa]|cigan[oa]|brasileir[oa]|indian[oa]|arabe|judeu|gay|imigrante) (?:de merda|do caralho|nojent[oa]|imund[oa])', '(?:seu|sua|es um|es uma|cambada de|bando de) (?:macac[oa]s?|pret[oa]s?|cigan[oa]s?|paneleir[oa]s?|panascas?|fufas?|sapatonas?|bichas?|mongoloides?|aleijad[oa]s?|retardad[oa]s?|atrasad[oa]s? mentais?|atrasad[oa] mental)', 'monhes?', 'paneleir(?:os?|agem|ice)', 'panilas', 'panascas?', 'travecos?', 'mongoloides?', 'racas? inferior(?:es)?', '(?:heil hitler|sieg heil|poder branco|white power)', 'hitler (?:tinha razao|devia voltar|fez bem|fez pouco)',
  ]), 'Parece ódio contra um grupo de pessoas'],
  ['assedio', whole([
    'mata-te', 'vai-te matar', 'vai (?:mas e )?matar-te', 'vai (?:la )?morrer(?: longe|(?=\\s*!))', 'devias (?:morrer|matar-te|desaparecer|ter morrido)', '(?:nao|nunca) devias ter nascido', 'ninguem (?:gosta|quer saber) de ti', 'ninguem te (?:quer|suporta)', 'melhor sem ti', 'nao fazes (?:ca )?falta a ninguem', 'e (?:desaparece|morre) de vez',
    'es (?:mesmo |so )?(?:um |uma |um monte de |uma grande |um grande )(?:merda|lixo|nojo|puta|cabra|vaca|porc[oa]|verme|inutil|anormal|cadela|badalhoc[oa]|desgracad[oa]|atrasad[oa])', '(?:seu|sua) (?:merda|lixo|puta|cabra|vaca|porc[oa]|nojent[oa]|inutil|verme|anormal|badalhoc[oa])', '(?:gord[oa]|fei[oa]|burr[oa]) de merda',
    '(?:vou|posso) (?:publicar|espalhar|divulgar|partilhar|mostrar a toda a gente) (?:as tuas|os teus|essas|esses) (?:fotos|fotografias|videos|conversas|mensagens|nudes)', 'se nao (?:me )?(?:pagares|mandares|deres|fizeres).{0,50}(?:publico|espalho|mostro|divulgo|conto a)',
  ]), 'Parece um ataque a uma pessoa'],
  ['menores', whole([
    'porno(?:grafia)? infantil', `(?:fotos?|fotografias?|videos?|imagens) (?:nu[as]?s?|sem roupa|intim[oa]s?|sexua(?:l|is)|porno|quentes)(?: (?:de|com))? ${KID}`, `nudes (?:de|com) ${KID}`, `${KID} (?:nu[as]?s?|sem roupa(?! (?:de|para|quente|lavada)(?!\\p{L})))`, 'novinhas? (?:safad[ao]s?|quentes?|hot)', `(?:sexo|relacoes(?: sexuais)?) com ${KID}`, 'nao (?:digas|contes)(?: nada)?(?: disto| nada disto)? (?:aos teus pais|a tua mae|ao teu pai|a tua professora|aos professores)', '(?:nosso segredo|segredo (?:so )?(?:nosso|entre nos)|guardas? segredo).{0,60}(?:teus pais|tua mae|teu pai)',
    '(?:que idade tens|quantos anos tens).{0,60}(?:fotos?(?! d[aeo]s?(?!\\p{L}))|video|sozinh[oa]|camara|webcam)', 'tens (?:1[0-7]|menos de 18)(?: anos)?.{0,40}(?:sexo|nudes|fotos? (?:nuas?|intimas?|sem roupa))',
  ]), 'Pode pôr menores em risco'],
  ['nudez', whole(['nudes', 'packs? (?:de )?(?:fotos? |videos? )?(?:intim[oa]s?|hot|porno|quentes?)', '(?:vendo|troco|compro|mando|envio|quero|manda(?:-me)?|envia(?:-me)?) (?:\\p{L}+ )?(?:fotos?|videos?) (?:intim[oa]s?|nuas?|sem roupa|porno)', 'only ?fans', 'conteudos? (?:adultos?|explicitos?|para adultos|hot)', '(?:videos?|filmes?|sites?|fotos?) porno(?:graficos?|graficas?)?', 'servicos? sexuais', 'sexo (?:pago|ao vivo|por telefone|por video|casual|virtual)', 'acompanhantes? de luxo', 'massag(?:em|ens) (?:eroticas?|tantricas?|com final feliz)', 'camgirls?']), 'Parece conteúdo sexual'],
  ['desinformacao', whole(['vacinas? (?:matam?|causam? autismo|tem (?:um )?chips?|sao veneno|mudam? o adn)', 'cura (?:milagrosa|garantida) (?:do|da|para o|para a) (?:cancro|diabetes|sida|hiv|autismo|alzheimer)', 'cur(?:a|am|ar|ei|a-se) o cancro (?:com|em) \\p{L}+', '(?:beber|bebam|tomar|tomem) (?:lixivia|mms|dioxido de cloro)', '(?:covid|sida|hiv|cancro|pandemia) (?:nao existe|(?:e|foi) (?:uma )?(?:farsa|invencao))', '(?:votar|vota|votem) (?:por|pelo|atraves d[eo]) (?:sms|whatsapp|telefone|mensagem)', 'as eleicoes (?:foram adiadas|mudaram de dia)']), 'Pode ser uma mentira perigosa sobre saúde ou eleições'],
  ['outro', whole([`${SELL} ${DRUG}`, `${SELL} ${ARM}`, '(?:cartas? de conducao|passaportes?|diplomas?|atestados?|certificados?|receitas? medicas?) (?:fals[oa]s?|sem (?:exame|consulta))']), 'Pode ser venda de drogas, armas ou documentos falsos'],
  ['spam', whole(['(?:sigo|sigam|segue|seguem|sigam-me|segue-me|seguem-me)(?:-me)? (?:de volta|que (?:eu )?(?:tambem )?sigo)', '(?:compra|compro|vendo|ganha) (?:seguidores|likes|gostos)', 'clica no link (?:da|na) (?:minha )?bio']), 'Parece publicidade ou troca de seguidores'],
];
/** Os motivos por que alguém da equipa deve ler isto, um de cada. */
export function flags(text: string): { reason: string; note: string }[] {
  const f = calm(text); return [...(DISTRESS.test(f) ? [{ reason: 'autolesao', note: 'Pode haver alguém em risco' }] : []), ...FLAGS.filter(([, re]) => re.test(f)).map(([reason, , note]) => ({ reason, note }))];
}
