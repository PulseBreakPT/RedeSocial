// GIFs de palavras: frases que se mexem, feitas aqui. Procura-se por sentimento ou escreve-se a própria.
import * as stylex from '@stylexjs/stylex';
import { Shuffle } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Words as Phrase } from '../../core/types';
import { WORD_STYLES } from '../../core/types';
import { t } from '../lib/i18n';
import { fold } from '../lib/util';
import { c } from '../theme/tokens.stylex';
import { Button } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Chips, SearchField, Stack, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { Gif } from './Words';

type Style = Phrase['style'];
/** Frases / palavras por que se encontram, tom, movimento. */
const ALL: [string, string, number, Style][] = [
  ['Bom dia|alegria', 'ola manha acordar feliz', 3, 'subida'], ['Boa noite|dorme bem', 'dormir sono adeus', 5, 'eco'], ['Olá!|Olá!|Olá!', 'ola oi viva', 0, 'corte'], ['Até|já', 'adeus tchau despedida', 4, 'subida'], ['Beijinhos', 'beijo adeus carinho amor', 1, 'eco'], ['Aquele|abraço', 'abraco carinho amigo', 2, 'eco'],
  ['Ahahah|AHAHAH|AHAHAHAH', 'riso rir piada graca', 3, 'corte'], ['Não aguento|de tanto rir', 'riso rir piada', 2, 'corte'], ['Morri', 'riso rir piada', 5, 'eco'], ['Que|risota', 'riso rir festa', 4, 'corte'],
  ['Parabéns!|Parabéns!', 'anos aniversario festa', 1, 'subida'], ['Hoje|é dia|de festa', 'anos aniversario festa celebrar', 3, 'corte'], ['Conta|muitos', 'anos aniversario', 0, 'subida'], ['É hoje!|É hoje!', 'festa ansioso feliz', 2, 'corte'], ['Bora!', 'vamos sair ja', 0, 'corte'], ['Bora lá,|malta', 'vamos grupo sair amigos', 4, 'subida'],
  ['Obrigado!', 'agradecer obrigada', 4, 'eco'], ['Muito,|muito|obrigada', 'agradecer obrigado', 1, 'subida'], ['És|a maior', 'elogio amiga orgulho', 1, 'corte'], ['És|o maior', 'elogio amigo orgulho', 0, 'corte'], ['Orgulho|em ti', 'elogio parabens conseguiste', 5, 'eco'], ['Força!', 'coragem animo apoio', 2, 'corte'], ['Tu|consegues', 'coragem animo apoio forca', 0, 'subida'], ['Estou|contigo', 'apoio triste carinho', 5, 'eco'],
  ['Sim!|Sim!|Sim!', 'claro aceito concordo', 4, 'corte'], ['Não.', 'recuso nunca', 2, 'eco'], ['Nem|pensar', 'nao recuso nunca', 5, 'corte'], ['Talvez…', 'duvida pensar', 3, 'eco'], ['Combinado', 'sim marcado feito acordo', 4, 'corte'], ['Tá-se bem', 'sim tranquilo fixe calma', 3, 'subida'], ['Fixe!', 'bom bacano concordo', 0, 'corte'], ['Que|fixe!', 'bom bacano uau', 1, 'subida'],
  ['O quê?!', 'espanto surpresa choque', 2, 'corte'], ['A sério?|A sério?!', 'espanto surpresa duvida', 0, 'corte'], ['Uau', 'espanto surpresa bonito', 1, 'eco'], ['Sem|palavras', 'espanto choque', 5, 'eco'], ['Não|acredito', 'espanto surpresa choque', 3, 'corte'],
  ['Saudades|tuas', 'falta amor carinho', 1, 'eco'], ['Gosto|de ti', 'amor carinho', 2, 'eco'], ['Amo-te', 'amor paixao', 1, 'eco'], ['Triste…', 'chorar mal', 5, 'eco'], ['Que|pena', 'triste lamento', 4, 'eco'], ['Desculpa', 'perdao errei', 3, 'eco'],
  ['Vamos a|um café?', 'cafe sair convite encontro', 2, 'subida'], ['Jantar|cá em casa?', 'comer convite fome amigos', 3, 'subida'], ['Tenho|fome', 'comer almoco jantar', 2, 'corte'], ['Praia?|Praia!', 'verao sair sol convite', 0, 'corte'], ['Sardinhada!', 'comer verao festa santos', 4, 'corte'], ['Estou|a caminho', 'chegar transito ja vou', 0, 'subida'], ['Cinco|minutinhos', 'atraso esperar ja vou', 3, 'subida'], ['Já|cheguei', 'chegar aqui', 4, 'corte'], ['Onde|andas?', 'procurar esperar atraso', 5, 'subida'],
  ['Goooolo!', 'futebol bola jogo ganhar', 4, 'corte'], ['Ganhámos!|Ganhámos!', 'futebol jogo vitoria', 3, 'corte'], ['Sexta|feira!', 'fim de semana festa', 1, 'corte'], ['Segunda|outra vez', 'trabalho cansaco semana', 5, 'eco'], ['Que|sono', 'cansaco dormir', 5, 'eco'], ['Preciso|de férias', 'cansaco trabalho descanso', 0, 'eco'], ['Paciência', 'calma esperar triste', 4, 'eco'],
];
const MOODS = [['', 'Todos'], ['riso', 'Rir'], ['festa', 'Festa'], ['obrigad', 'Obrigado'], ['espanto', 'Espanto'], ['carinho', 'Carinho'], ['forca apoio', 'Força'], ['convite', 'Convidar'], ['nao', 'Não']] as const;
/** Parte o que se escreveu em frases curtas, sem cortar palavras. */
export function split(text: string): string[] {
  const words = text.trim().replace(/\s+/g, ' ').split(' ').flatMap((w) => w.match(/.{1,36}/gu) ?? []), room = Math.max(12, Math.ceil(words.join(' ').length / 4) + 4), out: string[] = [];
  for (const w of words) { const last = out.at(-1); if (last !== undefined && `${last} ${w}`.length <= Math.min(40, room)) out[out.length - 1] = `${last} ${w}`; else out.push(w); }
  while (out.length > 4) { const x = out.pop()!; out[3] = `${out[3]} ${x}`.slice(0, 40); }
  return out.filter(Boolean);
}
const s = stylex.create({
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(118px, 1fr))', gap: 8 }, one: { display: 'block', width: '100%', borderRadius: 16, overflow: 'hidden', scale: { default: null, ':active': 0.97 }, transitionProperty: 'scale', transitionDuration: '120ms', outlineWidth: { default: 0, ':focus-visible': 3 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 }, own: { display: 'grid', gap: 12, paddingBottom: 6 },
});
export const pickGif = (onPick: (g: Phrase) => void) => show((close) => <GifPick onClose={close} onPick={(g) => { onPick(g); close(); }} />);
function GifPick({ onPick, onClose }: { onPick: (g: Phrase) => void; onClose: () => void }) {
  const [q, setQ] = useState(''), [mood, setMood] = useState(''), [turn, setTurn] = useState(0), f = fold(q.trim()), moods = mood.split(' ');
  const list = useMemo(() => ALL.map(([text, tags, tone, style]) => ({ lines: text.split('|').map((l) => t(l)), find: fold(`${text.replaceAll('|', ' ')} ${tags}`), tone, style })).filter((g) => (f ? f.split(' ').every((w) => g.find.includes(w)) : moods.some((m) => g.find.includes(m)))), [f, mood]);
  const mine = split(q), own: Phrase[] = mine.length ? ([0, 1, 2, 3] as const).map((k) => ({ lines: mine, tone: (k + turn) % 6, style: WORD_STYLES[(k + turn) % 5]! })) : [];
  const draw = (g: Phrase, k: string) => <li key={k}><button type="button" aria-label={t('Enviar «{text}»', { text: g.lines.join(' ') })} onClick={() => onPick(g)} {...stylex.props(s.one)}><Gif gif={g} fluid /></button></li>;
  return <Dialog title={t('GIFs')} onClose={onClose}><Stack><SearchField label={t('Procura, ou escreve a tua frase')} value={q} onChange={setQ} maxLength={140} autoFocus />
    {!f && <div><Chips row label={t('Sentimentos')} value={mood} onChange={setMood} options={MOODS.map(([k, n]) => [k, t(n)] as const)} /></div>}
    {own.length > 0 && <div {...stylex.props(s.own)}><Text kind="strong">{t('Feito com as tuas palavras')}</Text><ul {...stylex.props(s.grid)}>{own.map((g, k) => draw(g, `m${k}${g.lines.length}`))}</ul><div><Button small icon={Shuffle} onClick={() => setTurn(turn + 1)}>{t('Outras cores')}</Button></div></div>}
    {list.length > 0 && <>{f && <Text kind="strong">{t('Encontrados')}</Text>}<ul {...stylex.props(s.grid)}>{list.map((g) => draw(g, g.lines.join()))}</ul></>}
  </Stack></Dialog>;
}
