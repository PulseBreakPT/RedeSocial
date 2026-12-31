import './palco.css';
// Todas as minhas histórias, mesmo as que já passaram das 24 horas. Só eu as vejo.
import './storyarchive.css';
import { Elsewhere } from '../features/society';
import { INK } from '../features/ink';
import { dayKey } from '../features/social';
import { Archive, CirclePlus, Star, CalendarDays, LayoutGrid, MapPin, MessageCircleQuestion, Sun, type LucideIcon } from 'lucide-react';
import type { Story } from '../../core/types';
import { useGet, useMe } from '../api/queries';
import { headline, openHighlights, openReels, openStoryMaker } from '../features/Stories';
import { Aside } from '../features/people';
import { Columns, Failed } from '../features/PostList';
import { Face } from '../features/story/Cover';
import { Page } from '../layout/Page';
import { locale, t } from '../lib/i18n';
import { ago, plural } from '../lib/util';
import { useView, useHabit } from '../lib/view';
import { Button, Card, Empty, Heading, Icon, IconButton } from '../ui/controls';
import { Pad, Select, Text } from '../ui/kit';
import { RowsSkeleton } from '../ui/Skeleton';

const month = (at: number) => { const x = new Date(at).toLocaleDateString(locale, { month: 'long', year: 'numeric' }); return x[0]!.toUpperCase() + x.slice(1); };
/** Um mês em calendário: cada dia mostra a última história que lá ficou. */
function Month({ at, list, open }: { at: number; list: Story[]; open: (s: Story) => void }) {
  const d = new Date(at), y = d.getFullYear(), m = d.getMonth(), skip = (new Date(y, m, 1).getDay() + 6) % 7, now = dayKey(Date.now()), by = new Map<string, Story[]>(); for (const s of list) by.set(dayKey(s.at), [...by.get(dayKey(s.at)) ?? [], s]);
  return <div className="x-mes" data-vazio={list.length ? undefined : ''} style={INK}>{Array.from({ length: 7 }, (_, i) => <small key={i} aria-hidden>{new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: 'narrow' })}</small>)}{Array.from({ length: skip }, (_, i) => <i key={`v${i}`} />)}{Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => { const key = `${y}-${m}-${i + 1}`, day = by.get(key)?.sort((a, b) => b.at - a.at), top = day?.[0]; return top ? <button key={key} type="button" className="h-prova" aria-label={`${new Date(top.at).toLocaleDateString(locale, { day: 'numeric', month: 'long' })}: ${headline(top) || t('Fotografia ou vídeo')}`} onClick={() => open(day.at(-1)!)}><Face story={top} /><b>{i + 1}</b>{day.length > 1 && <em>{day.length}</em>}</button> : <span key={key} data-hoje={key === now || undefined}>{i + 1}</span>; })}</div>;
}
const IDEAS: [LucideIcon, string, string][] = [[Sun, 'O teu bom dia', 'A janela, o café, a rua'], [MessageCircleQuestion, 'Uma pergunta', 'Deixa os amigos responderem'], [MapPin, 'Onde estás', 'Um sítio que valha a pena']];
export default function StoryArchive() {
  const now = Date.now();
  const me = useMe(), { data, error, refetch } = useGet('getStoryArchive'), years = [...new Set(data?.map((s) => String(new Date(s.at).getFullYear())))], [year, setYear] = useView<string>('ano', ''), [look, setLook] = useHabit('arquivo-vista', 'calendario', ['calendario', 'mosaico']), grid = look === 'mosaico', list = data?.filter((s) => !year || String(new Date(s.at).getFullYear()) === year) ?? [], months = [...new Set(list.map((s) => month(s.at)))];
  // Abre nesta história e segue pelas seguintes, pela ordem em que foram publicadas.
  const open = (s: Story) => { const line = [...list].sort((a, b) => a.at - b.at), from = line.slice(line.findIndex((k) => k.id === s.id)); openReels([{ author: me, stories: from.map((k) => ({ ...k, seen: false })), seen: true, close: false }]); };
  return <Page title={t('Arquivo de histórias')} sub={data?.length ? `${plural(data.length, 'história', 'histórias')}, ${t('só tu as vês')}` : t('Só tu vês o que está aqui')} trail={[[t('O teu perfil'), `/perfil/${me.handle}`]]} actions={!!data?.length && <Button icon={Star} onClick={() => openHighlights()}>{t('Novo destaque')}</Button>}><Columns side={<Aside />}>
    {error ? <Failed error={error} retry={() => void refetch()} /> : !data ? <Card><RowsSkeleton /></Card> : !data.length ? <Card><Empty icon={Archive} title={t('As tuas histórias vão ficar aqui')} action={<Button variant="primary" icon={CirclePlus} onClick={() => openStoryMaker()}>{t('Criar história')}</Button>}>{t('Ao fim de 24 horas saem do Início e ficam guardadas aqui, só para ti.')}</Empty><Pad><Heading>{month(now)}</Heading><Text kind="muted">{t('Cada dia em que contares uma história ganha aqui a sua imagem.')}</Text><Month at={now} list={[]} open={open} /></Pad><ul className="x-ideias" style={INK}>{IDEAS.map(([icon, name, why]) => <li key={name}><button type="button" onClick={() => openStoryMaker()}><span><Icon as={icon} /></span><b>{t(name)}</b><small>{t(why)}</small></button></li>)}</ul></Card> : <>
      {years.length > 1 && <Card><Pad><Select compact label={t('Ano')} value={year} onChange={setYear} options={[['', t('Todos os anos')], ...years.map((y) => [y, y] as const)]} /></Pad></Card>}
      {months.map((m) => <Card key={m} data-peca={m === months[0] ? 'preto mes' : 'mes'}><Pad><Heading action={m === months[0] && <IconButton label={grid ? t('Ver no calendário') : t('Ver em mosaico')} icon={grid ? CalendarDays : LayoutGrid} onClick={() => setLook(grid ? 'calendario' : 'mosaico')} />}>{m}</Heading>{!grid && <Month at={list.find((s) => month(s.at) === m)!.at} list={list.filter((s) => month(s.at) === m)} open={open} />}{grid && <div className="h-arquivo" style={{ paddingTop: 12 }}>{list.filter((s) => month(s.at) === m).map((s) => <button key={s.id} type="button" className="h-prova" aria-label={`${headline(s) || t('Fotografia ou vídeo')}, ${ago(s.at)}`} onClick={() => open(s)}><Face story={s} /></button>)}</div>}</Pad></Card>)}
    </>}
  {data?.length === 0 && <Elsewhere alone title={t('O que se anda a contar')} />}</Columns></Page>;
}
