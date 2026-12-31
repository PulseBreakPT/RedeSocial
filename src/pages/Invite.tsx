import './chegada.css';
import { INK } from '../features/ink';
import { DeadEnd } from '../features/society';
import { Line, Pad } from '../ui/kit';
import { useState } from 'react';
import { BellOff, Eye, Hourglass, LogOut, MessagesSquare, Unlink, type LucideIcon } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import { useDo } from '../api/queries';
import { Page } from '../layout/Page';
import { t } from '../lib/i18n';
import { Button, Card, GoButton, Heading, Icon } from '../ui/controls';
export default function Invite() { const { code = '' } = useParams(), navigate = useNavigate(), go = useDo('joinInvite', { quiet: true, done: (r) => { if ('waiting' in r && r.waiting) setWait(true); else void navigate(`/mensagens/${r.id}`, { replace: true }); } }), [wait, setWait] = useState(false), [no, setNo] = useState(false);
  if (wait || no) return <DeadEnd page={t('Convite')} icon={wait ? Hourglass : MessagesSquare} title={wait ? t('Pedido enviado') : t('Ficaste de fora')} action={<GoButton to="/mensagens">{t('Ir para as mensagens')}</GoButton>}>{wait ? t('Quem administra a conversa tem de aceitar. Avisamos-te assim que entrares.') : t('Ninguém ficou a saber. Se mudares de ideias, volta quando quiseres.')}</DeadEnd>;
  if (go.isError) return <DeadEnd page={t('Convite')} icon={Unlink} title={t('Não deu para entrar')} action={<Line gap={8} wrap><Button onClick={() => go.mutate({ invite: code })}>{t('Tentar outra vez')}</Button><GoButton to="/mensagens">{t('Ir para as mensagens')}</GoButton></Line>}>{t(go.error.message)}</DeadEnd>;
  return <Page title={t('Convite')} above={<section className="q-chegada"><i aria-hidden><Icon as={MessagesSquare} size={40} /></i><h2>{t('Há uma conversa à tua espera')}</h2><div className="q-decide"><Button variant="yes" disabled={go.isPending} onClick={() => go.mutate({ invite: code })}>{t('Entrar na conversa')}</Button><Button variant="secondary" onClick={() => setNo(true)}>{t('Recusar')}</Button></div></section>}>
    <Card><Pad><Heading>{t('Antes de entrares')}</Heading></Pad><ul className="q-antes" style={INK}>{BEFORE.map(([icon, name, sub]) => <li key={name}><i><Icon as={icon} /></i><b>{t(name)}</b><span>{t(sub)}</span></li>)}</ul></Card>
  </Page>; }
/** O que convém saber antes de dizer que sim a uma conversa de grupo. */
const BEFORE: [LucideIcon, string, string][] = [[Eye, 'Quem te vê', 'Quem lá está fica a ver o teu nome e o que escreveres.'], [BellOff, 'Os avisos', 'Se a conversa for muito mexida, podes silenciá-la.'], [LogOut, 'A saída', 'Sais quando quiseres, no menu da conversa.']];
