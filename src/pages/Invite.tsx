import { paper } from '../features/social';
import { Line, Text } from '../ui/kit';
import { useState } from 'react';
import { Hourglass, MessagesSquare, Unlink } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import { useDo } from '../api/queries';
import { Page } from '../layout/Page';
import { t } from '../lib/i18n';
import { Button, Card, Empty, GoButton, Heading, Icon } from '../ui/controls';
export default function Invite() { const { code = '' } = useParams(), navigate = useNavigate(), go = useDo('joinInvite', { quiet: true, done: (r) => { if ('waiting' in r && r.waiting) setWait(true); else void navigate(`/mensagens/${r.id}`, { replace: true }); } }), [wait, setWait] = useState(false), [no, setNo] = useState(false);
  if (wait || no) return <Page title={t('Convite')}><Card><Empty icon={wait ? Hourglass : MessagesSquare} title={wait ? t('Pedido enviado') : t('Ficaste de fora')} action={<GoButton to="/mensagens">{t('Ir para as mensagens')}</GoButton>}>{wait ? t('Quem administra a conversa tem de aceitar. Avisamos-te assim que entrares.') : t('Ninguém ficou a saber. Se mudares de ideias, volta quando quiseres.')}</Empty></Card></Page>;
  if (go.isError) return <Page title={t('Convite')}><Card><Empty icon={Unlink} title={t('Não deu para entrar')} action={<Line gap={8} wrap><Button onClick={() => go.mutate({ invite: code })}>{t('Tentar outra vez')}</Button><GoButton to="/mensagens">{t('Ir para as mensagens')}</GoButton></Line>}>{t(go.error.message)}</Empty></Card></Page>;
  return <Page title={t('Convite')}><Card><div className="x-carta"><div aria-hidden className={sea.paper} data-mar="capa" style={sea.style}><span><Icon as={MessagesSquare} size={40} /></span></div><Heading>{t('Há uma conversa à tua espera')}</Heading><Text kind="muted">{t('Quem lá está fica a ver o teu nome e o que escreveres.')}</Text><div><Button variant="yes" disabled={go.isPending} onClick={() => go.mutate({ invite: code })}>{t('Entrar na conversa')}</Button><Button variant="no" onClick={() => setNo(true)}>{t('Recusar')}</Button></div></div></Card></Page>; }
const sea = paper(1, 2, 1.8);
