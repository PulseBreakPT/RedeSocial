// Todas as minhas histórias, mesmo as que já passaram das 24 horas. Só eu as vejo.
import { Archive, CirclePlus, Star } from 'lucide-react';
import type { Story } from '../../core/types';
import { useGet, useMe } from '../api/queries';
import { headline, openHighlights, openReels, openStoryMaker } from '../features/Stories';
import { Aside } from '../features/people';
import { Columns, Failed } from '../features/PostList';
import { Face } from '../features/story/Cover';
import { Page } from '../layout/Page';
import { locale, t } from '../lib/i18n';
import { ago, plural } from '../lib/util';
import { useView } from '../lib/view';
import { Button, Card, Empty, Heading } from '../ui/controls';
import { Pad, Select } from '../ui/kit';
import { RowsSkeleton } from '../ui/Skeleton';

const month = (at: number) => { const x = new Date(at).toLocaleDateString(locale, { month: 'long', year: 'numeric' }); return x[0]!.toUpperCase() + x.slice(1); };
export default function StoryArchive() {
  const me = useMe(), { data, error, refetch } = useGet('getStoryArchive'), years = [...new Set(data?.map((s) => String(new Date(s.at).getFullYear())))], [year, setYear] = useView<string>('ano', ''), list = data?.filter((s) => !year || String(new Date(s.at).getFullYear()) === year) ?? [], months = [...new Set(list.map((s) => month(s.at)))];
  // Abre nesta história e segue pelas seguintes, pela ordem em que foram publicadas.
  const open = (s: Story) => { const line = [...list].sort((a, b) => a.at - b.at), from = line.slice(line.findIndex((k) => k.id === s.id)); openReels([{ author: me, stories: from.map((k) => ({ ...k, seen: false })), seen: true, close: false }]); };
  return <Page title={t('Arquivo de histórias')} sub={data?.length ? `${plural(data.length, 'história', 'histórias')} · ${t('só tu as vês')}` : t('Só tu vês o que está aqui')} trail={[[t('O teu perfil'), `/perfil/${me.handle}`]]} actions={!!data?.length && <Button icon={Star} onClick={() => openHighlights()}>{t('Novo destaque')}</Button>}><Columns side={<Aside />}>
    {error ? <Failed error={error} retry={() => void refetch()} /> : !data ? <Card><RowsSkeleton /></Card> : !data.length ? <Card><Empty icon={Archive} title={t('As tuas histórias vão ficar aqui')} action={<Button variant="primary" icon={CirclePlus} onClick={() => openStoryMaker()}>{t('Criar história')}</Button>}>{t('Ao fim de 24 horas saem do Início e ficam guardadas aqui, só para ti.')}</Empty></Card> : <>
      {years.length > 1 && <Card><Pad><Select compact label={t('Ano')} value={year} onChange={setYear} options={[['', t('Todos os anos')], ...years.map((y) => [y, y] as const)]} /></Pad></Card>}
      {months.map((m) => <Card key={m}><Pad><Heading>{m}</Heading><div className="h-arquivo" style={{ paddingTop: 12 }}>{list.filter((s) => month(s.at) === m).map((s) => <button key={s.id} type="button" className="h-prova" aria-label={`${headline(s) || t('Fotografia ou vídeo')}, ${ago(s.at)}`} onClick={() => open(s)}><Face story={s} who={me} /></button>)}</div></Pad></Card>)}
    </>}
  </Columns></Page>;
}
