// «Para ti» por partes: cada uma diz de quem é o que vem a seguir, e o que não são publicações tem o seu sítio.
import * as stylex from '@stylexjs/stylex';
import { CircleCheck } from 'lucide-react';
import { Fragment, type ReactNode } from 'react';
import type { Part, Post } from '../../core/types';
import { usePages } from '../api/queries';
import { t } from '../lib/i18n';
import { useNew } from '../lib/novo';
import { clip, firstName } from '../lib/util';
import { font } from '../theme/tokens.stylex';
import { Avatar, Button, Card, Go, GoButton, Heading, Icon, PAPERS } from '../ui/controls';
import { Line, Pad, Text } from '../ui/kit';
import { Photo } from '../ui/media';
import { Daily } from './Daily';
import { Rail, Suggestions } from './people';
import { Slot } from './PostList';

const s = stylex.create({
  open: { paddingTop: 16, paddingBottom: 4 }, all: { marginRight: -10 }, bare: { borderTopWidth: 0 }, clips: { borderTopWidth: 0, paddingBottom: 16 },
  item: { flexShrink: 0, scrollSnapAlign: 'start' }, clip: { position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: 148, height: 236, padding: 16, borderRadius: 16, color: '#ffffff', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineOffset: 2 }, photo: { position: 'absolute', inset: 0, '::after': { content: '""', position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(#11111166, #11111133 40%, #111111b3)' } },
  say: { position: 'relative', fontFamily: font.big, fontSize: 20, fontWeight: 700, lineHeight: 1.2, letterSpacing: '-.035em', overflowWrap: 'anywhere' }, by: { position: 'relative', display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 },
});

/** O nome da parte, o que diz por baixo e o nome quando volta a aparecer. */
const NAMES: Record<Part, [string, string, string]> = {
  gente: ['Novidades da tua gente', 'Amigos e quem segues, só o que ainda não viste', 'Mais novidades da tua gente'],
  grupos: ['Comunidades onde estás', 'O que se anda a dizer por lá', 'Mais das comunidades onde estás'],
  novos: ['Pessoas para conheceres', 'Gente que ainda não conheces, e porque ta mostramos', 'Mais pessoas para conheceres'],
  antes: ['Mais para trás', 'O que já viste e o que é mais antigo', 'Mais para trás'],
};
function Opening({ part, again, go }: { part: Part; again: boolean; go: (scope: string) => void }) {
  const [name, about, more] = NAMES[part];
  return <Card label={t(again ? more : name)} style={s.bare}><Pad style={s.open}><Heading action={again ? undefined : part === 'novos' ? <GoButton small variant="text" style={s.all} to="/explorar">{t('Explorar')}</GoButton> : part !== 'antes' && <Button small variant="text" style={s.all} onClick={() => go(part === 'gente' ? 'amigos' : 'grupos')}>{part === 'gente' ? t('Só amigos') : t('Ver todas')}</Button>}>{t(again ? more : name)}</Heading>{!again && <Text kind="muted">{t(about)}</Text>}</Pad></Card>;
}
/** Os vídeos curtos em fila, para não encherem um ecrã cada um. */
function Clips() {
  const list = usePages('getShorts', {}).data?.pages[0]?.items.slice(0, 8);
  return !!list?.length && <Card label={t('Vídeos curtos')} style={s.clips}><Pad style={s.open}><Heading action={<GoButton small variant="text" style={s.all} to="/videos">{t('Ver todos')}</GoButton>}>{t('Vídeos curtos')}</Heading></Pad><div style={{ paddingTop: 10 }}><Rail>{list.map((p) => {
    const photo = p.media.find((m) => m.kind === 'foto'), tone = p.words?.tone ?? p.author.tone, text = p.words?.lines[0] || p.text;
    return <li key={p.id} {...stylex.props(s.item)}><Go to={`/videos?v=${p.id}`} aria-label={`${clip(text, 60)} ${p.author.name}`.trim()} style={[PAPERS[tone] ?? PAPERS[0], s.clip]}>{photo && <span {...stylex.props(s.photo)}><Photo id={photo.id} filter={photo.filter} /></span>}<span {...stylex.props(s.say)}>{clip(text, 60)}</span><span {...stylex.props(s.by)}><Avatar who={p.author} size={24} />{firstName(p.author.name)}</span></Go></li>;
  })}</Rail></div></Card>;
}
/** A pergunta do dia espera que a pessoa já tenha gente com quem falar. */
const Question = () => (useNew() ? null : <Daily />);
const BLOCKS: [string, () => ReactNode][] = [['videos', () => <Slot><Clips /></Slot>], ['sugestoes', () => <Slot><Suggestions /></Slot>], ['pergunta', () => <Slot><Question /></Slot>]];
/** O que entra entre as publicações, pela posição. A pergunta, os vídeos e as sugestões separam as partes, uma de cada vez. */
export function chapters(list: Post[], done: boolean, go: (scope: string) => void): Record<number, ReactNode> {
  const out: Record<number, ReactNode[]> = {}, put = (at: number, key: string, block: ReactNode) => (out[at] ??= []).push(<Fragment key={key}>{block}</Fragment>), wait = [...BLOCKS], next = (at: number) => { const b = wait.shift(); if (b) put(at, b[0], b[1]()); }, had = new Set<Part>(); let last: Part | undefined, run = 0;
  list.forEach((p, i) => {
    // O que se acaba de publicar chega sem parte: é da tua gente.
    const part = p.part ?? 'gente', turn = part !== last;
    if (!i && part !== 'gente' && list.some((k) => k.part === 'antes' && k.author.friendship === 'amigo')) put(i, 'em-dia', <Slot><Card><Pad><Line gap={12}><Icon as={CircleCheck} size={24} /><div><Text kind="strong">{t('Estás a par da tua gente')}</Text><Text kind="muted">{t('O que já viste está mais abaixo.')}</Text></div></Line></Pad></Card></Slot>);
    if (i ? turn || run === 5 : part !== 'gente') { next(i); run = 0; } run++;
    // O feed começa logo pela tua gente: o nome da parte só faz falta quando muda.
    if (turn) { if (i || part !== 'gente') put(i, `${part}${i}`, <Opening part={part} again={had.has(part)} go={go} />); had.add(part); last = part; }
  });
  while (done && wait.length) next(list.length);
  return out;
}
