// O que se percebe só de ler um texto, uma data ou um endereço. Nada disto fala com o motor nem guarda o que leu: serve ao ecrã e às regras.
import { feast } from './feasts';
import { distress } from './palavras';
import { DAY, fold, HOUR, MIN } from './text';

// ---------- dados pessoais à vista ----------
export type Exposed = 'telefone' | 'email' | 'morada' | 'nif' | 'iban' | 'matricula' | 'cartao';
export const EXPOSED: Record<Exposed, string> = { telefone: 'um número de telefone', email: 'um endereço de email', morada: 'uma morada', nif: 'um número de contribuinte', iban: 'um IBAN', matricula: 'uma matrícula', cartao: 'um número de cartão' };
/** Número de cartão a sério: a conta de Luhn separa-o de um número qualquer com muitos algarismos. */
const luhn = (n: string) => [...n].reverse().reduce((t, k, i) => { const v = Number(k) * (i % 2 ? 2 : 1); return t + (v > 9 ? v - 9 : v); }, 0) % 10 === 0;
/** Dados que talvez não se queiram à vista de toda a gente. */
export function exposes(text: string): Exposed[] {
  const out: Exposed[] = [], t = text.replace(/https?:\/\/\S+/g, ' '), f = fold(t);
  if (/\bPT\s?50(?:[\s.]?\d){21}(?!\d)/i.test(t)) out.push('iban');
  if ([...t.matchAll(/(?<![\d+])\d(?:[ -]?\d){12,15}(?!\d)/g)].some((m) => luhn(m[0].replace(/\D/g, '')))) out.push('cartao');
  if (/\b(nif|contribuinte)\b\D{0,12}\d{3}[\s.]?\d{3}[\s.]?\d{3}(?!\d)/.test(f)) out.push('nif');
  else if (/(?<![\d+])(?:(?:\+|00)351[\s.-]?)?(?:9[1236]\d|2[1-9]\d)[\s.-]?\d{3}[\s.-]?\d{3}(?![\d-])/.test(t.replace(/\bPT\s?50[\d\s.]+/gi, ' '))) out.push('telefone');
  if (/[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/i.test(t)) out.push('email');
  if (/(?<!\d)\d{4}-\d{3}(?!\d)/.test(t) || /\b(rua|avenida|av\.?|travessa|praceta|calcada|estrada|beco|alameda)\s[^.\n]{2,50}?\d+[^.\n]{0,8}\d\s?\.?\s?[oº](?![a-z])/.test(f)) out.push('morada');
  if (/\b(?:[A-Z]{2}-\d{2}-[A-Z]{2}|\d{2}-[A-Z]{2}-\d{2}|\d{2}-\d{2}-[A-Z]{2}|[A-Z]{2}-\d{2}-\d{2})\b/.test(t)) out.push('matricula');
  return out;
}
/** Um código de confirmação ou uma palavra-passe a seguir por mensagem. */
export const givesKey = (text: string) => {
  const f = fold(text); return !/\b(postal|barras|penal|civil|estrada|trabalho|morse)\b/.test(f) && (/\b(codigo|pin|sms|token)\b[^\d\n]{0,24}\b\d{4,8}\b/.test(f) || /\b\d{4,8}\b[^\d\n]{0,14}\b(e o codigo|e o pin|e o meu codigo)\b/.test(f) || /\b(palavra[- ]passe|password|senha)\b[^\n]{0,14}(?::|\be\b)\s*\S{4,}/.test(f));
};

// ---------- luto ----------
/** Quem perdeu alguém não pode receber gargalhadas. */
export const tender = (text: string) => { const f = fold(text); return /\b(faleceu|falecimento|funeral|velorio|condolencias|os meus pesames|sentidos pesames|missa do setimo dia|descans[ae] em paz|estou de luto|estamos de luto|deixou-nos (hoje|ontem|esta))\b/.test(f) || (/\b(morreu|perdi|perdemos)\b[^.\n]{0,24}\b(pai|mae|avo|avos|filho|filha|irmao|irma|tio|tia|primo|prima|marido|mulher|companheir[oa]|amig[oa]|cao|gato|cadela|gata)\b/.test(f) && !/\b(de riso|a rir|no jogo|na final|as chaves|a cabeca)\b/.test(f)); };

// ---------- datas ditas em conversa ----------
const WEEK = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'], MONTHS = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MEALS: [RegExp, number, string][] = [[/\bpequeno[- ]almoco\b/, 9, 'Pequeno-almoço'], [/\balmo(co|car|camos)\b/, 13, 'Almoço'], [/\blanch(e|ar|amos)\b/, 17, 'Lanche'], [/\bjant(ar|a|amos|arada)\b/, 20, 'Jantar'], [/\b(cafe|cafezinho)\b/, 16, 'Café'], [/\bcinema\b/, 21, 'Cinema'], [/\bpraia\b/, 11, 'Praia'], [/\bpasse(io|ar)\b/, 10, 'Passeio']];
/** O dia e a hora combinados numa mensagem: «sábado às 20h», «amanhã jantamos». Nada, se faltar um dos dois ou se já lá vai. */
export function whenIn(text: string, now: number): { at: number; what?: string } | undefined {
  const f = fold(text), d = new Date(now); if (/\b(nao posso|nao da|nao consigo|passad[ao]|ontem|cancel)/.test(f)) return;
  let day: Date | undefined; const on = (y: number, m: number, k: number) => { const r = new Date(y, m, k); return r.getMonth() === m && r.getDate() === k ? r : undefined; }, today = new Date(d.getFullYear(), d.getMonth(), d.getDate()), plus = (n: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + n);
  const month = new RegExp(`\\bdia (\\d{1,2}) de (${MONTHS.join('|')})\\b`).exec(f) ?? new RegExp(`\\b(\\d{1,2}) de (${MONTHS.join('|')})\\b`).exec(f), slash = /(?<![\d/])(\d{1,2})\/(\d{1,2})(?![\d/])/.exec(f), alone = /\bdia (\d{1,2})\b/.exec(f), name = new RegExp(`\\b(${WEEK.join('|')})\\b(?![- ]?(feira)? passad)`).exec(f);
  const next = (m: number, k: number) => { const a = on(d.getFullYear(), m, k); return a && +a >= +today ? a : on(d.getFullYear() + 1, m, k); };
  if (month) day = next(MONTHS.indexOf(month[2]!), Number(month[1])); else if (slash) day = next(Number(slash[2]) - 1, Number(slash[1]));
  else if (alone) { const k = Number(alone[1]); day = k >= d.getDate() ? on(d.getFullYear(), d.getMonth(), k) : on(d.getFullYear(), d.getMonth() + 1, k); }
  else if (/\bdepois de amanha\b/.test(f)) day = plus(2); else if (/\bamanha\b/.test(f)) day = plus(1); else if (/\b(hoje|logo a noite|logo a tarde)\b/.test(f)) day = today;
  else if (name) { const n = (WEEK.indexOf(name[1]!) - d.getDay() + 7) % 7; day = plus(n || 7); }
  if (!day) return;
  const clock = /\b(?:as|pelas|a partir das|la para as)\s(\d{1,2})(?:(?::|h)(\d{2})|\s?h\b)?/.exec(f) ?? /\b(\d{1,2})(?::|h)(\d{2})\b/.exec(f) ?? /\b(\d{1,2})\s?h\b/.exec(f), meal = MEALS.find(([r]) => r.test(f)), night = /\bnoite\b/.test(f), late = /\btarde\b/.test(f) && !/\bmais tarde\b/.test(f);
  let h: number, m = 0; if (clock) { h = Number(clock[1]); m = Number(clock[2] ?? 0); if (h > 23 || m > 59) return; /* «às 8» de um jantar são as oito da noite. */ if (h < 12 && (night || late || (meal && meal[1] >= 13 && h < 11))) h += 12; } else if (meal) h = meal[1]; else if (night) h = 21; else if (late) h = 16; else return;
  const at = +new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m); return at > now + 10 * MIN ? { at, ...(meal && { what: meal[2] }) } : undefined;
}
/** A altura da noite em que uma mensagem mais acorda do que ajuda. */
export const smallHours = (now: number) => new Date(now).getHours() < 7;
/** Nove da manhã seguinte. */
export const morning = (now: number) => { const d = new Date(now); d.setHours(9, 0, 0, 0); return +d > now ? +d : +d + DAY; };

