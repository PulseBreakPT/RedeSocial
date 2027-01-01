import { Antes, type Entry } from '../features/Antes';
import { INK } from '../features/ink';
import { DeadEnd } from '../features/society';
import { useState } from 'react';
import { useOpenChat } from '../features/people';
import { openReport } from '../features/Report';
import { Clock3, Flag, Lock, Mic, Phone, Settings2, Share2, Unlink, Users, Video, type LucideIcon } from 'lucide-react';
import { useParams } from 'react-router';
import { useGet } from '../api/queries';
import { call, joined } from '../features/call-state';
import { callUrl, visitUrl } from '../features/PlannedCalls';
import { openShareLink } from '../features/ShareDialog';
import { Page } from '../layout/Page';
import { t } from '../lib/i18n';
import { clock, dayLabel, firstName, plural } from '../lib/util';
import { Avatar, Button, Card, Empty, GoButton, Icon } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { Line } from '../ui/kit';
import { RowsSkeleton } from '../ui/Skeleton';

/** Convite para uma chamada: vê-se quem lá está antes de entrar. */
export default function CallLink() {
  const { code = '' } = useParams(), chat = useOpenChat(), { data: l, error } = useGet('getCallLink', { code }), busy = !!joined.use(), [entry, setEntry] = useState<Entry>({ mic: true, cam: true }), [no, setNo] = useState(false);
  if (error) return <DeadEnd page={t('Chamada')} icon={Unlink} title={t('Esta ligação já não funciona')}>{t('Pede outra a quem te convidou.')}</DeadEnd>;
  if (!l) return <Page title={t('Chamada')}><Card><RowsSkeleton /></Card></Page>;
  if (no) return <Page title={l.title}><Card><Empty icon={Phone} title={t('Ficaste de fora desta')} action={<Line gap={8} wrap><Button onClick={() => void chat(l.by.id)}>{t('Dizer porquê')}</Button><GoButton to="/">{t('Ir para o Início')}</GoButton></Line>}>{t('Ninguém ficou a saber. Se mudares de ideias, a ligação continua a funcionar.')}</Empty></Card></Page>;
  const film = l.video, inside = l.people.length ? l.people.length === 1 ? t('{name} já lá está', { name: firstName(l.people[0]!.name) }) : plural(l.people.length, 'pessoa lá dentro', 'pessoas lá dentro') : t('Ainda ninguém entrou');
  const notes: [LucideIcon, string][] = [[film ? Video : Mic, film ? t('O navegador vai perguntar se podemos usar o microfone e a câmara. Lá dentro, desliga-los quando quiseres.') : t('O navegador vai perguntar se podemos usar o microfone. Lá dentro, desliga-lo quando quiseres.')], [Users, l.open ? t('Cabem até oito pessoas. Também pode entrar quem não tem conta, se quem abriu a chamada deixar.') : t('Cabem até oito pessoas nesta chamada.')], [Clock3, l.until ? t('Esta ligação funciona até {when}', { when: `${dayLabel(l.until).toLowerCase()}, ${clock(l.until)}` }) : t('Esta ligação funciona até a tirarem.')]];
  return <Page title={l.title} above={<div className="a-espera"><Antes wide film={film} entry={entry} set={setEntry} />
    <section className="a-ficha" aria-label={t('Convite')}>{l.mine ? <span className="a-quem"><Icon as={film ? Video : Phone} />{t('A tua chamada')}</span> : <span className="a-quem"><Avatar who={l.by} size={48} />{t('{name} convidou-te para conversar', { name: l.by.name })}</span>}<h2>{t('Queres entrar?')}</h2><span className="a-dentro">{l.people.length > 0 && <Faces who={l.people} size={48} on="deck" />}{inside}</span>
      <div className="a-entra"><Button variant="yes" icon={l.locked ? Lock : film ? Video : Phone} disabled={l.full || l.locked || busy} onClick={() => call({ kind: 'chamada', link: code, video: film, mic: entry.mic, cam: entry.cam })}>{l.full ? t('Já não cabe mais ninguém') : l.locked ? t('Porta fechada') : t('Entrar na chamada')}</Button></div>
      {l.locked && <p>{t('{name} fechou a porta. Pede-lhe que a abra.', { name: firstName(l.by.name) })}</p>}{busy && <p>{t('Já estás noutra chamada. Desliga essa para entrares nesta.')}</p>}
      <div className="a-mais">{l.mine ? <Button icon={Share2} onClick={() => openShareLink(l.door ? visitUrl(l.door) : callUrl(code), l.title)}>{t('Convidar com a ligação')}</Button> : <Button onClick={() => setNo(true)}>{t('Agora não')}</Button>}<Button icon={Settings2} disabled={busy} onClick={() => void import('../features/CallSetup').then((m) => m.openCallSetup(film))}>{t('Som e imagem')}</Button></div></section></div>}>
    <Card><ul className="a-notas" style={INK}>{notes.map(([icon, text]) => <li key={text}><i><Icon as={icon} /></i>{text}</li>)}</ul></Card>
    {!l.mine && <Line><Button small variant="danger" icon={Flag} onClick={() => openReport('pessoa', l.by.id, l.by)}>{t('Denunciar convite')}</Button></Line>}
  </Page>;
}
