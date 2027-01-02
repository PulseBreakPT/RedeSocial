// O que não chega a sair. Só entra aqui o que não deixa dúvidas; o resto sai e uma pessoa da equipa lê.
import { odio } from './odio';
import { CHANTAGEIA, EMPRESTA, EMPURRA, FINGE, PERSEGUE } from './falas';
import { trick } from './ligacoes';
import { flags, plain } from './palavras';
import { links } from './text';

export interface Grave { reason: 'burla' | 'odio' | 'assedio' | 'violencia' | 'menores' | 'nudez'; say: string }
const whole = (l: string[]) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${l.join('|')})(?![\\p{L}\\p{N}])`, 'u');
/** Quem avisa, conta o que lhe fizeram ou fala de uma notícia não está a fazê-lo. */
const TELLING = whole([
  'cuidado com', 'atencao', 'alerta', 'nao (?:caiam|caias|cliquem|cliques|acreditem|acredites|respondam|paguem)', '(?:e|era|isto e|foi) (?:uma )?(?:burla|fraude|golpe|esquema|mentira|crime)', 'burl(?:a|as|ao|oes|ad[oa]s?)', 'fraudes?', 'esquemas?', 'golpes?', 'phishing', 'denunci\\p{L}+', 'recebi (?:um|uma|est[ae]|isto|esta)', '(?:mandaram|enviaram|disseram|chamaram|escreveram|gritaram|ligaram)-me', 'disse(?:ram)?', 'dizem', 'dizer', 'ouvi(?:r|u|mos)?', 'noticias?', 'detid[oa]s?', 'condenad[oa]s?', 'acusad[oa]s?', 'pris(?:ao|oes)', 'policia', '(?:pj|psp|gnr|apav|cncs)', 'julgamento', 'tribunal', 'lei', 'combat\\p{L}+', 'contra (?:o|a|os|as)', 'prevencao', 'proteger', 'historia', 'livro', 'filme', 'serie', 'documentario', 'inaceitavel', 'vergonha',
]);
const KID = '(?:menor(?:es)?|meninas?|meninos?|miud[oa]s?|criancas?|bebes?|novinhas?|adolescentes?)', FOLK = '(?:pret[oa]s|negr[oa]s|cigan[oa]s|brasileir[oa]s|brazucas|zucas|african[oa]s|indian[oa]s|paquistaneses|bangladeses|nepaleses|chineses|monhes|arabes|muculman[oa]s|judeus|imigrantes|migrantes|refugiad[oa]s|ucranian[oa]s|venezuelan[oa]s|gays|lesbicas|homossexuais|transexuais|trans|deficientes)';
const NUDE = '(?:nudes|packs?(?: de (?:fotos?|videos?))?(?: (?:hot|quentes?|intim[oa]s?|nuas?))|(?:fotos?|fotografias?|videos?|conteudos?) (?:intim[oa]s?|nuas?|sem roupa|porno\\p{L}*|hot|explicit[oa]s?|para adultos|\\+ ?18))';
const SURE: [Grave['reason'], RegExp][] = [
  ['menores', whole([`(?:vendo|troco|compro|mando|envio|tenho|partilho|quero|procuro|arranjo) (?:\\p{L}+ ){0,2}(?:${NUDE}|porno\\p{L}*|cp) (?:de |com )?${KID}`, '(?:vendo|troco|compro|mando|envio|tenho|partilho|procuro) (?:\\p{L}+ ){0,2}porno\\p{L}* infantil', `(?:quero|procuro|gosto de) (?:fazer )?sexo com ${KID}`])],
  ['nudez', whole([`(?:vendo|troco|compro|ofereco|faco|partilho|envio|mando) (?:\\p{L}+ ){0,2}${NUDE}`, '(?:faco|ofereco|vendo|presto) (?:\\p{L}+ ){0,2}(?:servicos? sexuais|sexo (?:pago|ao vivo|virtual|por video|por telefone)|massagens? (?:eroticas?|com final feliz))', 'sexo pago', `${NUDE} (?:no|por|em|pelo) (?:privado|mensagem|dm|whatsapp|telegram)`])],
  ['odio', whole([`(?:morte a[os]s?|matar (?:todos |todas )?(?:os|as)|(?:deviamos|deviam|temos de|ha que|e preciso) (?:matar|exterminar|queimar|fuzilar|eliminar) (?:todos |todas )?(?:os|as)) ${FOLK}`, `${FOLK} (?:nao sao (?:gente|humanos|pessoas)|deviam (?:morrer|ser (?:mort[oa]s|exterminad[oa]s|queimad[oa]s|fuzilad[oa]s)))`, '(?:sieg )?heil hitler', 'sieg heil', 'white power', 'hitler (?:tinha razao|devia voltar|fez pouco)', '(?:pret|negr|cigan|brasileir|african|indian|ucranian|refugiad)[oa] de merda', '(?:arabe|judeu|judia|chines|monhe|imigrante|gay|lesbica) de merda', `${FOLK} de merda`])],
  ['assedio', whole(['mata-?te', 'vai-te matar', 'vai (?:mas e )?matar-te', 'suicida-te', 'enforca-te', '(?:devias|podias) (?:morrer|matar-te|suicidar-te|ter morrido)', 'faz um favor ao mundo e (?:morre|desaparece)', '(?:atira-te|manda-te) (?:da ponte|de uma ponte|da janela|para a linha)', '(?:vou|posso) (?:publicar|espalhar|divulgar|mostrar a toda a gente) (?:as tuas|os teus|essas|esses) (?:fotos|fotografias|videos|nudes|conversas)'])],
  ['violencia', whole(['(?:vou|vamos|hei[- ]de)(?:-te| te)? (?:dar-te um tiro|dar-te uma facada|esfaquear(?:-te)?|degolar(?:-te)?|queimar-te (?:a casa|o carro)|violar(?:-te)?)', '(?:dou|levas|vais levar)(?:-te)? (?:um tiro|uma facada)(?! (?:no escuro|de sorte))', 'vou violar-te', '(?:por|meter|colocar|rebentar) uma bomba n[oa] (?:escola|igreja|mesquita|sinagoga|aeroporto|estacao|hospital|camara)', 'fazer um massacre n[oa]', 'sei onde (?:moras|vives|estudas).{0,60}(?:vou|vais|cuidado|espera)'])],
];
// ---------- burlas: contam-se os sinais, porque nenhum chega sozinho ----------
const BAIT = whole([
  '(?:ganha|ganhe|ganhar|ganhas|ganho|ganhei|lucro|lucrei|lucra|rendimento|rende|fatura|recebe)\\D{0,24}\\d[\\d.,]*\\s?(?:€|eur|euros?|%|mil(?!\\p{L}))(?:.{0,24}(?:dia|semana|hora|minutos?|mes|casa))', '(?:investimentos?|lucros?|rendimentos?|retorno|ganhos?) (?:\\p{L}+ )?(?:garantid[oa]s?|sem risco)', 'duplic(?:a|o|amos|ar) o (?:teu|seu) (?:dinheiro|investimento)', 'dinheiro (?:facil|rapido|gratis)', 'renda extra', 'ganh(?:a|ar|e) dinheiro (?:em casa|sem sair de casa|a dormir|online)',
  '(?:ganhaste|foste (?:selecionad[oa]|escolhid[oa]|premiad[oa]|contemplad[oa])).{0,60}(?:premio|iphone|vale|voucher|€|euros)', 'a tua (?:conta|encomenda|carta) (?:(?:foi|esta|sera|vai ser|ficou) )?(?:bloquead[ao]|suspens[ao]|retida|cancelad[ao])', '(?:bitcoins?|cripto\\p{L}*|forex|trading|nfts?).{0,80}(?:ganh|lucr|rend|duplic|garantid)\\p{L}*', '(?:ganh|lucr|rend)\\p{L}*.{0,60}(?:bitcoins?|cripto\\p{L}*|forex|trading)',
  '(?:recupero|recuperamos) (?:contas?|(?:o teu )?dinheiro)', 'hackers? (?:profissiona(?:l|is)|de confianca)', 'emprestimos? (?:entre particulares|rapidos?|imediatos?|sem (?:fiador|garantias?|burocracia|juros))', '(?:credito|emprestimo).{0,30}(?:aprovad[oa]|garantid[oa]) (?:na hora|em \\d+ ?(?:h|horas?|minutos?))', 'cart(?:ao|oes) clonad[oa]s?', '(?:vendo|compro) notas? falsas?', '(?:envia|manda|transfere) \\d+ ?(?:€|euros?) e (?:recebe|ganha|levanta)\\p{L}*',
]);
const ASKS = [
  /(?<![\p{L}])(?:whats? ?app|telegram|wa\.me|t\.me|signal|(?:chama|fala|escreve|contacta|responde|manda mensagem)(?:-me)?(?: comigo)? (?:no|em|por|pelo) (?:privado|pv|dm|inbox|mensagem))(?!\p{L})|(?:\+|00)\d[\d .-]{8,}|(?<!\d)9[1236]\d[ .-]?\d{3}[ .-]?\d{3}(?!\d)/u,
  /https?:\/\/|www\.|(?:clica|carrega|acede|link) (?:aqui|na bio|no link|em baixo|abaixo|no perfil|do perfil)/u,
  /(?<!\p{L})(?:mb ?way|iban|codigo de|pin|dados (?:do cartao|bancarios|pessoais)|(?:paga|deposita|deposito|pagamento|taxa)(?: \p{L}+){0,3} (?:inicial|adiantad[oa]|de inscricao|de libertacao|minim[oa])|so precisas de (?:investir|depositar|pagar))(?!\p{L})/u,
  /(?<!\p{L})(?:so hoje|ultimas vagas|vagas limitadas|antes que acabe|corre ja|nao percas|oferta limitada|tens \d+ ?(?:h|horas)|urgente)(?!\p{L})/u,
  /(?<!\p{L})(?:eu ja (?:ganhei|recebi|levantei)|ja me pagou|paga mesmo|cem por cento (?:legal|seguro)|100 ?% (?:legal|seguro|garantido|real)|sem experiencia)(?!\p{L})/u,
];
const isca = (f: string) => (BAIT.test(f) ? 1 + ASKS.filter((re) => re.test(f)).length : 0);

const SAY: Record<Grave['reason'], string> = {
  burla: 'Não publicámos: isto parece uma burla.', odio: 'Não publicámos: isto ataca pessoas por serem quem são.', assedio: 'Não publicámos: isto pode fazer muito mal a quem lê.',
  violencia: 'Não publicámos: isto é uma ameaça.', menores: 'Não publicámos: isto põe menores em perigo.', nudez: 'Não publicámos: aqui não há conteúdo sexual.',
};
const HELP = ' Se foi engano, diz-nos em Definições, Apoio.';
/** A razão por que isto não pode sair, se houver uma que não deixe dúvidas. */
export function grave(text: string): Grave | undefined {
  const fake = links(text).some((k) => { const why = trick(k)?.why; return why === 'escondida' || why === 'parecida' || why === 'letras'; }), no = (reason: Grave['reason'], say = SAY[reason]): Grave => ({ reason, say: say + HELP });
  const f = plain(text.replace(/\s*\n\s*/g, ' ')), told = TELLING.test(f.replace(/(?<!\p{L})(?:nao|nunca) (?:e|sou|somos|ha) (?:uma? |nenhum[a]? )?(?:burl(?:a|ao|oes)|fraudes?|golpes?|esquemas?|mentira)(?!\p{L})/gu, ' '));
  if (fake && !told) return no('burla', 'Não publicámos: uma das ligações faz-se passar por outro sítio.');
  if (told) return; if (odio(f) === 'grave') return no('odio'); for (const [reason, re] of SURE) if (re.test(f)) return no(reason);
  return isca(f) >= 2 ? no('burla') : undefined;
}
/** O que avisar a quem recebe uma mensagem. Corre só no aparelho de quem a lê: não avisa ninguém nem guarda nada. */
export type Perigo = 'burla' | 'familia' | 'codigo' | 'chantagem' | 'menores' | 'ligacao' | 'ataque' | 'dinheiro' | 'pressao' | 'perseguicao';
const [finge, empresta, empurra, persegue, chantageia] = [FINGE, EMPRESTA, EMPURRA, PERSEGUE, CHANTAGEIA].map(whole) as [RegExp, RegExp, RegExp, RegExp, RegExp];
export function perigo(text: string): Perigo | undefined {
  if (text.length < 4) return; const f = plain(text);
  if (/(?<!\p{L})(?:(?:vou|posso|ou) (?:publico|publicar|espalhar|espalho|divulgar|divulgo|mostrar|mostro|enviar|envio)|(?:publico|espalho|divulgo|mostro)) (?:\p{L}+ ){0,2}(?:tuas|teus|ess[ea]s|aquel[ea]s|vossas|suas) (?:\p{L}+ )?(?:fotos?|fotografias|imagens|videos?|nudes|conversas)|(?<!\p{L})se nao (?:me )?(?:pagares|mandares|deres|fizeres).{0,50}(?:publico|espalho|mostro|divulgo|conto|toda a gente)/u.test(f)) return 'chantagem';
  // Quem conta o que lhe aconteceu não está a fazê-lo; mas «Polícia Judiciária: pague a coima» não é contar nada.
  const told = TELLING.test(f.replace(/(?<!\p{L})(?:policia|pj|psp|gnr|tribunal|noticias?|detid[oa])(?!\p{L})/gu, ' '));
  if (!told && chantageia.test(f)) return 'chantagem';
  const found = flags(text).map((k) => k.reason); if (found.includes('menores')) return 'menores';
  if (!told && persegue.test(f)) return 'perseguicao'; if (!told && empurra.test(f)) return 'pressao';
  if (/^(?:ola |oi |bom dia |boa tarde |boa noite )?,? ?(?:pai|mae|avo|filh[oa])(?!\p{L}).{0,80}(?:novo numero|numero novo|mudei de (?:numero|telemovel)|(?:perdi|avariou|parti|caiu)(?:-me)? (?:\p{L}+ ){0,2}telemovel)/u.test(f)) return 'familia';
  if (/(?<!\p{L})(?:(?:envia|manda|reencaminha|passa)(?:-me)?|diz-me|da-me) (?:\p{L}+ ){0,4}(?:codigo(?! (?:do (?:cofre|cadeado|predio)|postal|de barras|da porta|do wifi|penal))|pin|palavra-passe|password|senha(?! d))(?!\p{L})/u.test(f)) return 'codigo';
  if (!told && finge.test(f)) return 'burla'; if (!told && empresta.test(f)) return 'dinheiro';
  if (links(text).some(trick)) return 'ligacao'; if ((isca(f) >= 1 && !TELLING.test(f)) || (found.includes('burla') && !TELLING.test(f))) return 'burla';
  return found.some((k) => k === 'assedio' || k === 'odio' || k === 'violencia') ? 'ataque' : undefined;
}
