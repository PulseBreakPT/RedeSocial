// O que faz um encontro acontecer: em que dia, quem leva o quê, com que tempo, e as fotografias depois.
import * as stylex from '@stylexjs/stylex';
import { ImagePlus, Trash2 } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import type { MediaUse } from '../../core/types';
import { REVIEW_WEATHER_SOURCE } from '../../core/weatherSource';
import type { Out } from '../api/backend';
import { useDo, useGetIf } from '../api/queries';
import { t } from '../lib/i18n';
import { pick, send, use } from '../lib/media';
import { firstName, fullDate, plural } from '../lib/util';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Field, Heading, Icon, IconButton } from '../ui/controls';
import { CheckRow, Grid, Line, Pad, Row, Stack, Tag, Text } from '../ui/kit';
import { openPhotos, Photo, Video } from '../ui/media';
import { toast } from '../ui/toast';
import { With } from './people';
import { degrees, skyIcon, skyName, skyTint } from './Weather';

type Meeting = Out<'getEvent'>;
const s = stylex.create({
  grow: { flexGrow: 1 }, shot: { position: 'relative', aspectRatio: '1', overflow: 'hidden', borderRadius: 16 }, open: { display: 'block', width: '100%', height: '100%' }, drop: { position: 'absolute', top: 2, right: 2 },
});

