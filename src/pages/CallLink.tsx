import './chegada.css';
import { DeadEnd } from '../features/society';
import { useState } from 'react';
import { useOpenChat } from '../features/people';
import { openReport } from '../features/Report';
import { Flag, Lock, Phone, Settings2, Unlink, Video } from 'lucide-react';
import { useParams } from 'react-router';
import { useGet } from '../api/queries';
import { call, joined } from '../features/call-state';
import { openShareLink } from '../features/ShareDialog';
import { Page } from '../layout/Page';
import { t } from '../lib/i18n';
import { absolute, clock, dayLabel, firstName, plural } from '../lib/util';
import { Avatar, Button, Card, Empty, GoButton, Icon } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { Line, Stack, Switch, Text } from '../ui/kit';
import { RowsSkeleton } from '../ui/Skeleton';

/** Convite para uma chamada: vê-se quem lá está antes de entrar. */
export default function CallLink() {
  const { code = '' } = useParams(), chat = useOpenChat(), { data: l, error } = useGet('getCallLink', { code }), busy = !!joined.use(), [mic, setMic] = useState(true), [cam, setCam] = useState(true), [no, setNo] = useState(false);
  if (error) return <DeadEnd page={t('Chamada')} icon={Unlink} title={t('Esta ligação já não funciona')}>{t('Pede outra a quem te convidou.')}</DeadEnd>;
  if (!l) return <Page title={t('Chamada')}><Card><RowsSkeleton /></Card></Page>;
  if (no) return <Page title={l.title}><Card><Empty icon={Phone} title={t('Ficaste de fora desta')} action={<Line gap={8} wrap><Button onClick={() => void chat(l.by.id)}>{t('Dizer porquê')}</Button><GoButton to="/">{t('Ir para o Início')}</GoButton></Line>}>{t('Ninguém ficou a saber. Se mudares de ideias, a ligação continua a funcionar.')}</Empty></Card></Page>;
  return <Page title={l.title} above={<section className="q-chegada"><Avatar who={l.by} size={128} /><h2>{t('{name} chama-te para uma conversa', { name: firstName(l.by.name) })}</h2><p><Icon as={l.video ? Video : Phone} size={18} />{l.video ? t('Com câmara') : t('Só voz')}</p></section>}><Card data-peca="porta"><Empty icon={l.locked ? Lock : l.video ? Video : Phone} title={l.mine ? t('A tua chamada') : t('{name} convidou-te para conversar', { name: l.by.name })} action={<Stack gap={16}>{l.people.length > 0 && <Faces who={l.people} size={48} />}<Text kind="muted">{l.people.length ? l.people.length === 1 ? t('{name} já lá está', { name: firstName(l.people[0]!.name) }) : plural(l.people.length, 'pessoa lá dentro', 'pessoas lá dentro') : t('Ainda ninguém entrou')}</Text><Stack gap={4}><Switch label={t('Entrar com o microfone ligado')} checked={mic} onChange={setMic} />{l.video && <Switch label={t('Entrar com a câmara ligada')} checked={cam} onChange={setCam} />}</Stack><Button variant="yes" icon={l.video ? Video : Phone} disabled={l.full || l.locked || busy} onClick={() => call({ kind: 'chamada', link: code, video: l.video, mic, cam })}>{l.full ? t('Já não cabe mais ninguém') : l.locked ? t('Porta fechada') : t('Entrar na chamada')}</Button><Line gap={8} wrap><Button small icon={Settings2} disabled={busy} onClick={() => void import('../features/CallSetup').then((m) => m.openCallSetup(l.video))}>{t('Ver se está tudo a funcionar')}</Button>{!l.mine && <><Button small onClick={() => setNo(true)}>{t('Agora não')}</Button><Button small variant="danger" icon={Flag} onClick={() => openReport('pessoa', l.by.id, l.by)}>{t('Denunciar convite')}</Button></>}</Line>{busy && <Text kind="small">{t('Já estás noutra chamada. Desliga essa para entrares nesta.')}</Text>}{l.mine && !l.people.length && <Button onClick={() => openShareLink(absolute(`/chamada/${code}`), l.title)}>{t('Convidar com a ligação')}</Button>}{l.until && <Text kind="small">{t('Esta ligação funciona até {when}', { when: `${dayLabel(l.until).toLowerCase()}, ${clock(l.until)}` })}</Text>}</Stack>}>{l.locked ? t('{name} fechou a porta. Pede-lhe que a abra.', { name: firstName(l.by.name) }) : <>{l.video ? t('O navegador vai perguntar se podemos usar o microfone e a câmara. Lá dentro, desliga-los quando quiseres.') : t('O navegador vai perguntar se podemos usar o microfone. Lá dentro, desliga-lo quando quiseres.')}</>}</Empty></Card></Page>;
}
