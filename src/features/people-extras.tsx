// O que só se abre de vez em quando sobre pessoas e perfis: apresentar amigos, puxar conversa, ver como os outros veem e arrumar várias publicações.
import { Archive, Eye, Globe, HeartHandshake, MessageCircle, Plus, Trash2, UsersRound, X } from 'lucide-react';
import { useState } from 'react';
import type { Hook, Person, Post } from '../../core/types';
import type { ProfileView as Profile } from '../../core/profileView';
import { rpc } from '../api/backend';
import { useDo, useMe, usePages } from '../api/queries';
import { t } from '../lib/i18n';
import { ago, clip, firstName, plural } from '../lib/util';
import { ask } from '../ui/ask';
import { Button, Card, Field, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { CheckRow, Chips, Line, Pad, Row, Select, Stack, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';
import { saveDraft } from './chat-lib';
import { sessionDraftEpoch } from '../lib/sessionDrafts';
import { useOpenChat } from './people';
import { pickPeople } from './pick';

/** Dois amigos que ainda não se conhecem ficam a saber um do outro. */
export async function openIntroduce(who: Person) {
  const from = (await rpc('getPeople').catch(() => [])).filter((p) => p.friendship === 'amigo' && p.id !== who.id);
  pickPeople({ from, title: t('Apresentar {name} a quem?', { name: firstName(who.name) }), yes: t('Continuar'), min: 1, max: 1, hint: t('Cada um recebe um aviso teu com o perfil do outro. Depois, é com eles.'), onDone: async ([b], [other]) => {
    if (!b || !other) return;
    const text = await ask({ title: t('Porque é que se haviam de conhecer?'), text: t('Opcional. Os dois leem esta frase.'), field: { label: t('Uma frase'), max: 120 }, yes: t('Apresentar') }); if (text === false) return;
    try { await rpc('introduce', { a: who.id, b, ...(text && { text }) }); toast(t('{a} e {b} já sabem um do outro.', { a: firstName(who.name), b: firstName(other.name) })); } catch (e) { toast((e as Error).message); }
  } });
}

// ---------- frases começadas ----------
const STARTS = ['Pergunta-me sobre', 'Ao domingo encontras-me', 'O petisco da minha terra é', 'Sei fazer muito bem', 'Ando a aprender', 'Nunca digo que não a', 'A minha rua é boa para', 'Troco uma boa história por', 'Quem me conhece sabe que', 'Preciso de companhia para'];
export function HooksEditor({ value, onChange }: { value: Hook[]; onChange: (v: Hook[]) => void }) {
  const left = STARTS.filter((q) => !value.some((h) => h.q === q)), set = (i: number, x: Partial<Hook>) => onChange(value.map((h, k) => (k === i ? { ...h, ...x } : h)));
  return <Stack gap={12}><div><Text kind="strong">{t('Para puxar conversa')}</Text><Text kind="muted">{t('Acaba até três frases. Quem te visita responde com um toque.')}</Text></div>
    {value.map((h, i) => <Stack key={h.q} gap={8}><Line gap={8}><div style={{ flexGrow: 1 }}><Select compact label={t('Frase')} value={h.q} onChange={(q) => set(i, { q })} options={[h.q, ...left].map((q) => [q, `${t(q)}…`] as const)} /></div><IconButton label={t('Tirar esta frase')} icon={X} onClick={() => onChange(value.filter((_, k) => k !== i))} /></Line><Field label={t('O resto da frase')} maxLength={140} value={h.a} onChange={(e) => set(i, { a: e.target.value })} /></Stack>)}
    {value.length < 3 && <div><Button small variant="text" icon={Plus} onClick={() => onChange([...value, { q: left[0]!, a: '' }])}>{t('Juntar frase')}</Button></div>}</Stack>;
}
export function Hooks({ who, mine }: { who: Profile; mine: boolean }) {
  const me = useMe(), chat = useOpenChat(); if (!who.hooks.length) return null;
  const reply = async (h: Hook) => { const epoch=sessionDraftEpoch(); try { const { id } = await rpc('openChat', { who: who.id }); if(epoch!==sessionDraftEpoch())return; saveDraft(epoch,`${me.id}:${id}`, `“${t(h.q)} ${h.a}”\n`); void chat({ chat: id }); } catch (e) { toast((e as Error).message); } };
  return <Card><Pad><Stack gap={16}>{who.hooks.map((h) => <Line key={h.q} between gap={16}><div style={{ minWidth: 0, overflowWrap: 'anywhere' }}><Text kind="muted">{t(h.q)}</Text><Text kind="big">{h.a}</Text></div>{!mine && who.canMessage && <Button small icon={MessageCircle} onClick={() => void reply(h)}>{t('Responder')}</Button>}</Line>)}</Stack></Pad></Card>;
}

// ---------- ver como os outros veem ----------
export const openLook = (go: (by: string) => void) => show((close) => <Dialog title={t('Ver o teu perfil como…')} onClose={close}><Stack gap={4}><ul>
  <Row flat lead={<Globe size={24} />} title={t('Quem ainda não te conhece')} sub={t('O que está à vista de toda a gente')} onClick={() => { close(); go('publico'); }} />
  <Row flat lead={<UsersRound size={24} />} title={t('Um amigo à tua escolha')} sub={t('Já sem as publicações que escondeste dessa pessoa')} onClick={() => { close(); pickPeople({ title: t('Como quem?'), yes: t('Ver'), min: 1, max: 1, onDone: ([who]) => who && go(who) }); }} />
</ul></Stack></Dialog>);
export const Looking = ({ as, stop }: { as: string; stop: () => void }) => <Card><Pad><Line between wrap gap={12}><Line gap={12}><Eye size={20} /><Text as="span">{as}</Text></Line><Button small onClick={stop}>{t('Voltar ao meu perfil')}</Button></Line></Pad></Card>;

// ---------- arrumar várias ----------
type Do = 'arquivar' | 'amigos' | 'proximos' | 'publico' | 'apagar';
const label = (p: Post) => clip((p.text || p.words?.lines.join(' ') || t(p.media.length ? 'Fotografia ou vídeo' : 'Publicação')).replace(/\s+/g, ' '), 90);
const SEES: Record<string, string> = { publico: 'Toda a gente', amigos: 'Amigos', proximos: 'Amigos próximos', eu: 'Só tu' };
const AGES = [['30', 'Com mais de 1 mês'], ['182', 'Com mais de 6 meses'], ['365', 'Com mais de 1 ano'], ['1095', 'Com mais de 3 anos']] as const;
export function Tidy({ onClose }: { onClose: () => void }) {
  const me = useMe(), q = usePages('getPosts', { author: me.id, show: 'tudo' }), rows = q.data?.pages.flatMap((p) => p.items).filter((p) => p.author.id === me.id) ?? [], [how, setHow] = useState<'escolher' | 'antigas'>('escolher'), [ids, setIds] = useState<string[]>([]), [age, setAge] = useState<string>('365'), [what, setWhat] = useState<Do>('amigos');
  const go = useDo('tidyPosts', { also: ['people', 'me'], done: ({ n }) => { toast(n ? plural(n, 'publicação arrumada.', 'publicações arrumadas.') : t('Já estava tudo assim, não foi preciso mudar nada.'), what === 'arquivar' && n ? { to: `/perfil/${me.handle}?ver=arquivo` } : {}); onClose(); } });
  const run = async () => { if (what === 'apagar' && !await ask({ title: ids.length === 1 ? t('Apagar esta publicação?') : t('Apagar {n} publicações?', { n: ids.length }), text: t('Perdem-se também os comentários e as reações. Depois não dá para voltar atrás.'), yes: t('Apagar'), danger: true })) return; go.mutate({ do: what, ...(how === 'escolher' ? { ids } : { days: Number(age) }) }); };
  const acts: [Do, string, typeof Archive?][] = [['amigos', t('Só amigos'), UsersRound], ['proximos', t('Só próximos'), HeartHandshake], ['arquivar', t('Arquivar'), Archive], ...(how === 'escolher' ? [['publico', t('Toda a gente'), Globe], ['apagar', t('Apagar'), Trash2]] as [Do, string, typeof Archive][] : [])];
  return <Dialog title={t('Arrumar publicações')} onClose={onClose} foot={<>{how === 'escolher' && <Text as="span" kind="muted">{plural(ids.length, 'escolhida', 'escolhidas')}</Text>}<Button variant={what === 'apagar' ? 'no' : 'yes'} disabled={go.isPending || (how === 'escolher' && !ids.length)} onClick={() => void run()}>{t('Arrumar')}</Button></>}><Stack gap={16}>
    <Chips label={t('Quais')} value={how} onChange={(v) => { setHow(v); if (v === 'antigas' && (what === 'apagar' || what === 'publico')) setWhat('amigos'); }} options={[['escolher', t('As que eu escolher')], ['antigas', t('Todas as antigas')]]} />
    {how === 'antigas' && <Select label={t('Publicações')} value={age} onChange={setAge} options={AGES.map(([k, n]) => [k, t(n)] as const)} hint={t('Só fecha o que está mais aberto. As das comunidades ficam como estão, a não ser que as arquives.')} />}
    <Stack gap={8}><Text kind="strong">{t('O que fazer')}</Text><Chips label={t('O que fazer')} value={what} onChange={setWhat} options={acts} /></Stack>
    {how === 'escolher' && (!q.data ? <RowsSkeleton /> : <Stack gap={2}>{rows.map((p) => <CheckRow key={p.id} checked={ids.includes(p.id)} onChange={(on) => setIds(on ? [...ids, p.id] : ids.filter((k) => k !== p.id))} label={label(p)} hint={`${ago(p.at)}, ${p.group ? p.group.name : t(SEES[p.audience] ?? 'Só algumas pessoas').toLowerCase()}`} />)}{q.hasNextPage && <Button disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>{t('Mostrar as mais antigas')}</Button>}</Stack>)}
  </Stack></Dialog>;
}
