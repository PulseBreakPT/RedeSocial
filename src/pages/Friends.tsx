import * as stylex from '@stylexjs/stylex';
import { ArrowDownWideNarrow, Cake, ContactRound, FileUp, ListPlus, MapPin, Navigation, Pencil, QrCode, ShieldCheck, Star, Trash2, UserRoundPlus, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import type { Person } from '../../core/types';
import { auth, DEMO, type Out } from '../api/backend';
import { useDo, useGet, useMe } from '../api/queries';
import { openPlan } from '../features/gather';
import { Aside, Cards, PersonCard, PersonRow } from '../features/people';
import { pickPeople } from '../features/pick';
import { Mate, Mates } from '../features/rows';
import { Columns } from '../features/PostList';
import { openShareLink } from '../features/ShareDialog';
import { locale, t } from '../lib/i18n';
import { pick, where } from '../lib/media';
import { absolute, ago, firstName, fold, plural } from '../lib/util';
import { Page, tight } from '../layout/Page';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Empty, GoButton, Heading } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Chips, Line, Menu, Pad, Row, SearchField, Select, Stack, Text } from '../ui/kit';
import { MapView } from '../ui/Map';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';
import { openQr } from './Profile';

const s = stylex.create({ flat: { borderTopWidth: 0 }, near: { paddingBlock: 4 } });
type Tab = 'todos' | 'pedidos' | 'sugestoes' | 'listas' | 'mapa';
/** Lê contactos de um ficheiro .vcf ou .csv, sem o enviar: só seguem os emails e números. */
const parse = (raw: string) => [...new Set([...raw.replace(/=\r?\n/g, '').matchAll(/[\w.+-]+@[\w-]+\.[\w.-]+|\+?\d[\d ().-]{7,16}\d/g)].map((m) => m[0].trim()))].slice(0, 1000);
type Picker = { contacts?: { select(p: string[], o: { multiple: boolean }): Promise<{ email?: string[]; tel?: string[] }[]> } };
function Import({ onClose }: { onClose: () => void }) {
  const me = useMe(), [found, setFound] = useState<Person[]>(), [total, setTotal] = useState(0), [busy, setBusy] = useState(false), nav = navigator as Navigator & Picker, url = absolute(`/entrar?convite=${me.handle}`);
  const match = async (list: string[]) => { if (!list.length) return toast(t('Não encontrámos emails nem números nesse ficheiro.')); setBusy(true); try { setTotal(list.length); setFound(await auth('matchContacts', { contacts: list })); } catch (e) { toast((e as Error).message); } setBusy(false); };
  return <Dialog title={t('Encontrar quem já conheces')} onClose={onClose}><Stack gap={16}>
    <Line gap={12} top><ShieldCheck size={22} style={{ flexShrink: 0 }} /><Text kind="muted">{t('Comparamos os contactos uma vez e deitamo-los fora. Ninguém é avisado, e só aparece quem confirmou esse email ou número.')}</Text></Line>
    <Line gap={8} wrap>{nav.contacts && <Button variant="primary" icon={ContactRound} disabled={busy} onClick={async () => { try { const l = await nav.contacts!.select(['email', 'tel'], { multiple: true }); await match(l.flatMap((x) => [...x.email ?? [], ...x.tel ?? []])); } catch { /* fechou a agenda */ } }}>{t('Escolher da agenda')}</Button>}<Button icon={FileUp} disabled={busy} onClick={async () => { const [f] = await pick('.vcf,.csv,text/vcard,text/csv'); if (f) await match(parse(await f.text())); }}>{t('Abrir ficheiro .vcf ou .csv')}</Button></Line>
    {found && (found.length ? <ul>{found.map((p) => <PersonRow key={p.id} who={p} />)}</ul> : <Text>{t('Dos {n} contactos, ainda nenhum está aqui.', { n: total })}{DEMO && ` ${t('Nesta demonstração só há pessoas fictícias.')}`}</Text>)}
    <Stack gap={8}><Text kind="strong">{t('Convidar para a rede')}</Text><Line gap={8} wrap><Button onClick={() => { onClose(); openShareLink(url, t('Junta-te a mim no Largo')); }}>{t('Enviar convite')}</Button><Button icon={QrCode} onClick={() => openQr(url, t('Convite de {name}', { name: firstName(me.name) }))}>{t('Código QR')}</Button></Line></Stack>
  </Stack></Dialog>;
}
/** Quilómetros em linha reta. */
const distance = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => { const r = Math.PI / 180, h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
function FriendMap() {
  const me = useMe(), mine = me.place, { data } = useGet('getMap'), navigate = useNavigate(), share = useDo('sharePlace', { also: ['me'], ok: t('Localização partilhada durante 24 horas.') }), stop = useDo('stopPlace', { also: ['me'], ok: t('Já ninguém te vê no mapa.') }), set = useDo('updateSettings', { also: ['people'] });
  const go = async () => { try { const p = await where(), label = await ask({ title: t('Como se chama o sítio?'), text: t('Opcional. Os teus amigos veem o nome em vez de um ponto.'), field: { label: t('Nome do sítio'), max: 60 }, yes: t('Partilhar'), no: t('Cancelar') }); if (label !== false) share.mutate({ ...p, ...(label && { label }) }); } catch (e) { toast((e as Error).message); } };
  return <Card><Pad><Stack><Line between wrap gap={12}><Select compact label={t('Quem me vê no mapa')} value={me.settings.mapa} onChange={(mapa) => set.mutate({ mapa })} options={[['ninguem', t('Ninguém me vê')], ['proximos', t('Veem-me os próximos')], ['amigos', t('Veem-me os amigos')]]} />{me.place ? <Button onClick={() => stop.mutate()}>{t('Sair do mapa')}</Button> : <Button variant="primary" icon={MapPin} disabled={me.settings.mapa === 'ninguem'} onClick={() => void go()}>{t('Partilhar onde estou')}</Button>}</Line><MapView spots={data?.map((p) => ({ id: p.person.id, lat: p.lat, lng: p.lng, label: `${p.person.name}${p.label ? `, ${p.label}` : ''}, ${ago(p.at)}`, draw: <Avatar who={p.person} size={42} />, onClick: () => void navigate(`/perfil/${p.person.handle}`) })) ?? []} />{!data?.length && <Text kind="muted">{t('Ninguém está a partilhar. A posição apaga-se sozinha ao fim de 24 horas.')}</Text>}</Stack></Pad>{!!data?.length && <ul>{data.filter((p) => p.person.id !== me.id).map((p) => ({ ...p, km: mine && distance(mine, p) })).sort((a, b) => (a.km ?? 0) - (b.km ?? 0)).map((p) => <PersonRow key={p.person.id} who={p.person} why={[p.km !== undefined && (p.km < 1 ? t('A menos de 1 km') : t('A {n} km', { n: Math.round(p.km) })), p.label, ago(p.at)].filter(Boolean).join(' · ')}><Button small onClick={() => openPlan({ who: [p.person], ...(p.label && { place: p.label }) })}>{t('Combinar')}</Button><Button small icon={Navigation} onClick={() => window.open(`https://www.openstreetmap.org/directions?to=${p.lat}%2C${p.lng}`, '_blank', 'noopener')}>{t('Como chegar')}</Button></PersonRow>)}</ul>}</Card>;
}
function Lists() {
  const { data } = useGet('getLists'), save = useDo('saveList', { ok: t('Lista guardada.') }), del = useDo('deleteList'), create = async () => { const name = await ask({ title: t('Nova lista'), field: { label: t('Nome'), max: 40, min: 1 }, yes: t('Continuar') }); if (name) pickPeople({ title: name, yes: t('Criar lista'), min: 1, onDone: (people) => save.mutate({ name, people }) }); };
  return <Card><Pad><Heading action={<Button small icon={ListPlus} onClick={create}>{t('Nova lista')}</Button>}>{t('Listas')}</Heading><Text kind="muted">{t('Cada lista é um feed só com essas pessoas. Ninguém sabe em que listas está.')}</Text></Pad><ul>{data?.map((l) => <Row key={l.id} title={l.name} sub={l.people.length ? l.people.map((p) => firstName(p.name)).join(', ') : t('Vazia')}><Menu label={t('Opções da lista')} items={[{ label: t('Escolher pessoas'), icon: UsersRound, run: () => pickPeople({ title: l.name, yes: t('Guardar'), value: l.people.map((p) => p.id), onDone: (people) => save.mutate({ id: l.id, name: l.name, people }) }) }, { label: t('Mudar o nome'), icon: Pencil, run: async () => { const name = await ask({ title: t('Mudar o nome'), field: { label: t('Nome'), value: l.name, max: 40, min: 1 } }); if (name) save.mutate({ id: l.id, name, people: l.people.map((p) => p.id) }); } }, { label: t('Apagar lista'), icon: Trash2, danger: true, run: () => del.mutate({ id: l.id }) }]} /></Row>)}</ul>{data && !data.length && <Pad><Text>{t('Ainda não tens listas.')}</Text></Pad>}</Card>;
}
type Mate = Out<'getPeople'>[number]; type Sort = 'proximos' | 'nome' | 'recentes' | 'calados'; type Only = 'todos' | 'online' | 'proximos' | 'terra';
const WHY = [['amigos', 'Amigos em comum'], ['grupos', 'Comunidades'], ['cidade', 'Da tua terra'], ['trabalho', 'O mesmo trabalho']] as const;
const ORDER: [Sort, string][] = [['proximos', 'Próximos primeiro'], ['nome', 'Por nome'], ['recentes', 'Mais recentes'], ['calados', 'Há mais tempo sem falar']];
const SORTS: Record<Sort, (a: Mate, b: Mate) => number> = { proximos: (a, b) => Number(b.close) - Number(a.close), nome: () => 0, recentes: (a, b) => (b.since ?? 0) - (a.since ?? 0), calados: (a, b) => (a.talked ?? 0) - (b.talked ?? 0) };
export default function Friends() {
  const me = useMe(), [sort, setSort] = useState<Sort>('proximos'), [only, setOnly] = useState<Only>('todos'), [why, setWhy] = useState('');
  const { data } = useGet('getPeople'), { data: ideas } = useGet('suggestPeople'), [params, setParams] = useSearchParams(), [q, setQ] = useState(''), got = data?.filter((p) => p.friendship === 'recebido') ?? [], sent = data?.filter((p) => p.friendship === 'enviado') ?? [], friends = data?.filter((p) => p.friendship === 'amigo') ?? [], tab = (params.get('ver') as Tab | null) ?? (got.length ? 'pedidos' : 'todos'), bond = useDo('setLink'), f = fold(q), list = friends.filter((p) => fold(`${p.name} ${p.handle}`).includes(f) && (only === 'todos' || (only === 'online' ? p.online : only === 'proximos' ? p.close : !!me.city && fold(p.city ?? '') === fold(me.city)))).sort(SORTS[sort]), said = (p: Mate) => (sort === 'recentes' && p.since ? t('Amigos desde {when}', { when: new Date(p.since).toLocaleDateString(locale, { month: 'long', year: 'numeric' }) }) : sort === 'calados' ? p.talked ? t('Falaram {when}', { when: ago(p.talked) }) : t('Ainda não conversaram') : undefined);
  const reasons = WHY.filter(([k]) => ideas?.some((p) => p.all.includes(k))), shown = ideas?.filter((p) => !why || p.all.includes(why)), about = (p: Out<'suggestPeople'>[number]) => (p.mutual ? undefined : p.club ? t('Também está em {name}', { name: p.club }) : p.all.includes('cidade') ? t('Da tua terra') : p.all.includes('trabalho') ? t('O mesmo trabalho') : undefined);
  // Com a ordem de sempre, quem está cá agora vem à frente e à parte.
  const parts = sort === 'proximos' && !q && only !== 'online' ? [[t('No largo agora'), list.filter((p) => p.online)] as const, [t('Os outros amigos'), list.filter((p) => !p.online)] as const].filter(([, l]) => l.length) : [['', list] as const];
  const hints = <Card>{!!ideas?.length && <Pad><Heading>{t('Pessoas que talvez conheças')}</Heading><Text kind="muted">{t('Aparecem por terem amigos, comunidades ou a cidade em comum contigo.')}</Text>{reasons.length > 1 && <div style={{ paddingTop: 14 }}><Chips row label={t('Porque é que se devem conhecer')} value={why} onChange={setWhy} options={[['', t('Todas')], ...reasons.map(([k, n]) => [k, t(n)] as [string, string])]} /></div>}</Pad>}{shown?.length ? <Cards>{shown.map((p) => { const say = about(p); return <PersonCard key={p.id} who={p} drop by={p.by} {...(say && { say })} />; })}</Cards> : <Empty icon={UsersRound} title={t('Já conheces toda a gente')}>{t('Quando chegar alguém novo, apresentamos-vos aqui.')}</Empty>}</Card>;
  return (
    <Page title={t('Amigos')} sub={data && plural(friends.length, 'amigo', 'amigos')} actions={<><GoButton to="/aniversarios" icon={Cake} style={tight}>{t('Aniversários')}</GoButton><Button variant="primary" icon={UserRoundPlus} style={tight} onClick={() => show((close) => <Import onClose={close} />)}>{t('Encontrar pessoas')}</Button></>} tabs={[{ id: 'todos', label: t('Todos') }, { id: 'pedidos', label: t('Pedidos'), count: got.length }, { id: 'sugestoes', label: t('Sugestões') }, { id: 'listas', label: t('Listas') }, { id: 'mapa', label: t('Mapa') }] satisfies { id: Tab; label: string; count?: number }[]} tab={tab} onTab={(v) => setParams({ ver: v }, { replace: true })}>
      <Columns side={<Aside without="pedidos" />}>
        {!data ? <Card><RowsSkeleton /></Card> : tab === 'todos' ? <><Card><Pad><Line gap={6}><SearchField label={t('Procurar nos amigos')} value={q} onChange={setQ} />{friends.length > 4 && <Menu label={t('Ordenar')} icon={ArrowDownWideNarrow} items={ORDER.map(([id, label]) => ({ label: t(label), on: sort === id, run: () => setSort(id) }))} />}</Line>{friends.length > 4 && <div style={{ paddingTop: 12 }}><Chips row label={t('Mostrar')} value={only} onChange={setOnly} options={[['todos', t('Todos')], ['online', t('Online')], ['proximos', t('Próximos')], ...(me.city ? [['terra', t('Da minha terra')] as [Only, string]] : [])]} /></div>}</Pad></Card>
          {list.length ? parts.map(([name, l]) => <Card key={name} label={name || undefined} style={s.flat}>{name && <Pad style={s.near}><Heading>{name}</Heading></Pad>}<Mates>{l.map((p) => <Mate key={p.id} who={p} say={said(p)} />)}</Mates></Card>) : <Card><Empty icon={UsersRound} title={friends.length ? q ? t('Ninguém com esse nome') : t('Ninguém, por agora') : t('Ainda não tens amigos')} action={!friends.length && <GoButton to="/amigos?ver=sugestoes">{t('Ver sugestões')}</GoButton>} /></Card>}</>
          : tab === 'pedidos' ? <><Card><Pad><Heading>{t('Querem ser teus amigos')}</Heading></Pad>{got.length ? <Cards>{got.map((p) => <PersonCard key={p.id} who={p} {...(p.ask && { say: `“${p.ask}”` })} />)}</Cards> : <Pad><Text>{t('Não tens pedidos por responder.')}</Text></Pad>}</Card>{sent.length > 0 && <Card><Pad><Heading>{t('Pedidos que enviaste')}</Heading></Pad><Cards>{sent.map((p) => <PersonCard key={p.id} who={p} />)}</Cards></Card>}{got.length < 5 && !!ideas?.length && hints}</>
          : tab === 'sugestoes' ? hints
          : tab === 'listas' ? <><Card><Pad><Heading action={<Button small icon={Star} onClick={() => pickPeople({ title: t('Amigos próximos'), yes: t('Guardar'), value: friends.filter((p) => p.close).map((p) => p.id), hint: t('Veem as histórias e publicações que marcares para os próximos. Não são avisados.'), onDone: (ids) => { for (const p of friends) if (p.close !== ids.includes(p.id)) bond.mutate({ who: p.id, kind: 'proximo', on: ids.includes(p.id) }); } })}>{t('Escolher')}</Button>}>{t('Amigos próximos')}</Heading><Text kind="muted">{friends.filter((p) => p.close).map((p) => firstName(p.name)).join(', ') || t('Ninguém, por agora.')}</Text></Pad></Card><Lists /></> : <FriendMap />}
      </Columns>
    </Page>
  );
}
