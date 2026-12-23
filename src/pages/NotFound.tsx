import { SearchX } from 'lucide-react';
import { Page } from '../layout/Page';
import { t } from '../lib/i18n';
import { Card, Empty, GoButton } from '../ui/controls';
export default function NotFound() { return <Page title={t('Página não encontrada')}><Card><Empty icon={SearchX} title={t('Este endereço não existe')} action={<GoButton to="/" variant="primary">{t('Ir para o início')}</GoButton>}>{t('Pode ter sido apagado ou escrito com um engano.')}</Empty></Card></Page>; }
