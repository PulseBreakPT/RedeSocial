import { CalendarDays, Clock, House, ListFilter, Plus, SlidersHorizontal, Star, UserRound, UsersRound } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { fire, useGet, useMe } from '../api/queries';
import { BirthdayToday } from '../features/birthdays';
import { ComposerInvite } from '../features/Composer';
import { Aside } from '../features/people';
import { Columns, Feed } from '../features/PostList';
import { Stories } from '../features/Stories';
import { t } from '../lib/i18n';
import { locale } from '../lib/i18n';
import { openComposer } from '../layout/composer-state';
import { Page } from '../layout/Page';
import { Button, Icon, hideOnPhone } from '../ui/controls';
import { Menu } from '../ui/kit';

const s = stylex.create({ date: { display: 'flex', alignItems: 'center', gap: 8 } });
const KEY = 'largo:feed', read = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };
export default function Home() {
  const me = useMe(), { data: lists } = useGet('getLists'), navigate = useNavigate(), [scope, set] = useState(() => read() ?? (me.settings.feed === 'recente' ? 'recente' : 'paraTi')), today = new Date().toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
  const pick = (v: string) => { set(v); try { sessionStorage.setItem(KEY, v); } catch { /* só nesta página */ } };
  const list = lists?.find((l) => `lista:${l.id}` === scope), scopes = [{ id: 'paraTi', label: t('Para ti'), icon: House }, { id: 'recente', label: t('Recente'), icon: Clock }, { id: 'amigos', label: t('Amigos'), icon: UserRound }, { id: 'grupos', label: t('Comunidades'), icon: UsersRound }, { id: 'favoritos', label: t('Favoritos'), icon: Star }, ...(list ? [{ id: scope, label: list.name, icon: ListFilter }] : [])];
  return (
    <Page title={t('Início')} sub={<time {...stylex.props(s.date)}><Icon as={CalendarDays} size={17} />{today[0]!.toUpperCase() + today.slice(1)}</time>}
      actions={<><Menu label={t('Opções do feed')} icon={SlidersHorizontal} items={() => [{ label: t('Abrir sempre em Para ti'), icon: House, on: me.settings.feed === 'paraTi', run: () => { fire('updateSettings', { feed: 'paraTi' }); pick('paraTi'); } }, { label: t('Abrir sempre em Recente'), note: t('Por ordem de chegada, sem algoritmo'), icon: Clock, on: me.settings.feed === 'recente', run: () => { fire('updateSettings', { feed: 'recente' }); pick('recente'); } }, ...lists?.map((l) => ({ label: l.name, note: t('Lista'), icon: ListFilter, on: scope === `lista:${l.id}`, run: () => pick(`lista:${l.id}`) })) ?? [], { label: t('Afinar o meu feed'), icon: SlidersHorizontal, run: () => void navigate('/definicoes/feed') }]} /><Button variant="primary" icon={Plus} style={hideOnPhone} onClick={() => openComposer()}>{t('Publicar')}</Button></>} above={<Stories />}
      tabs={scopes} tab={scope} onTab={pick}>
      <Columns side={<Aside />}><ComposerInvite /><BirthdayToday /><Feed key={scope} scope={scope} /></Columns>
    </Page>
  );
}
