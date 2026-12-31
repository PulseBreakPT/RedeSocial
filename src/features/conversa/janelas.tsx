// As janelas de uma conversa que só se abrem de vez em quando: tema, silêncio, resumo e mensagens com estrela. Fora da lista de conversas, para ela abrir mais leve.
import * as stylex from '@stylexjs/stylex';
import { Check } from 'lucide-react';
import { useState } from 'react';
import type { ChatTheme, Reaction } from '../../../core/types';
import { rpc } from '../../api/backend';
import { fire, useDo, useGet } from '../../api/queries';
import { t } from '../../lib/i18n';
import { KINDS, REACTION } from '../../lib/reactions';
import { clip, clock } from '../../lib/util';
import { bp, c } from '../../theme/tokens.stylex';
import { Avatar, Button } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Chips, Row, Stack, Text } from '../../ui/kit';
import { show } from '../../ui/modal';
import { MUTES } from '../chat-lib';
import { themed, THEMES } from '../chat-themes';

const s = stylex.create({
  themes: { display: 'grid', gridTemplateColumns: { default: 'repeat(3, 1fr)', [bp.phone]: 'repeat(3, 1fr)' }, gap: 12 }, theme: { display: 'grid', gap: 8, fontSize: 13, fontWeight: 600, textAlign: 'center', borderRadius: 16, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 3 },
  look: { position: 'relative', display: 'grid', alignContent: 'end', gap: 4, height: 92, padding: 8, borderRadius: 16, overflow: 'hidden', backgroundColor: c.paper, boxShadow: `inset 0 0 0 1px ${c.edge}` }, chosen: { boxShadow: `inset 0 0 0 3px ${c.link}` }, theirs: { width: '58%', height: 16, borderRadius: 8, backgroundColor: c.hover }, mine: { justifySelf: 'end', width: '66%', height: 16, borderRadius: 8, backgroundColor: 'var(--minha, light-dark(#14171f, #383d49))' },
  sample: { position: 'relative', display: 'grid', gap: 8, padding: 16, borderRadius: 16, overflow: 'hidden', backgroundColor: c.paper, boxShadow: `inset 0 0 0 1px ${c.edge}`, fontSize: 16, lineHeight: 1.4 }, say: { justifySelf: 'start', maxWidth: '80%', paddingBlock: 8, paddingInline: 12, borderRadius: 16, borderBottomLeftRadius: 5, backgroundColor: c.hover, color: c.ink }, reply: { justifySelf: 'end', borderBottomLeftRadius: 18, borderBottomRightRadius: 5, backgroundColor: `var(--minha, ${c.solid})`, color: c.onSolid }, when: { justifySelf: 'end', fontSize: 12, color: c.muted },
});
export const abrirTema = (id: string) => show((close) => <ThemePick id={id} onClose={close} />);
/** Vê-se como fica antes de mudar para toda a gente. */
function ThemePick({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: chat } = useGet('getChat', { id }), up = useDo('updateChat', { done: onClose }), [now, setNow] = useState<ChatTheme | ''>(), [fast, setFast] = useState<Reaction>(), on = now ?? chat?.theme ?? '', quick = fast ?? chat?.quick ?? 'gosto', big = on ? themed(on) : undefined, same = on === (chat?.theme ?? '') && quick === (chat?.quick ?? 'gosto'), Quick = REACTION[quick][1];
  return <Dialog title={t('Tema da conversa')} onClose={onClose} foot={<Button variant="yes" icon={Check} disabled={same || up.isPending} onClick={() => up.mutate({ id, ...(on !== (chat?.theme ?? '') && { theme: on }), ...(quick !== (chat?.quick ?? 'gosto') && { quick: quick === 'gosto' ? '' : quick }) })}>{t('Aplicar')}</Button>}><Stack gap={16}>
    <div aria-hidden style={big?.vars} {...stylex.props(s.sample, big?.style)}><span {...stylex.props(s.say)}>{t('Café às cinco?')}</span><span {...stylex.props(s.say, s.reply)}>{t('Claro, no sítio do costume!')}</span><span {...stylex.props(s.when)}><Quick size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> {clock(Date.now())}</span></div>
    <div {...stylex.props(s.themes)}>{(['', ...Object.keys(THEMES)] as (ChatTheme | '')[]).map((k) => { const x = k ? themed(k, true) : undefined; return <button key={k} type="button" aria-pressed={on === k} onClick={() => setNow(k)} {...stylex.props(s.theme)}><span style={x?.vars} {...stylex.props(s.look, x?.style, on === k && s.chosen)}><i {...stylex.props(s.theirs)} /><i {...stylex.props(s.mine)} /></span>{k ? t(THEMES[k].name) : t('Sem tema')}</button>; })}</div>
    <Stack gap={8}><Text kind="strong">{t('Reação do toque duplo')}</Text><Chips label={t('Reação do toque duplo')} options={KINDS.map((k) => [k, t(REACTION[k][0]), REACTION[k][1]] as const)} value={quick} onChange={setFast} /></Stack><Text kind="muted">{t('Toda a gente nesta conversa passa a ver o que escolheres.')}</Text>
  </Stack></Dialog>;
}
export const abrirSilencio = (id: string) => show((close) => <Mute id={id} onClose={close} />);
function Mute({ id, onClose }: { id: string; onClose: () => void }) { return <Dialog title={t('Silenciar durante')} onClose={onClose}><Stack gap={8}>{MUTES.map(([h, name]) => <Button key={h} full onClick={() => { fire('setChat', { id, muted: h }); onClose(); }}>{t(name)}</Button>)}<Text kind="muted">{t('Nas conversas de grupo, continuamos a avisar-te quando chamarem por ti.')}</Text></Stack></Dialog>; }
export const abrirResumo = (id: string) => show((close) => <Summary id={id} onClose={close} />);
function Summary({ id, onClose }: { id: string; onClose: () => void }) { const [r, setR] = useState<{ text: string; ai: boolean }>(), [bad, setBad] = useState(''); useState(() => void rpc('assist', { do: 'resumir', chat: id }).then(setR, (e: Error) => setBad(e.message))); return <Dialog title={t('Resumo')} onClose={onClose}><Stack><Text>{bad ? t(bad) : r ? <span style={{ whiteSpace: 'pre-line' }}>{r.text}</span> : t('A passar os olhos pela conversa…')}</Text>{r && <Text kind="small">{r.ai ? t('Escrito por IA, que também se engana.') : t('Frases tiradas da conversa, sem IA.')}</Text>}</Stack></Dialog>; }
export const abrirEstrelas = () => show((close) => <Starred onClose={close} />);
function Starred({ onClose }: { onClose: () => void }) { const { data } = useGet('getStarred'); return <Dialog title={t('Mensagens com estrela')} onClose={onClose}>{data && !data.length ? <Text>{t('Dá uma estrela às mensagens que não queres perder. Ficam todas aqui.')}</Text> : <ul>{data?.map(({ chat: k, message: m }) => <Row key={m.id} flat lead={<Avatar who={m.from} size={40} />} title={`${m.mine ? t('Tu') : m.from.name}, ${k.name}`} sub={clip(m.text || t('Ficheiro'), 140)} to={k.group ? `/grupos/${k.group}/canais/${k.id}?em=${m.id}` : `/mensagens/${k.id}?em=${m.id}`} />)}</ul>}</Dialog>; }
