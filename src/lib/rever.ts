// Rever um texto no próprio aparelho: acentos, espaços, maiúsculas e três maneiras de o dizer. Nada sai daqui.
// Só se mexe no que não deixa dúvidas: «esta» e «está», «e» e «é» ou «pais» e «país» dependem da frase, por isso ficam como estão.
export type Tom = 'igual' | 'cuidado' | 'calmo' | 'curto';
export interface Troca { /** Para se poder recusar só esta. */ id: string; /** Vazio quando a emenda é no texto todo. */ from: string; to: string }

const PAIRS = `nao não|tambem também|entao então|sao são|estao estão|irmao irmão|irmaos irmãos|mae mãe|maes mães|mao mão|maos mãos|paes pães|pao pão|cao cão|caes cães|verao verão|voce você|voces vocês|tres três|mes mês|ja já|ha há|so só|atras atrás|atraz atrás|alias aliás|alguem alguém|ninguem ninguém|alem além|ate até|ola olá|numero número|numeros números|musica música|musicas músicas|pagina página|paginas páginas|familia família|familias famílias|historia história|historias histórias|sabado sábado|sabados sábados|horario horário|horarios horários|aniversario aniversário|necessario necessário|varios vários|varias várias|otimo ótimo|otima ótima|ultimo último|ultima última|ultimos últimos|ultimas últimas|proximo próximo|proxima próxima|proximos próximos|proximas próximas|rapido rápido|rapida rápida|unico único|unica única|cafe café|cafes cafés|agua água|amanha amanhã|manha manhã|manhas manhãs|parabens parabéns|facil fácil|faceis fáceis|dificil difícil|dificeis difíceis|util útil|uteis úteis|nivel nível|niveis níveis|ciencia ciência|experiencia experiência|experiencias experiências|paciencia paciência|presenca presença|cabeca cabeça|comeco começo|praca praça|almoco almoço|almocos almoços|abraco abraço|abracos abraços|preco preço|precos preços|servico serviço|servicos serviços|crianca criança|criancas crianças|lembranca lembrança|danca dança|licenca licença|diferenca diferença|confianca confiança|esperanca esperança|mudanca mudança|seguranca segurança|terca terça|portugues português|lingua língua|bebe bebé|bebes bebés|derrepente de repente|concerteza com certeza|conserteza com certeza|apartir a partir|porfavor por favor|houveram houve|quizer quiser|quizeste quiseste|quizeram quiseram|puzer puser|previlegio privilégio|previlégio privilégio|ancioso ansioso|anciosa ansiosa|obcessão obsessão|intressante interessante|intresse interesse|fizes-te fizeste|disses-te disseste|tives-te tiveste|estives-te estiveste|fos-te foste|pudes-te pudeste|quises-te quiseste|soubes-te soubeste|trouxes-te trouxeste|vies-te vieste|á à`;
const map = (s: string) => new Map(s.split('|').map((k) => { const at = k.indexOf(' '); return [k.slice(0, at), k.slice(at + 1)] as const; }));
const WORDS = map(PAIRS);
const SHORT = map('tb também|tbm também|tmb também|pq porque|q que|n não|cmg comigo|ctg contigo|hj hoje|dps depois|mt muito|mto muito|mts muitos|qd quando|qdo quando|qq qualquer|fds fim de semana|smp sempre|td tudo|tds todos|pf por favor|pff por favor|sff por favor|msm mesmo|agr agora|bjs beijinhos|bj beijinho|vc você|vcs vocês|tou estou|tás estás|tá está|tava estava|pra para');
const LEANER: [RegExp, string][] = [['com o objetivo de', 'para'], ['a fim de', 'para'], ['uma vez que', 'porque'], ['neste momento', 'agora'], ['nos dias de hoje', 'hoje'], ['por esse motivo', 'por isso']].map(([a, b]) => [new RegExp(`(?<!\\p{L})${a}(?!\\p{L})`, 'giu'), b!]);
const FILLER = /(?<!\p{L})(?:basicamente|literalmente|sinceramente|honestamente|por assim dizer|de certa forma|digamos assim|na verdade)(?!\p{L}),?\s*/giu;
/** Ligações, endereços, menções e etiquetas não se tocam. */
const KEEP = /https?:\/\/\S+|www\.\S+|\S+@\S+\.\S+|[@#][\p{L}\p{N}_.]+|\b[\p{L}\p{N}-]+\.(?:pt|com|net|org|eu|gov|io)\b\S*/giu;
const WORD = /[\p{L}\p{M}]+(?:-[\p{L}\p{M}]+)*/gu, TWICE = /(?<![\p{L}-])(de|do|da|dos|das|que|em|um|uma|com|os|as|por|me|no|na|ao) +\1(?![\p{L}-])/giu;
const like = (from: string, to: string) => (from.length > 1 && from === from.toLocaleUpperCase('pt-PT') ? to.toLocaleUpperCase('pt-PT') : /^\p{Lu}/u.test(from) ? to[0]!.toLocaleUpperCase('pt-PT') + to.slice(1) : to);
/** As terminações que só têm uma maneira de se escrever. */
function ending(w: string) {
  if (/^(?:cacao|.*heroes)$/.test(w)) return undefined;
  if (/.[cç]ao$/.test(w)) return `${w.slice(0, -3)}ção`; if (/.[cç]oes$/.test(w)) return `${w.slice(0, -4)}ções`; if (/^reuni(?:ao|oes)$|^opini(?:ao|oes)$/.test(w)) return w.replace(/ao$/, 'ão').replace(/oes$/, 'ões');
  if (/^.{2,}[ai]vel$/.test(w)) return w.replace(/avel$/, 'ável').replace(/ivel$/, 'ível'); if (/^.{3,}[ai]veis$/.test(w)) return w.replace(/aveis$/, 'áveis').replace(/iveis$/, 'íveis'); return undefined;
}
const sentence = (s: string) => s.replace(/(^|(?<=[\p{L}\p{N}]{3})(?<!etc)[.!?]\s+|\n\s*(?:[-•–]\s*)?)(\p{Ll})/gu, (_, a: string, b: string) => a + b.toLocaleUpperCase('pt-PT'));

export function rever(text: string, tom: Tom = 'igual', skip: ReadonlySet<string> = new Set()): { text: string; changes: Troca[] } {
  const kept: string[] = [], changes = new Map<string, Troca>(), note = (from: string, to: string) => { const id = `${from.toLocaleLowerCase('pt-PT')}>${to.toLocaleLowerCase('pt-PT')}`; if (!changes.has(id)) changes.set(id, { id, from, to }); return !skip.has(id); };
  const step = (id: string, to: string, now: string, next: string) => { if (now === next) return now; changes.set(id, { id, from: '', to }); return skip.has(id) ? now : next; };
  let s = text.replace(KEEP, (k) => { kept.push(k); return String.fromCharCode(0xe000 + kept.length - 1); });
  if (kept.length > 6000) return { text, changes: [] };
  const swap = (find: (w: string) => string | undefined) => { s = s.replace(WORD, (w, at: number, all: string) => { const low = w.toLocaleLowerCase('pt-PT'), to = find(low); if (!to || to === low || (low === 'ha' && (/(?:^|\P{L})ha\W*$/iu.test(all.slice(0, at)) || /^\W*ha(?:\P{L}|$)/iu.test(all.slice(at + 2)))) || (low === 'n' && /^[.º°ª]/.test(all.slice(at + 1)))) return w; const out = like(w, to); return note(w, out) ? out : w; }); };
  swap((w) => WORDS.get(w) ?? ending(w));
  s = s.replace(/(?<!\p{L})(ás)(?= (?:vezes|\d|\p{L}+as\b))/giu, (w) => { const to = like(w, 'às'); return note(w, to) ? to : w; });
  s = s.replace(TWICE, (w, one: string) => (note(w, one) ? one : w));
  s = step('espacos', 'Espaços acertados', s, s.replace(/[ \t]{2,}/g, ' ').replace(/ +([,.;:!?])(?![)(DPp])/g, '$1').replace(/([\p{L}\p{N}])([,;!?])(?=\p{L})/gu, '$1$2 ').replace(/(\p{Ll})\.(?=\p{Lu}\p{Ll})/gu, '$1. ').replace(/[ \t]+$/gm, '').trim());
  if (tom === 'cuidado') swap((w) => SHORT.get(w));
  if (tom === 'calmo') {
    const big = (s.match(/\p{Lu}/gu) ?? []).length, all = (s.match(/\p{L}/gu) ?? []).length; if (all > 8 && big / all > .85) s = s.toLocaleLowerCase('pt-PT'); else s = s.replace(/\p{Lu}{2,}(?:[ ,]+\p{Lu}{2,})+/gu, (k) => k.toLocaleLowerCase('pt-PT'));
    s = s.replace(/(?:[!?] ?){2,}/g, (k) => `${k.includes('?') ? '?' : '!'}${/\s$/.test(k) ? ' ' : ''}`).replace(/(\p{L})\1{2,}/gu, '$1').replace(/(\p{Extended_Pictographic}\uFE0F?)(?:\s*\1)+/gu, '$1');
  }
  if (tom === 'curto') { for (const [a, b] of LEANER) s = s.replace(a, (k) => like(k.slice(0, 1) + k.slice(1).toLocaleLowerCase('pt-PT'), b)); s = s.replace(FILLER, '').replace(/,\s*([.!?])/g, '$1').trim(); }
  s = step('maiusculas', 'Maiúsculas no princípio das frases', s, sentence(s));
  return { text: s.replace(/[\ue000-\uf8ff]/g, (k) => kept[k.charCodeAt(0) - 0xe000] ?? k), changes: [...changes.values()] };
}
