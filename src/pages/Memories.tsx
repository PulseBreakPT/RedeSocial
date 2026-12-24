import { History } from 'lucide-react';
import { Aside } from '../features/people';
import { Columns, Posts } from '../features/PostList';
import { t } from '../lib/i18n';
import { Page } from '../layout/Page';
import { Empty } from '../ui/controls';
export default function Memories() { return <Page title={t('Memórias')} trail={[[t('Início'), '/']]} sub={t('O que publicaste neste dia, noutros anos')}><Columns side={<Aside />}><Posts input={{ show: 'memorias' }} empty={<Empty icon={History} title={t('Nada neste dia')}>{t('Volta amanhã: há sempre uma história por contar.')}</Empty>} /></Columns></Page>; }
