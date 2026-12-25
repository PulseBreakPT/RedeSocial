import { useHabit, useView } from '../lib/view';
import { BellRing, Bookmark, FolderPlus, LayoutGrid, Pencil, Rows3, Share2, Trash2 } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { useDo, useGet, usePages } from '../api/queries';
import { Mosaic } from '../features/Mosaic';
import { Aside } from '../features/people';
import { pickPeople } from '../features/pick';
import { Columns, Posts } from '../features/PostList';
import { t } from '../lib/i18n';
import * as stylex from '@stylexjs/stylex';
import { c } from '../theme/tokens.stylex';
import { Photo } from '../ui/media';
import { firstName, plural } from '../lib/util';
import { Page } from '../layout/Page';
import { ask } from '../ui/ask';
import { Button, Card, Empty, GoButton, Icon, IconButton, PAPERS } from '../ui/controls';
import { Line, Menu, Pad, SearchField, Text } from '../ui/kit';

const s = stylex.create({
  boxes: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(140px, 44%), 1fr))', gap: '16px 12px' }, box: { display: 'grid', alignContent: 'start', gap: 2, textAlign: 'left', minWidth: 0 },
  front: { display: 'grid', placeItems: 'center', aspectRatio: '4 / 3', marginBottom: 6, borderRadius: 16, overflow: 'hidden', backgroundColor: c.inset, color: c.muted }, say: { marginInline: 12, fontSize: 14, fontWeight: 650, lineHeight: 1.3, textAlign: 'center', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflowWrap: 'anywhere' },
});
export default function Saved() {
  const { data: boxes } = useGet('getBoxes'), { data: lost } = useGet('getLostSaves'), drop = useDo('dropLostSaves'), [asked, setTab] = useView<string>('ver', 'tudo'), [look, setLook] = useHabit('guardados', 'mosaico', ['mosaico', 'lista']), wall = look === 'mosaico', tab = asked === 'lembretes' || !boxes || boxes.some((b) => b.id === asked) ? asked : 'tudo', box = boxes?.find((b) => b.id === tab), [q, setQ] = useState(''), find = useDeferredValue(q.trim()), some = !!usePages('getPosts', { show: 'guardadas' }).data?.pages[0]?.items.length, save = useDo('saveBox', { done: (b) => setTab(b.id) }), del = useDo('deleteBox', { done: () => setTab('tudo'), ok: t('Coleção apagada. As publicações continuam guardadas.') });
  const create = async () => { const name = await ask({ title: t('Nova coleção'), field: { label: t('Nome'), max: 40, min: 1 }, yes: t('Criar') }); if (name) save.mutate({ name }); };
  return (
    <Page title={t('Guardados')} sub={t('Só tu vês o que guardas, a não ser nas coleções que partilhares')} actions={<Button icon={FolderPlus} onClick={create}>{t('Nova coleção')}</Button>} tabs={[{ id: 'tudo', label: t('Tudo') }, { id: 'lembretes', label: t('Lembretes') }, ...boxes?.map((b) => ({ id: b.id, label: b.name, count: b.count })) ?? []]} tab={tab} onTab={setTab} tabEnd={<IconButton label={wall ? t('Ver em lista') : t('Ver em mosaico')} icon={wall ? Rows3 : LayoutGrid} onClick={() => setLook(wall ? 'lista' : 'mosaico')} />}>
      <Columns side={<Aside />}>
        {tab === 'tudo' && !!boxes?.length && <Card><Pad><div {...stylex.props(s.boxes)}>{boxes.map((b) => <button key={b.id} type="button" onClick={() => setTab(b.id)} {...stylex.props(s.box)}><span {...stylex.props(s.front, b.cover && !b.cover.photo && PAPERS[b.cover.tone])}>{b.cover?.photo ? <Photo id={b.cover.photo} /> : b.cover?.text ? <span {...stylex.props(s.say)}>{b.cover.text}</span> : <Icon as={Bookmark} size={26} />}</span><Text as="span" kind="strong">{b.name}</Text><Text as="span" kind="small">{plural(b.count, 'publicação', 'publicações')}{!b.mine && ` · ${firstName(b.owner.name)}`}</Text></button>)}</div></Pad></Card>}
        {tab === 'tudo' && !!lost?.length && <Card><Pad><Line between gap={12} wrap><span><Text as="span" kind="strong">{lost.length === 1 ? t('Uma publicação que guardaste já não está disponível') : t('{n} publicações que guardaste já não estão disponíveis', { n: lost.length })}</Text><Text as="span" kind="small">{t('Foi apagada, ou quem a fez deixou de a mostrar.')}</Text>{lost.filter((k) => k.note).map((k) => <Text key={k.id} kind="muted">{t('A tua nota')}: {k.note}</Text>)}</span><Button small disabled={drop.isPending} onClick={() => drop.mutate(undefined)}>{t('Retirar dos guardados')}</Button></Line></Pad></Card>}
        {box && <Card><Pad><Line between wrap><Text kind="muted">{box.mine ? box.shared.length ? t('Partilhada com {names}', { names: box.shared.map((p) => firstName(p.name)).join(', ') }) : t('Só tu vês esta coleção') : t('Coleção de {name}', { name: box.owner.name })}</Text>{box.mine && <Menu label={t('Opções da coleção')} items={[{ label: t('Partilhar com amigos'), icon: Share2, run: () => pickPeople({ title: t('Partilhar coleção'), yes: t('Guardar'), value: box.shared.map((p) => p.id), max: 50, hint: t('Quem escolheres vê o que está aqui.'), onDone: (shared) => save.mutate({ id: box.id, name: box.name, shared }) }) }, { label: t('Mudar o nome'), icon: Pencil, run: async () => { const name = await ask({ title: t('Mudar o nome'), field: { label: t('Nome'), value: box.name, max: 40, min: 1 } }); if (name) save.mutate({ id: box.id, name, shared: box.shared.map((p) => p.id) }); } }, { label: t('Apagar coleção'), icon: Trash2, danger: true, run: async () => { if (await ask({ title: t('Apagar a coleção?'), text: t('As publicações continuam em Guardados.'), yes: t('Apagar'), danger: true })) del.mutate({ id: box.id }); } }]} />}</Line></Pad></Card>}
        {tab !== 'lembretes' && some && <Card><Pad><SearchField label={t('Procurar no que guardaste')} value={q} onChange={setQ} /></Pad></Card>}
        <Posts key={`${tab}${find}`} input={{ ...(tab === 'tudo' ? { show: 'guardadas' as const } : tab === 'lembretes' ? { show: 'lembretes' as const } : { box: tab }), ...(find && tab !== 'lembretes' && { q: find }) }} draw={wall && tab !== 'lembretes' ? (posts) => <Card><div style={{ paddingTop: 14 }}><Mosaic posts={posts} /></div></Card> : undefined} empty={tab === 'lembretes' ? <Empty icon={BellRing} title={t('Sem lembretes marcados')}>{t('Numa publicação, escolhe Lembrar-me disto e a hora. Avisamos-te nessa altura.')}</Empty> : find ? <Empty icon={Bookmark} title={t('Nada guardado com isso')}>{t('Experimenta outra palavra, ou o nome de quem publicou.')}</Empty> : box ? <Empty icon={Bookmark} title={t('Esta coleção ainda está vazia')} action={some && <Button onClick={() => setTab('tudo')}>{t('Ver tudo o que guardaste')}</Button>}>{t('Ao guardares uma publicação, escolhe esta coleção.')}</Empty> : <Empty icon={Bookmark} title={t('Ainda não guardaste nada')} action={<GoButton to="/explorar">{t('Explorar publicações')}</GoButton>}>{t('Toca em Guardar numa publicação para a encontrares aqui depois.')}</Empty>} />
      </Columns>
    </Page>
  );
}
