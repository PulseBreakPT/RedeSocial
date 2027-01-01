import './palco.css';
import './question.css';
import { Perguntas } from '../features/montra/momentos';
import { Elsewhere } from '../features/society';
import { useView } from '../lib/view';
import { Lock, MessageCircleQuestion, Search, Share2, X } from 'lucide-react';
import { lazy, Suspense, useDeferredValue, useState } from 'react';
import { useSearchParams } from 'react-router';
import { openShareLink } from '../features/ShareDialog';
import { Filtrar } from '../ui/Filtrar';
import { Line, Pad, SearchField, Select, Stack } from '../ui/kit';
import { fire, useGet, useMe } from '../api/queries';
import { answer } from '../features/Daily';
import { With } from '../features/people';
import { Columns, Posts } from '../features/PostList';
import { Page } from '../layout/Page';
import { locale, t } from '../lib/i18n';
import { absolute, calm, plural } from '../lib/util';
import { Button, Card, Empty, IconButton, Avatar } from '../ui/controls';

const Amigos = lazy(() => import('../features/Perguntas')), Feita = lazy(() => import('../features/Perguntas').then((m) => ({ default: m.Feita })));
type Kind = 'texto' | 'foto' | 'video' | 'audio';
/** Com `feita`, a pergunta é a de uma pessoa; sem ela, a do dia. */
export default function Question() {
  const [params, setParams] = useSearchParams(), made = params.get('feita');
  return made ? <Page title={t('Pergunta')}><Columns><Suspense fallback={null}><Feita key={made} id={made} back={() => setParams({}, { replace: true })} /></Suspense></Columns></Page> : <Today />;
}
/** As respostas de hoje à pergunta do dia. Amanhã há outra. */
function Today() {
  const { data } = useGet('getDaily'), text = data ? t(data.text) : '', n = data ? data.count + Number(data.mine) : 0, [back, setBack] = useView<string>('dia', '0', Array.from({ length: 29 }, (_, k) => String(k))), [kind, setKind] = useView<Kind | ''>('formato', '', ['', 'texto', 'foto', 'video', 'audio']), [close, setClose] = useView<'' | 'amigos'>('de', '', ['', 'amigos']), [q, setQ] = useState(''), [seek, setSeek] = useState(false), find = useDeferredValue(q.trim()), old = Number(back), title = old && data ? t(data.past[old - 1] ?? '') : text, name = (k: number) => k === 1 ? t('Ontem') : new Date(Date.now() - k * 864e5).toLocaleDateString(locale, { weekday: 'long' });
  const me = useMe(), shut = !old && !!data && !data.mine && data.count > 0;
  return <Page title={t('Pergunta do dia')} tabs={[{ id: '0', label: t('Hoje') }, ...[1, 2, 3, 4, 5, 6].map((k) => ({ id: String(k), label: name(k) }))]} tab={back} onTab={setBack} tabEnd={shut ? undefined : <IconButton label={seek ? t('Fechar a procura') : t('Procurar nas respostas')} icon={seek ? X : Search} aria-expanded={seek} onClick={() => { setSeek(!seek); setQ(''); }} />} sub={data && (old ? t('O dia já passou, mas as respostas ficaram') : data.mine && !data.count ? t('Já respondeste. Para já, és só tu.') : n ? plural(n, 'pessoa respondeu hoje', 'pessoas responderam hoje') : t('Hoje ainda ninguém respondeu'))} actions={<IconButton label={t('Partilhar a pergunta')} icon={Share2} onClick={() => openShareLink(absolute(`/pergunta${old ? `?dia=${old}` : ''}`), title)} />} above={data && <section className="x-pergunta q-pergunta"><div className="x-pergunta-titulo"><h2>{title}</h2></div>{!!old && <small>{name(old)}</small>}{!old && data.by && <small>{t('Sugerida por {name}', { name: data.by.name })}</small>}{!old && data.people.length > 0 && <With deck who={data.people} of={data.count} say={data.count === 1 ? t('já respondeu') : t('já responderam')} />}{!old && <button type="button" onClick={() => answer(data.text)}><Avatar who={me} size={32} />{data.mine ? t('Responder outra vez') : t('Escreve a tua resposta…')}</button>}</section>}>
    <Columns>{!old && <Suspense fallback={null}><Amigos /></Suspense>}{shut ? <Card><Empty icon={Lock} title={data.count === 1 ? t('Já há uma resposta à tua espera') : t('Já há {n} respostas à tua espera', { n: data.count })} action={<Line gap={8} wrap><Button variant="primary" onClick={() => answer(data.text)}>{t('Responder')}</Button><Button onClick={() => fire('passDaily', { on: !data.pass })}>{data.pass ? t('Afinal respondo') : t('Hoje passo')}</Button></Line>}>{data.pass ? t('Hoje passaste. Amanhã as respostas ficam abertas a toda a gente.') : t('Responde e ficam abertas. Se hoje não te apetece, amanhã já se podem ler.')}</Empty></Card> : <><Card><Pad><Stack gap={8}><Filtrar n={Number(!!close) + Number(!!kind) + Number(old > 6)} clear={() => { setClose(''); setKind(''); setBack('0'); }} search={seek && <SearchField autoFocus label={t('Procurar nas respostas')} value={q} maxLength={60} onChange={setQ} />}><Line gap={8} wrap><Select compact label={t('De quem')} value={close} onChange={setClose} options={[['', t('Toda a gente')], ['amigos', t('Só amigos')]]} /><Select compact label={t('Formato')} value={kind} onChange={setKind} options={[['', t('Tudo')], ['texto', t('Texto')], ['foto', t('Fotografia')], ['video', t('Vídeo')], ['audio', t('Voz')]]} /><Select compact label={t('Semanas anteriores')} value={old > 6 ? back : ''} onChange={(k) => setBack(k || '0')} options={[['', t('Esta semana')], ...Array.from({ length: 22 }, (_, k) => [String(k + 7), new Date(Date.now() - (k + 7) * 864e5).toLocaleDateString(locale, { day: 'numeric', month: 'long' })] as [string, string])]} /></Line></Filtrar></Stack></Pad></Card><Posts key={back + kind + close + find} input={{ show: 'pergunta', ...(kind && { kind }), ...(close && { close: true }), ...(find && { q: find }), ...(old && { back: old }) }} end={old ? undefined : t('Amanhã há mais.')} empty={kind || close || find ? <Empty icon={MessageCircleQuestion} title={t('Com estes filtros não encontrámos nada')} /> : old ? <Empty icon={MessageCircleQuestion} title={t('Ninguém respondeu nesse dia')} /> : <Empty icon={MessageCircleQuestion} title={t('Ainda ninguém respondeu. Começa tu')}>{t('Hoje, a pergunta é a mesma para toda a gente.')}</Empty>} /></>}{data && !n && <Elsewhere alone title={old ? t('Entretanto, por cá') : t('Enquanto não chegam respostas')} />}{data && <Perguntas past={data.past} at={old} go={(d) => { setBack(String(d)); scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); }} />}</Columns>
  </Page>;
}
