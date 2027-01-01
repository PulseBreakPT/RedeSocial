import { localState } from '../lib/workspaceStorage';
// O que os amigos andaram a fazer esta semana: novas amizades, fotografias novas e comunidades onde entraram.
import { X } from 'lucide-react';
import { useState } from 'react';
import type { Happening } from '../../core/types';
import { useGet, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { ago, firstName } from '../lib/util';
import { Avatar, Button, Card, GoButton, Heading, IconButton } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { Line, Pad, Row, Stack } from '../ui/kit';
import { named } from './named';

const KEY = 'largo:novidades', box = () => import.meta.env.VITE_REVIEW_PREFIX === '1' ? localState() : localStorage, day = () => new Date().toDateString(), was = () => { try { return box().getItem(KEY) === day(); } catch { return false; } };
const say = (h: Happening) => h.kind === 'amizade' ? t('{a} e {b} agora são amigos', { a: firstName(h.who.name), b: firstName(h.other!.name) }) : h.kind === 'fotografia' ? t('{name} mudou de fotografia', { name: firstName(h.who.name) }) : t('{name} entrou em {group}', { name: firstName(h.who.name), group: h.group!.name });
/** Uma novidade leva a um sítio só: à comunidade, ou ao perfil de quem ainda não conheço. */
const to = (h: Happening) => h.group ? `/grupos/${h.group.id}` : `/perfil/${(h.other && h.other.friendship === 'nenhum' ? h.other : h.who).handle}`;
export default function Novidades() {
  const me = useMe(), { data } = useGet('getHappenings'), came = useGet('getPulse').data?.came, [off, setOff] = useState(was), [all, setAll] = useState(false); if (off || !data || (!data.length && !came)) return null;
  const hide = () => { setOff(true); try { box().setItem(KEY, day()); } catch { /* só nesta página */ } };
  return <Card label={t('Novidades dos teus amigos')}><Pad><Stack gap={8}>
    <Heading small action={<IconButton label={t('Esconder por hoje')} icon={X} size={18} onClick={hide} />}>{t('Novidades dos teus amigos')}</Heading>
    <ul>{came && <Row flat lead={<Faces who={came.who.slice(0, 2)} size={40} />} title={t(came.n === 1 ? '{names} chegou ao Lusorae' : '{names} chegaram ao Lusorae', { names: named(came.who, came.n) })} sub={t('Esta semana')} to={came.n === 1 ? `/perfil/${came.who[0]!.id}` : '/amigos'} />}{(all ? data : data.slice(0, 3)).map((h) => <Row key={h.id} flat lead={h.other ? <Faces who={[h.who, h.other]} size={40} /> : <Avatar who={h.who} size={48} />} title={say(h)} sub={ago(h.at)} to={to(h)} />)}</ul>
    <Line gap={8} wrap>{!all && data.length > 3 && <Button small variant="text" onClick={() => setAll(true)}>{t('Ver todas')}</Button>}{!me.minor && <GoButton small variant="text" to="/definicoes/privacidade">{t('Escolher se contam as tuas')}</GoButton>}</Line>
  </Stack></Pad></Card>;
}
