import { useView } from '../lib/view';
import { MessageCircleQuestion, Share2 } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { openShareLink } from '../features/ShareDialog';
import { Filters } from '../ui/Filters';
import { Pad, SearchField, Select, Stack } from '../ui/kit';
import { useGet } from '../api/queries';
import { answer } from '../features/Daily';
import { Aside } from '../features/people';
import { Columns, Posts } from '../features/PostList';
import { Page } from '../layout/Page';
import { locale, t } from '../lib/i18n';
import { absolute, plural } from '../lib/util';
import { Button, Card, Empty, IconButton } from '../ui/controls';

type Kind = 'texto' | 'foto' | 'video' | 'audio';
/** As respostas de hoje à pergunta do dia. Amanhã há outra. */
export default function Question() {
  const { data } = useGet('getDaily'), text = data ? t(data.text) : '', n = data ? data.count + Number(data.mine) : 0, [back, setBack] = useView<string>('dia', '0', Array.from({ length: 29 }, (_, k) => String(k))), [kind, setKind] = useView<Kind | ''>('formato', '', ['', 'texto', 'foto', 'video', 'audio']), [close, setClose] = useView<'' | 'amigos'>('de', '', ['', 'amigos']), [q, setQ] = useState(''), find = useDeferredValue(q.trim()), old = Number(back), title = old && data ? t(data.past[old - 1] ?? '') : text, name = (k: number) => k === 1 ? t('Ontem') : new Date(Date.now() - k * 864e5).toLocaleDateString(locale, { weekday: 'long' });
  return <Page title={t('Pergunta do dia')} trail={[[t('Início'), '/']]} say={[title || t('Pergunta do dia'), '']} tabs={[{ id: '0', label: t('Hoje') }, ...[1, 2, 3, 4, 5, 6].map((k) => ({ id: String(k), label: name(k) }))]} tab={back} onTab={setBack} sub={data && (old ? t('A pergunta já passou, mas as respostas ficaram') : data.mine && !data.count ? t('Já respondeste. Para já, és só tu.') : n ? plural(n, 'pessoa respondeu hoje', 'pessoas responderam hoje') : t('Ainda ninguém respondeu hoje'))}  actions={<><IconButton label={t('Partilhar a pergunta')} icon={Share2} onClick={() => openShareLink(absolute(`/pergunta${old ? `?dia=${old}` : ''}`), title)} />{data && !old && <Button variant={data.mine ? 'secondary' : 'primary'} onClick={() => answer(data.text)}>{data.mine ? t('Responder outra vez') : t('Responder')}</Button>}</>}>
    <Columns side={<Aside />}><Card><Pad><Stack gap={12}><SearchField label={t('Procurar nas respostas')} value={q} maxLength={60} onChange={setQ} /><Filters><Select compact label={t('De quem')} value={close} onChange={setClose} options={[['', t('Toda a gente')], ['amigos', t('Só amigos')]]} /><Select compact label={t('Formato')} value={kind} onChange={setKind} options={[['', t('Tudo')], ['texto', t('Texto')], ['foto', t('Fotografia')], ['video', t('Vídeo')], ['audio', t('Voz')]]} /><Select compact label={t('Semanas anteriores')} value={old > 6 ? back : ''} onChange={(k) => setBack(k || '0')} options={[['', t('Esta semana')], ...Array.from({ length: 22 }, (_, k) => [String(k + 7), new Date(Date.now() - (k + 7) * 864e5).toLocaleDateString(locale, { day: 'numeric', month: 'long' })] as [string, string])]} /></Filters></Stack></Pad></Card><Posts key={back + kind + close + find} input={{ show: 'pergunta', ...(kind && { kind }), ...(close && { close: true }), ...(find && { q: find }), ...(old && { back: old }) }} end={old ? undefined : t('Amanhã há outra pergunta.')} empty={kind || close || find ? <Empty icon={MessageCircleQuestion} title={t('Com estes filtros não há nada')} /> : old ? <Empty icon={MessageCircleQuestion} title={t('Ninguém respondeu nesse dia')} /> : <Empty icon={MessageCircleQuestion} title={t('Ainda ninguém respondeu. Começa tu')}>{t('A mesma pergunta chegou hoje a toda a gente.')}</Empty>} /></Columns>
  </Page>;
}
