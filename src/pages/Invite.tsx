import { MessagesSquare } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import { useDo } from '../api/queries';
import { Page } from '../layout/Page';
import { t } from '../lib/i18n';
import { Button, Card, Empty } from '../ui/controls';
export default function Invite() { const { code = '' } = useParams(), navigate = useNavigate(), go = useDo('joinInvite', { done: (r) => void navigate(`/mensagens/${r.id}`, { replace: true }) }); return <Page title={t('Convite')}><Card><Empty icon={MessagesSquare} title={t('Convidaram-te para uma conversa')} action={<Button variant="primary" disabled={go.isPending} onClick={() => go.mutate({ invite: code })}>{t('Entrar na conversa')}</Button>}>{t('Quem lá está passa a ver o teu nome e o que escreveres.')}</Empty></Card></Page>; }
