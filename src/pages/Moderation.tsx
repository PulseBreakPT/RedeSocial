// A moderação vive no painel da equipa. Esta morada fica para quem a tem guardada e para os avisos antigos.
import { ShieldCheck } from 'lucide-react';
import { Navigate, useSearchParams } from 'react-router';
import { useMe } from '../api/queries';
import { Page } from '../layout/Page';
import { t } from '../lib/i18n';
import { Card, Empty } from '../ui/controls';

const WHERE: Record<string, string> = { fila: 'denuncias', fechadas: 'denuncias&estado=fechada', recursos: 'recursos', memoria: 'memoria', contas: 'suspeitas' };
export default function Moderation() { const me = useMe(), [p] = useSearchParams(); return me.role === 'pessoa' ? <Page title={t('Moderação')}><Card><Empty icon={ShieldCheck} title={t('Só a equipa de moderação vê isto.')} /></Card></Page> : <Navigate replace to={`/administracao?ver=${WHERE[p.get('ver') ?? 'fila'] ?? 'denuncias'}`} />; }
