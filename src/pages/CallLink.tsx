import { Lock, Phone, Unlink, Video } from 'lucide-react';
import { useParams } from 'react-router';
import { useGet } from '../api/queries';
import { call, joined } from '../features/call-state';
import { openShareLink } from '../features/ShareDialog';
import { Page } from '../layout/Page';
import { t } from '../lib/i18n';
import { absolute, clock, dayLabel, firstName, plural } from '../lib/util';
import { Button, Card, Empty } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { Stack, Text } from '../ui/kit';
import { RowsSkeleton } from '../ui/Skeleton';

/** Convite para uma chamada: vê-se quem lá está antes de entrar. */
export default function CallLink() {
  const { code = '' } = useParams(), { data: l, error } = useGet('getCallLink', { code }), busy = !!joined.use();
  if (error) return <Page title={t('Chamada')}><Card><Empty icon={Unlink} title={t('Esta ligação já não funciona')}>{t('Pede outra a quem te convidou.')}</Empty></Card></Page>;
  if (!l) return <Page title={t('Chamada')}><Card><RowsSkeleton /></Card></Page>;
  return <Page title={l.title}><Card><Empty icon={l.locked ? Lock : l.video ? Video : Phone} title={l.mine ? t('A tua chamada') : t('{name} convidou-te para uma chamada', { name: l.by.name })} action={<Stack gap={14}>{l.people.length > 0 && <Faces who={l.people} size={44} max={8} />}<Text kind="muted">{l.people.length ? l.people.length === 1 ? t('{name} já lá está', { name: firstName(l.people[0]!.name) }) : plural(l.people.length, 'pessoa lá dentro', 'pessoas lá dentro') : t('Ainda ninguém entrou')}</Text><Button variant="primary" icon={l.video ? Video : Phone} disabled={l.full || l.locked || busy} onClick={() => call({ kind: 'chamada', link: code, video: l.video })}>{l.full ? t('Está cheia') : l.locked ? t('Porta fechada') : t('Entrar na chamada')}</Button>{busy && <Text kind="small">{t('Já estás numa chamada. Desliga essa para entrares nesta.')}</Text>}{l.mine && !l.people.length && <Button onClick={() => openShareLink(absolute(`/chamada/${code}`), l.title)}>{t('Convidar com a ligação')}</Button>}{l.until && <Text kind="small">{t('Esta ligação funciona até {when}', { when: `${dayLabel(l.until).toLowerCase()}, ${clock(l.until)}` })}</Text>}</Stack>}>{l.locked ? t('{name} fechou a porta. Pede-lhe para a abrir.', { name: firstName(l.by.name) }) : <>{l.video ? t('Vamos pedir-te o microfone e a câmara. Podes desligá-los lá dentro.') : t('Vamos pedir-te o microfone. Podes desligá-lo lá dentro.')}</>}</Empty></Card></Page>;
}