/** Os dias propostos. Cada um diz em quais pode; quem organiza fecha com o que junta mais gente. */
export function Days({ e }: { e: Meeting }) {
  const vote = useDo('voteDays', { also: ['posts'] }), choose = useDo('pickDay', { also: ['posts'], ok: t('Dia escolhido. Avisámos toda a gente.') }), days = e.days; if (!days || e.cancelled) return null;
  const mine = days.filter((d) => d.mine).map((d) => d.id);
  return <Card label={t('Escolher o dia')}><Pad><Stack gap={8}><Heading>{t('Em que dias podes?')}</Heading><Text kind="muted">{e.canEdit ? t('Quando te parecer bem, fecha o dia. Quem podia fica logo na lista.') : t('Escolhe todos os que te dão jeito. Depois, {name} fecha o dia.', { name: firstName(e.host.name) })}</Text>
    {days.map((d) => <Line key={d.id} between gap={12}><CheckRow checked={d.mine} onChange={(on) => vote.mutate({ id: e.id, days: on ? [...mine, d.id] : mine.filter((k) => k !== d.id) })} label={<Stack gap={2}><strong>{fullDate(d.at)}</strong>{d.n > 0 ? <With who={d.who} of={d.n} say={d.n === 1 ? t('pode') : t('podem')} /> : <Text as="span" kind="small">{t('Ainda ninguém')}</Text>}</Stack>} />
      {e.canEdit && d.at > Date.now() ? <Button small variant={d.best ? 'yes' : 'secondary'} onClick={async () => { if (await ask({ title: t('Fica para {when}?', { when: fullDate(d.at) }), text: t('Avisamos toda a gente.'), yes: t('Marcar') })) choose.mutate({ id: e.id, day: d.id }); }}>{t('Marcar')}</Button> : d.best && <Tag blue>{t('O melhor')}</Tag>}</Line>)}
  </Stack></Pad></Card>;
}
/** Quem leva o quê. Uma coisa tem uma só pessoa; se ela desistir, volta a ficar livre. */
export function Bring({ e, inside }: { e: Meeting; inside: boolean }) {
  const [what, set] = useState(''), go = useDo('bring'), addItem = useDo('bring'), adding = useRef(false), revision = useRef(0), left = e.bring.filter((b) => !b.taken).length; if (e.cancelled || e.end < Date.now() || (!inside && !e.bring.length)) return null;
  const add = (k: FormEvent) => {
    k.preventDefault();
    if (!what.trim() || adding.current) return;
    adding.current = true;
    const sent = revision.current;
    addItem.mutate({ id: e.id, what: what.trim() }, { onSuccess: () => { if (revision.current === sent) set(''); }, onSettled: () => { adding.current = false; } });
  };
  return <Card label={t('Quem leva o quê')}><Pad><Heading>{t('Quem leva o quê')}</Heading><Text kind="muted">{!e.bring.length ? t('Junta o que faz falta. Cada um fica com o que puder levar.') : left ? plural(left, 'coisa por levar', 'coisas por levar') : t('Está tudo entregue.')}</Text></Pad>
    <ul>{e.bring.map((b) => <Row key={b.id} lead={b.who && <Avatar who={b.who} size={40} />} title={b.what} sub={b.mine ? t('Levas tu') : b.who ? t('{name} leva', { name: firstName(b.who.name) }) : b.taken ? t('Alguém leva') : t('Falta quem leve')}>{inside && (!b.taken || b.mine) && <Button small variant={b.mine ? 'danger' : 'yes'} aria-pressed={b.mine} onClick={() => go.mutate({ id: e.id, item: b.id, on: !b.mine })}>{b.mine ? t('Largar') : t('Levo eu')}</Button>}{b.canDrop && <IconButton label={t('Tirar {what} da lista', { what: b.what })} icon={Trash2} bad size={18} onClick={() => go.mutate({ id: e.id, item: b.id, drop: true })} />}</Row>)}</ul>
    {inside && <Pad><form onSubmit={add}><Line gap={12} end><Field label={t('Juntar à lista')} maxLength={60} value={what} style={s.grow} onChange={(k) => { revision.current++; set(k.target.value); }} /><Button variant="yes" type="submit" disabled={!what.trim() || addItem.isPending}>{addItem.isPending ? t('A juntar…') : t('Juntar')}</Button></Line></form></Pad>}
  </Card>;
}
/** O álbum de quem lá esteve. Abre à hora marcada e só quem foi o vê. */
export function Album({ e }: { e: Meeting }) {
  const save = useDo('addEventPhotos', { ok: t('Já lá estão no álbum.') }), drop = useDo('dropEventPhoto'), [busy, setBusy] = useState(false); if (!e.album && !e.photos.length) return null;
  const up = async () => { const files = (await pick('image/*,video/*', true)).slice(0, 10); if (!files.length) return; setBusy(true); try { const media: MediaUse[] = []; for (const f of files) media.push(use(await send(f))); save.mutate({ id: e.id, media }); } catch (k) { toast((k as Error).message); } setBusy(false); };
  return <Card label={t('Álbum')}><Pad><Heading action={e.album && <Button small icon={ImagePlus} disabled={busy || save.isPending} onClick={() => void up()}>{busy ? t('A enviar…') : t('Juntar fotografias')}</Button>}>{t('Álbum')}</Heading><Text kind="muted">{e.photos.length ? t('Só quem foi é que o vê.') : t('Junta as tuas fotografias. Só quem foi é que as vê.')}</Text></Pad>
    {e.photos.length > 0 && <Pad><Grid min="104px">{e.photos.map((p, i) => <div key={p.media.id} {...stylex.props(s.shot)}><button type="button" aria-label={t('Abrir a fotografia de {name}', { name: p.by.name })} onClick={() => openPhotos(e.photos.map((k) => k.media), i)} {...stylex.props(s.open)}>{p.media.kind === 'video' ? <Video m={p.media} /> : <Photo id={p.media.id} />}</button>{p.canDrop && <IconButton label={t('Apagar do álbum')} icon={Trash2} bad size={16} style={s.drop} onClick={async () => { if (await ask({ title: t('Apagar do álbum?'), yes: t('Apagar'), danger: true })) drop.mutate({ id: e.id, media: p.media.id }); }} />}</div>)}</Grid></Pad>}
  </Card>;
}
/** O tempo que se espera à hora do encontro. Não se mostra enquanto a previsão não chegar lá. */
export function SkyThere({ e }: { e: Meeting }) {
  const { data, isLoading } = useGetIf(!!e.place && !e.cancelled && !e.days && e.at > Date.now(), 'getEventSky', { id: e.id });
  // O lugar fica guardado enquanto se espera, para o que está por baixo não saltar.
  if (isLoading && e.place && e.at < Date.now() + 9 * 864e5) return <div aria-hidden style={{ height: 24 }} />;
  return data ? <Line gap={12}><span style={{ display: 'flex', color: skyTint(data.sky, data.night) }}><Icon as={skyIcon(data.sky, data.night)} /></span><Text>{t('{temp} e {sky} em {city}, a essa hora', { temp: degrees(data.temp), sky: skyName(data.sky).toLowerCase(), city: data.city })}{data.by === REVIEW_WEATHER_SOURCE && ` · ${t('Dados sintéticos de revisão')}`}</Text></Line> : null;
}