// ---------- feriados ----------
const FREE = { fixed: { '1-1': 'Ano Novo', '4-25': 'Dia da Liberdade', '5-1': 'Dia do Trabalhador', '6-10': 'Dia de Portugal', '8-15': 'Nossa Senhora da Assunção', '10-5': 'Implantação da República', '11-1': 'Todos os Santos', '12-1': 'Restauração da Independência', '12-8': 'Imaculada Conceição', '12-25': 'Natal' } as Record<string, string>, moving: { [-2]: 'Sexta-feira Santa', 0: 'Páscoa', 60: 'Corpo de Deus' } as Record<number, string>, mother: '' };
/** O feriado nacional desse dia, se for um. */
export const holiday = (at: number) => { const d = new Date(at), m = d.getMonth() + 1, k = d.getDate(); return feast(d.getFullYear(), m, k, FREE) || FREE.fixed[`${m}-${k}`]; };

/** Uma pergunta sem resposta há mais de um dia: nem tão depressa que aperte, nem tão tarde que já não importe. */
export const waiting = (text: string, at: number, now: number) => /\?\s*[\p{Extended_Pictographic}\s)]*$/u.test(text) && now - at > DAY && now - at < 14 * DAY;
export const LATE = 3 * HOUR;

// ---------- fora da montra ----------
/** Luto e desespero não são para mostrar a quem anda só a passear. */
/** O Explorar e as tendências leem os mesmos textos a cada pedido: cada um só se avalia uma vez. */
const sores = new Map<string, boolean>();
export const sore = (text: string) => { let s = sores.get(text); if (s === undefined) { if (sores.size > 30_000) sores.clear(); sores.set(text, s = tender(text) || distress(text)); } return s; };

