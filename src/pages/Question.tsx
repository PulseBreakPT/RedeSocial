import { MessageCircleQuestion } from 'lucide-react';
import { useGet } from '../api/queries';
import { answer } from '../features/Daily';
import { Aside } from '../features/people';
import { Columns, Posts } from '../features/PostList';
import { Page } from '../layout/Page';
import { t } from '../lib/i18n';
import { plural } from '../lib/util';
import { Button, Empty } from '../ui/controls';

/** As respostas de hoje à pergunta do dia. Amanhã há outra. */
export default function Question() {
  const { data } = useGet('getDaily'), text = data ? t(data.text) : '', n = data ? data.count + Number(data.mine) : 0;
  return <Page title={t('Pergunta do dia')} trail={[[t('Início'), '/']]} say={[text || t('Pergunta do dia'), '']} sub={data && (n ? plural(n, 'pessoa respondeu hoje', 'pessoas responderam hoje') : t('Ainda ninguém respondeu hoje'))} actions={data && <Button variant="primary" onClick={() => answer(data.text)}>{t('Responder')}</Button>}>
    <Columns side={<Aside />}><Posts input={{ show: 'pergunta' }} end={t('Amanhã há outra pergunta.')} empty={<Empty icon={MessageCircleQuestion} title={t('Sê a primeira pessoa a responder')}>{t('A mesma pergunta chegou hoje a toda a gente.')}</Empty>} /></Columns>
  </Page>;
}
