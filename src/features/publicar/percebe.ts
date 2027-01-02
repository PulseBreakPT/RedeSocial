// O que se está a escrever, lido pela caixa de publicar: um dia e uma hora dão um encontro, «praia ou campo?» dá uma sondagem, uma dúvida dá uma pergunta. Tudo no aparelho, e sem estado para se poder testar.
import { tender, whenIn } from '../../../core/sinais';
import { fold } from '../../../core/text';

export type Percebido = { kind: 'encontro'; at: number; name?: string } | { kind: 'sondagem'; options: string[] } | { kind: 'pergunta' };
/** Só se propõe um encontro quando se está a chamar gente: «amanhã tenho exame às 9» não é um convite. */
const CALLS = /\b(vamos|bora|quem (vem|alinha|quer|vai|se junta)|alguem (quer|alinha|vem)|venham|aparecam|apareçam|juntem-se|estao (todos )?convidados|(jant|almoc|lanch|encontr|junt|combin)amos(-nos)?|toca a)\b/;
const ASKS = /\b(alguem (sabe|conhece|tem|recomenda|ja)|onde|como|qual|quais|porque|quando|quanto|quantos|quantas|que (me )?(recomendam|aconselham|acham)|recomendam|aconselham|sabem|conhecem)\b/;
/** Palavras por onde uma escolha costuma começar: «vamos à praia ou ao campo?». */
const STARTS = new Set(['a', 'o', 'as', 'os', 'ao', 'aos', 'no', 'na', 'nos', 'nas', 'num', 'numa', 'em', 'de', 'do', 'da', 'com', 'sem', 'para', 'um', 'uma', 'ir', 'ficar']);
const neat = (s: string) => { const k = s.replace(/^[\s"«(]+|[\s"»).,;!?]+$/g, ''); return k && k[0]!.toLocaleUpperCase('pt-PT') + k.slice(1); };

/** As escolhas de uma pergunta com «ou». Nada, se não se perceberem bem. */
export function choices(text: string): string[] | undefined {
  const said = /([^.!?\n]+)\?\s*\p{Extended_Pictographic}*\s*$/u.exec(text.trim())?.[1]; if (!said || !/\sou\s/i.test(said) || /\b(ou seja|mais ou menos|ou entao|ou assim|ou que)\b/.test(fold(said))) return;
  const parts = said.slice(said.lastIndexOf(':') + 1).split(/\s*,\s*ou\s+|\s+ou\s+|\s*,\s*/i).filter((k) => k.trim()); if (parts.length < 2) return;
  const last = parts.at(-1)!.trim().split(/\s+/), head = parts[0]!.trim().split(/\s+/); if (parts.length === 2 && /^n[aã]o$/i.test(parts[1]!.trim())) return ['Sim', 'Não'];
  // A primeira escolha traz o princípio da frase: corta-se onde começa como as outras, ou pelo mesmo número de palavras.
  const same = said.includes(':') ? 0 : STARTS.has(fold(last[0]!)) ? head.findLastIndex((w, i) => STARTS.has(fold(w)) && i < head.length - 1) : Math.max(0, head.length - last.length);
  const out = [head.slice(Math.max(0, same)).join(' '), ...parts.slice(1)].map(neat);
  return out.length <= 6 && out.every((k) => k.length > 0 && k.length <= 40 && k.split(' ').length <= 5) && new Set(out.map(fold)).size === out.length ? out : undefined;
}
export function perceive(text: string, now: number): Percebido | undefined {
  if (text.trim().length < 8 || tender(text)) return; const f = fold(text);
  const options = choices(text); if (options) return { kind: 'sondagem', options };
  const when = CALLS.test(f) ? whenIn(text, now) : undefined; if (when) return { kind: 'encontro', at: when.at, ...(when.what && { name: when.what }) };
  return /\?\s*\p{Extended_Pictographic}*\s*$/u.test(text) && ASKS.test(f) ? { kind: 'pergunta' } : undefined;
}
