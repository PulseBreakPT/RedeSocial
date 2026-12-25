import { useView } from '../lib/view';
import { MessageCircleQuestion } from 'lucide-react';
import { useGet } from '../api/queries';
import { answer } from '../features/Daily';
import { Aside } from '../features/people';
import { Columns, Posts } from '../features/PostList';
import { Page } from '../layout/Page';
import { locale, t } from '../lib/i18n';
import { plural } from '../lib/util';
import { Button, Empty } from '../ui/controls';

/** As respostas de hoje à pergunta do dia. Amanhã há outra. */
export default function Question() {
  const { data } = useGet('getDaily'), text = data ? t(data.text) : '', n = data ? data.count + Number(data.mine) : 0, [back, setBack] = useView<string>('dia', '0', ['0', '1', '2', '3', '4', '5', '6']), old = Number(back), title = old && data ? t(data.past[old - 1]!) : text, name = (k: number) => k === 1 ? t('Ontem') : new Date(Date.now() - k * 864e5).toLocaleDateString(locale, { weekday: 'long' });
  return <Page title={t('Pergunta do dia')} trail={[[t('Início'), '/']]} say={[title || t('Pergunta do dia'), '']} tabs={[{ id: '0', label: t('Hoje') }, ...[1, 2, 3, 4, 5, 6].map((k) => ({ id: String(k), label: name(k) }))]} tab={back} onTab={setBack} sub={data && (old ? t('A pergunta já passou, mas as respostas ficaram') : data.mine && !data.count ? t('Já respondeste. Por agora és só tu.') : n ? plural(n, 'pessoa respondeu hoje', 'pessoas responderam hoje') : t('Ainda ninguém respondeu hoje'))}  actions={data && !old && <Button variant={data.mine ? 'secondary' : 'primary'} onClick={() => answer(data.text)}>{data.mine ? t('Responder outra vez') : t('Responder')}</Button>}>
    <Columns side={<Aside />}><Posts key={back} input={{ show: 'pergunta', ...(old && { back: old }) }} end={old ? undefined : t('Amanhã há outra pergunta.')} empty={old ? <Empty icon={MessageCircleQuestion} title={t('Ninguém respondeu nesse dia')} /> : <Empty icon={MessageCircleQuestion} title={t('Sê a primeira pessoa a responder')}>{t('A mesma pergunta chegou hoje a toda a gente.')}</Empty>} /></Columns>
  </Page>;
}