// ---------- o que se pede numa pesquisa ----------
export interface Sought { /** O que sobra para procurar. */ q: string; from?: number; to?: number; kind?: 'foto' | 'video'; /** A altura, como foi escrita. */ when?: string }
const TIES = '(?:de|do|da|dos|das|em|no|na|nos|nas|desde|com|sobre)';
/** «Fotos da Inês em agosto»: percebe a altura e o que se quer ver, e procura só o resto. */
export function seek(text: string, now: number): Sought | undefined {
  const q = text.normalize('NFC').trim(), f = fold(q); if (/^[@#]/.test(q) || f.length !== q.length) return;
  const d = new Date(now), y = d.getFullYear(), m = d.getMonth(), k = d.getDate(), at = (yy: number, mm: number, dd: number) => +new Date(yy, mm, dd), monday = k - ((d.getDay() + 6) % 7);
  const month = (hit: RegExpExecArray): [number, number] => { const n = MONTHS.indexOf(hit[1]!), yy = hit[2] ? Number(hit[2]) : n <= m ? y : y - 1; return [at(yy, n, 1), at(yy, n + 1, 1)]; };
  const TIMES: [string, (hit: RegExpExecArray) => [number, number]][] = [
    ['anteontem', () => [at(y, m, k - 2), at(y, m, k - 1)]], ['ontem', () => [at(y, m, k - 1), at(y, m, k)]], ['hoje', () => [at(y, m, k), at(y, m, k + 1)]],
    ['semana passada', () => [at(y, m, monday - 7), at(y, m, monday)]], ['(?:n?esta|desta) semana', () => [at(y, m, monday), at(y, m, monday + 7)]],
    ['mes passado', () => [at(y, m - 1, 1), at(y, m, 1)]], ['(?:n?este|deste) mes', () => [at(y, m, 1), at(y, m + 1, 1)]],
    ['ano passado', () => [at(y - 1, 0, 1), at(y, 0, 1)]], ['(?:n?este|deste) ano', () => [at(y, 0, 1), at(y + 1, 0, 1)]],
    // «25 de abril» é um nome, não uma altura.
    [`(?<!\\d\\s(?:de\\s)?)(${MONTHS.join('|')})(?: (?:de )?(20\\d\\d))?`, month], ['(20[0-3]\\d)', (hit) => [at(Number(hit[1]), 0, 1), at(Number(hit[1]) + 1, 0, 1)]],
  ];
  const cut: [number, number][] = [], out: Omit<Sought, 'q'> = {};
  for (const [re, span] of TIMES) {
    const hit = new RegExp(`(?<![\\p{L}\\p{N}-])${re}(?![\\p{L}\\p{N}-])`, 'u').exec(f); if (!hit) continue; const [from, to] = span(hit); if (from > now) continue;
    const lead = new RegExp(`(?:^|\\s)${TIES}\\s$`).exec(f.slice(0, hit.index)); cut.push([hit.index - (lead ? lead[0].length : 0), hit.index + hit[0].length]); Object.assign(out, { from, to, when: q.slice(hit.index, hit.index + hit[0].length) }); break;
  }
  // «Fotografia», no singular, é muitas vezes o assunto; no plural é o que se quer ver.
  const sort = new RegExp(`(?<![\\p{L}\\p{N}-])(fotos|fotografias|imagens|videos)(?![\\p{L}\\p{N}-])(?:\\s${TIES}(?=\\s))?`, 'u').exec(f); if (sort) { cut.push([sort.index, sort.index + sort[0].length]); out.kind = sort[1] === 'videos' ? 'video' : 'foto'; }
  if (!cut.length) return;
  const rest = [...q].length === q.length ? q.split('').filter((_, n) => !cut.some(([a, b]) => n >= a && n < b)).join('') : ''; const left = rest.replace(/\s+/g, ' ').trim().replace(new RegExp(`^(?:${TIES}\\s)+|(?:\\s${TIES})+$`, 'gi'), '').trim();
  return left.length > 1 && !new RegExp(`^${TIES}$`, 'i').test(left) ? { q: left, ...out } : undefined;
}
