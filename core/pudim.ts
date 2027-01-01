// Palavras obscenas, palavrões e insultos que o site troca por uma palavra inofensiva, antes de alguém as ler.
import { claro } from './text';

/** O que aparece no lugar da palavra. */
export const TROCA = 'pudim';

const SWAP: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '€': 'e', '!': 'i' };
type Sign = { c: string; from: number; to: number };
/** O texto como se lê, sabendo de onde veio cada letra: só assim se troca a palavra certa sem mexer no resto. */
function signs(text: string): Sign[] {
  let out: Sign[] = [], at = 0;
  const read = claro(text); let n = 0;
  for (const ch of text) { const to = at + ch.length, f = read[n++]!; if (!f && out.length) out.at(-1)!.to = to; else if (!/[\u00ad\u200b-\u200f\u2060\ufeff]/.test(ch)) for (const c of f) out.push({ c, from: at, to }); at = to; }
  // Cada posição tem de valer um carácter; um emoji vale dois e nunca faz parte de uma palavra.
  out = out.map((k) => (k.c.length === 1 ? k : { ...k, c: '\u0001' }));
  const line = () => out.map((k) => k.c).join(''), letter = /\p{L}/u, drop = (gone: Set<number>) => { if (gone.size) out = out.filter((_, i) => !gone.has(i)); };
  // «p0rno» e «c@ralho».
  out.forEach((k, i) => { const s = SWAP[k.c]; if (s && letter.test(out[i - 1]?.c ?? '') && (letter.test(out[i + 1]?.c ?? '') || (k.c !== '!' && k.c !== '€' && k.c !== '$' && letter.test(out[i - 2]?.c ?? '') && !/[\p{L}\p{N}]/u.test(out[i + 1]?.c ?? '')))) out[i] = { ...k, c: s }; });
  // «p.o.r.n.o», «p-o-r-n-o» e «p o r n o».
  let gone = new Set<number>(); for (const m of line().matchAll(/(?<![\p{L}\p{N}])\p{L}(?:([.\-_* ])\p{L})(?:\1\p{L}){2,}(?![\p{L}\p{N}])/gu)) for (let i = 1; i < m[0].length; i += 2) gone.add(m.index + i); drop(gone);
  // «poooorno».
  gone = new Set(); for (const m of line().matchAll(/(\p{L})\1{2,}/gu)) for (let i = 1; i < m[0].length; i++) gone.add(m.index + i); drop(gone);
  return out;
}
const whole = (l: string[]) => new RegExp(`(?<![\\p{L}\\p{N}@#/_])(?:${l.join('|')})(?![\\p{L}\\p{N}_]|@)`, 'gu');
/** Só palavras que não querem dizer outra coisa. Corpo, saúde e educação sexual ficam de fora; «broche», «rabo», «pinto», «cacete» e «punheta de bacalhau» também. */
const WORDS = whole([
  'caralh(?:o|os|ao|oes|ada|adas|inho|inhos|aco|acos)', 'encaralhad[oa]s?', 'fod(?:a|as|am|ao|er|ido|ida|idos|idas|em|es|eu|ia|iam|endo|este|ilh(?:ao|ona))(?:-(?:se|te|me|nos|lhe|os?|as?))?', 'foder-(?:se|te|me|nos|vos|l[oa]s?)', 'fode-(?:se|te|me|nos|[oa]s?)', 'fode', 'fodo', 'fodasse', 'fodase', 'fdp', '(?:filh[oa]s?|filho) da puta', 'put(?:a|as|aria|arias|edo|ona|onas|inha|inhas)',
  'con(?:a|as|aca|acas|inha|inhas)', 'pichas?', 'picas?', 'pissas?', 'pilas?', 'pirocas?', 'punhet(?:as?|eir[oa]s?)(?! de bacalhau)', 'minetes?', 'esporr(?:a|as|ar|ei|ou|adela)(?:-(?:se|te|me))?', 'tes(?:ao|oes|ud[oa]s?)', 'mamalhud[oa]s?', 'boquetes?', '(?<!-)siririca', 'bucetas?', 'xoxotas?', 'xerecas?', 'cuzinhos?', 'olho do cu', '(?<=(?:no|do|pelo) )cu(?! de judas| do mundo)', 'cona da (?:mae|tia)',
  // Palavrões e nomes que só servem para rebaixar.
  '(?<!-)merd(?:a|as|inha|inhas|os[oa]s?)', '(?<!-)bostas?(?!-d)', 'cabr(?:ao|oes|ona|onas|oezinhos|aozinho)', 'paneleir(?:o|os|a|as|ote|otes|agem|ice|ices)', 'panascas?', 'panilas', 'fufas?', 'sapatonas?', 'travecos?', 'mongoloides?', 'retardad[oa]s? mentais?', 'retardad[oa] mental', 'monhes?', 
  // Com letras tapadas, mas a ler-se na mesma.
  'p[*#]t[ao]s?', 'f[*#]d[ae](?:-se)?', 'f[*#]{2}[ae]?-se', 'c[*#]ralho', 'car[*#]lho', 'c[*#]{2,6}lho', 'm[*#]rda', 'mer[*#]a', 'c[*#]br[aã]o', 'p[*#]rno',
  'porn[oô]s?', 'porn', 'porno(?:star|hub)', 'pornografic[oa]s?', 'nudes?', 'hentai', 'milfs?', 'blow ?jobs?', 'hand ?jobs?', 'cum ?shots?', 'gang ?bangs?', 'creampies?', 'dildos?', 'cam ?girls?', 'puss(?:y|ies)', 'fuck(?:s|ed|er|ers|ing)?', 'motherfuckers?', 'only ?fans', 'xvideos', 'xnxx', 'xhamster', 'redtube', 'youporn', 'cameraprive',
]);
/** Estas palavras só ofendem quando são atiradas a alguém: «és uma vaca», mas não «a vaca do meu tio». */
const MEAN = new RegExp('(?<![\\p{L}\\p{N}@#/_])(?:vacas?|porc[oa]s?|cabras?|cadelas?|burr[oa]s?|bestas?|macac[oa]s?|ratazanas?|nojent[oa]s?|nojos?|lixo|vermes?|parasitas?|estupid[oa]s?|idiotas?|imbec(?:il|is)|cretin[oa]s?|otari[oa]s?|anorma(?:l|is)|atrasad[oa]s?(?: menta(?:l|is))?|retardad[oa]s?|mong[oa]s?|inut(?:il|eis)|aberracao|aberracoes|escoria|monte de lixo|gord[oa]s?|balof[oa]s?|fei[oa]s?|bichas?|corn[oa]s?|labreg[oa]s?|porcalh(?:ao|ona|oes)|falhad[oa]s?|desgracad[oa]s?|ordinari[oa]s?|rameiras?|galdeiras?|badalhoc[oa]s?|viad[oa]s?|boiolas?|maricas|vagabund[oa]s?|babacas?|canalhas?|cuz(?:ao|oes|ona|onas)|arrombad[oa]s?|vadi[oa]s?)(?![\\p{L}\\p{N}_-]|@)', 'gu');
const AIMED = /(?:(?<!(?:nao|nunca|ja nao|nem) )(?<![\p{L}\p{N}])(?:es|sois|voce e|(?:voces|vos) sao|pareces|nao pass(?:as?|am) de|cala-te|cala a boca|vai-te embora|desaparece|(?<!\p{L} )so mais),? (?:mesmo |mas |tao |so |muito |bem |todos |todas |um |uma |uns |umas |grande |monte de |bando de |cambada de )*|(?:^|[.,;:!?\n…] *|@[a-z0-9_.]+ )(?:seus?|suas?|oh|grande) (?:grande |sua |seu )?|(?:bando|cambada|corja) de )$/u;
/** «Fodé» é nome de gente na Guiné, e Picha é uma terra em Pedrógão Grande. */
const NAMES = /^(?:Fod[eé]|Picha|fodiá|fódia)$/u;
/** Sem cedilha é a pica da vacina. */
const JAB = /^picas?$/iu;
const LINK = /\b(?:https?:\/\/|www\.)\S+/gi;
const dress = (was: string) => { const l = was.replace(/[^\p{L}]/gu, ''); return l.length > 1 && l === l.toUpperCase() && l !== l.toLowerCase() ? TROCA.toUpperCase() : /^\p{Lu}/u.test(l) ? TROCA[0]!.toUpperCase() + TROCA.slice(1) : TROCA; };
/** Troca o que não pode aparecer. O resto fica exatamente como foi escrito, ligações incluídas. */
export function limpa(text: string): string {
  if (text.length < 3) return text;
  const s = signs(text), line = s.map((k) => k.c).join(''), links = [...text.matchAll(LINK)].map((m) => [m.index, m.index + m[0].length] as const); let out = '', at = 0;
  const hits = [...line.matchAll(WORDS), ...[...line.matchAll(MEAN)].filter((m) => AIMED.test(line.slice(Math.max(0, m.index - 60), m.index)) && !(/(?:oh|grande) $/u.test(line.slice(0, m.index)) && !/^(?:burr|best|estup|idiot|imbec|cretin|otari|anorm|atras|retard|mong|nojent)/.test(m[0])))].sort((a, b) => a.index - b.index);
  for (const m of hits) { const from = s[m.index]!.from, to = s[m.index + m[0].length - 1]!.to, was = text.slice(from, to); if (from < at || NAMES.test(was) || JAB.test(was) || links.some(([a, b]) => from < b && to > a)) continue; if (/(?:^|[.,;:!?\n…] *)(?:sua|seu)s? $/u.test(line.slice(0, m.index)) && /^ (?:e|esta|estao|foi|sao|tem|ja|nao|ficou|anda|fugiu|deu|vai|era|come|d[eoa]s?|[oa]s?|que|preferid[oa])(?!\p{L})/u.test(line.slice(m.index + m[0].length))) continue;
    out += text.slice(at, from) + (/(?<!fdp|porn|marica)s$/u.test(m[0].replace(/^filh[oa]s? da puta$/u, (k) => (/^filh[oa]s/.test(k) ? 's' : ''))) ? dress(was).replace(/m$/, 'ns').replace(/M$/, 'NS') : dress(was)); at = to; }
  return at ? out + text.slice(at) : text;
}
const SITES = /(?:^|\.)(?:pornhub|xvideos|xnxx|xhamster|redtube|youporn|onlyfans|fansly|chaturbate|stripchat|cam4|bongacams|livejasmin|brazzers|spankbang|eporner|tube8|cameraprive|rule34|nhentai|e-hentai|hentaihaven|erome|motherless|beeg|tnaflix|porntrex|hqporner)\.[a-z]{2,}(?:\.[a-z]{2})?$/i;
/** Uma ligação para um site de pornografia, mesmo no meio do texto. */
export const sitePorno = (text: string) => [...text.matchAll(/(?:https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?=[/:?#\s]|$)/gi)].some((m) => SITES.test(m[1]!) || /\.(?:xxx|porn|sex|adult)$/i.test(m[1]!));
/** O mesmo filtro, para o nome de utilizador: aí não há espaços nem troca possível. */
export const nomeFeio = (handle: string) => handle.split(/[._\d]+/).some((k) => k !== 'fode' && limpa(k) !== k) || limpa(handle.replace(/[._]/g, '')) !== handle.replace(/[._]/g, '') && !/^fode/.test(handle);
