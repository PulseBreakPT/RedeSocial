import './palco.css';
import './friends.css';
import { INK } from '../features/ink';
import { FaceRail } from '../features/social';
import { Ficha } from '../features/Ficha';
import { Ties } from '../features/Ties';
import * as stylex from '@stylexjs/stylex';
import { ArrowDownWideNarrow, Cake, Coffee, ContactRound, DoorOpen, FileUp, Heart, House, ListPlus, MapPin, Pencil, QrCode, ShieldCheck, Star, Trash2, UserRoundPlus, UsersRound, type LucideIcon } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import type { Person } from '../../core/types';
import { rpc, auth, DEMO, type Out } from '../api/backend';
import { useDo, useGet, useMe } from '../api/queries';
import { openPlan } from '../features/gather';
import { Cards, PersonCard, PersonRow } from '../features/people';
import { paper } from '../features/paper';
import { pickPeople } from '../features/pick';
import { PickBar, Tick } from '../features/PickBar';
import { Mate, Mates } from '../features/Mates';
import { Columns } from '../features/PostList';
import { openShareLink } from '../features/ShareDialog';
import { locale, t } from '../lib/i18n';
import { pick, where } from '../lib/media';
import { absolute, ago, firstName, fold, plural } from '../lib/util';
import { useWide } from '../lib/view';
import { Page, tight } from '../layout/Page';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Empty, GoButton, Heading, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Fim } from '../ui/Fim';
import { useChegam } from '../ui/motion';
import { Chips, Line, Menu, Pad, SearchField, Select, Stack, Text } from '../ui/kit';
import { MapView } from '../ui/Map';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';
import { openQr } from '../features/qr';
import { Reencontro } from '../features/montra/gente';
import '../features/plus.css';

const s = stylex.create({ flat: { borderTopWidth: 0 }, near: { paddingBlock: 4 } });
type Tab = 'todos' | 'pedidos' | 'enviados' | 'sugestoes' | 'listas' | 'mapa';
/** Lê contactos de um ficheiro .vcf ou .csv, sem o enviar: só seguem os emails e números. */
const parse = (raw: string) => [...new Set([...raw.replace(/=\r?\n/g, '').matchAll(/[\w.+-]+@[\w-]+\.[\w.-]+|\+?\d[\d ().-]{7,16}\d/g)].map((m) => m[0].trim()))].slice(0, 1000);
type Picker = { contacts?: { select(p: string[], o: { multiple: boolean }): Promise<{ email?: string[]; tel?: string[] }[]> } };
function Import({ onClose }: { onClose: () => void }) {
  const me = useMe(), [found, setFound] = useState<Person[]>(), [total, setTotal] = useState(0), [busy, setBusy] = useState(false), nav = navigator as Navigator & Picker, url = absolute(`/entrar?convite=${me.handle}`);
  const match = async (list: string[]) => { if (!list.length) return toast(t('Nesse ficheiro não há emails nem números.')); setBusy(true); try { setTotal(list.length); setFound(await auth('matchContacts', { contacts: list })); } catch (e) { toast((e as Error).message); } setBusy(false); };
  return <Dialog title={t('Vê quem já cá está')} onClose={onClose}><Stack gap={12}>
    <Line gap={8} top><ShieldCheck size={22} style={{ flexShrink: 0 }} /><Text kind="muted">{t('Comparamos os contactos uma vez e deitamo-los fora. Ninguém fica a saber, e só aparece quem confirmou esse email ou número.')}</Text></Line>
    <Line gap={8} wrap>{nav.contacts && <Button variant="primary" icon={ContactRound} disabled={busy} onClick={async () => { try { const l = await nav.contacts!.select(['email', 'tel'], { multiple: true }); await match(l.flatMap((x) => [...x.email ?? [], ...x.tel ?? []])); } catch { /* fechou a agenda */ } }}>{t('Escolher da agenda')}</Button>}<Button icon={FileUp} disabled={busy} onClick={async () => { const [f] = await pick('.vcf,.csv,text/vcard,text/csv'); if (f) await match(parse(await f.text())); }}>{t('Abrir ficheiro .vcf ou .csv')}</Button></Line>
    {found && (found.length ? <ul>{found.map((p) => <PersonRow key={p.id} who={p} />)}</ul> : <Text>{t('Dos {n} contactos, ainda não está cá nenhum.', { n: total })}{DEMO && ` ${t('Nesta demonstração só há pessoas fictícias.')}`}</Text>)}
    <Stack gap={8}><Text kind="strong">{t('Chamar para o Lusorae')}</Text><Line gap={8} wrap><Button onClick={() => { onClose(); openShareLink(url, t('Anda ter comigo ao Lusorae')); }}>{t('Enviar convite')}</Button><Button icon={QrCode} onClick={() => openQr(url, t('Convite de {name}', { name: firstName(me.name) }))}>{t('Código QR')}</Button></Line></Stack>
  </Stack></Dialog>;
}
/** Quilómetros em linha reta. */
const distance = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => { const r = Math.PI / 180, h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
export function FriendMap() {
  const me = useMe(), mine = me.place, { data: raw } = useGet('getMap'), { data: near } = useGet('getPeople'), [mapOn,setMapOn]=useState(false), data=raw?.filter(p=>p.at<=Date.now()&&p.at>Date.now()-86400000), navigate = useNavigate(), share = useDo('sharePlace', { also: ['me'], ok: t('Os teus amigos sabem onde estás durante 24 horas.') }), stop = useDo('stopPlace', { also: ['me'], ok: t('Já ninguém te vê no mapa.') }), set = useDo('updateSettings', { also: ['people'] });
  const go = async () => { try { const label = await ask({ title: t('Partilhar onde estou?'), text: t('O Lusorae usa a localização do aparelho para mostrar a zona aproximada aos amigos que escolheste, por 24 horas. Podes sair do mapa antes. O nome é opcional: evita moradas exatas.'), field: { label: t('Nome do sítio'), max: 60 }, yes: t('Partilhar'), no: t('Cancelar') }); if (label !== false) { const p = await where(); share.mutate({ lat:Math.round(p.lat*100)/100,lng:Math.round(p.lng*100)/100,...(label && { label }) }); } } catch (e) { toast((e as Error).message); } };
  if(me.minor)return <Card><Pad><Text>{t('O mapa de amigos está disponível apenas a partir dos 18 anos.')}</Text></Pad></Card>;
  const hidden = me.settings.mapa === 'ninguem';
  // Sem ninguém no mapa, a página diz logo o passo que falta: primeiro quem te vê, depois onde estás.
  if (data && !data.length && !mine) return <Card><Empty icon={MapPin} title={t('Ainda ninguém está no mapa')} action={hidden ? <Line gap={8} wrap><Button variant="primary" disabled={set.isPending} onClick={() => set.mutate({ mapa: 'proximos' })}>{t('Só os próximos')}</Button><Button disabled={set.isPending} onClick={() => set.mutate({ mapa: 'amigos' })}>{t('Todos os amigos')}</Button></Line> : <Line gap={8} wrap><Button variant="primary" icon={MapPin} onClick={() => void go()}>{t('Partilhar onde estou')}</Button><Button onClick={() => set.mutate({ mapa: 'ninguem' })}>{t('Não mostrar a ninguém')}</Button></Line>}>{hidden ? t('Escolhe quem te pode ver. Só apareces depois de partilhares, e o que partilhares apaga-se sozinho ao fim de 24 horas.') : t('Mostramos a zona aproximada, durante 24 horas. Podes sair do mapa quando quiseres.')}</Empty><FaceRail talk title={t('Estão por cá agora')} people={near?.filter((p) => p.friendship === 'amigo' && p.online) ?? []} /></Card>;
  return <Card><Pad><Stack><Line between wrap gap={8}><Select compact label={t('Quem me vê no mapa')} value={me.settings.mapa} onChange={(mapa) => set.mutate({ mapa })} options={[['ninguem', t('Ninguém me vê')], ['proximos', t('Veem-me os próximos')], ['amigos', t('Veem-me os amigos')]]} />{me.place ? <Button variant="danger" onClick={() => stop.mutate()}>{t('Sair do mapa')}</Button> : <Button variant="primary" icon={MapPin} disabled={me.settings.mapa === 'ninguem'} onClick={() => void go()}>{t('Partilhar onde estou')}</Button>}</Line>{mapOn&&!!data?.length?<><Button small onClick={()=>setMapOn(false)}>{t('Fechar mapa externo')}</Button><MapView key={data.map(p=>`${p.person.id}:${p.lat}:${p.lng}`).sort().join('|')} zoom={9} maxZoom={11} spots={data.map(p=>({ id:p.person.id,lat:p.lat,lng:p.lng,label:`${p.person.name}${p.label?`, ${p.label}`:''}, ${ago(p.at)}`,draw:<Avatar who={p.person} size={40}/>,onClick:()=>void navigate(`/perfil/${p.person.handle}`)}))}/></>:!!data?.length&&<Stack gap={8}><Text kind="small">{t('Se abrires o mapa, o OpenStreetMap recebe o teu IP e a zona aproximada consultada. Podes usar a lista sem o abrir.')}</Text><Button small onClick={()=>setMapOn(true)}>{t('Mostrar mapa externo')}</Button></Stack>}{!data?.length && <Text kind="muted">{t('Para já, ninguém diz onde está. O que partilhares apaga-se sozinho ao fim de 24 horas.')}</Text>}</Stack></Pad>{!!data?.length && <ul>{data.filter((p) => p.person.id !== me.id).map((p) => ({ ...p, km: mine && distance(mine, p) })).sort((a, b) => (a.km ?? 0) - (b.km ?? 0)).map((p) => <PersonRow key={p.person.id} who={p.person} why={[p.km !== undefined && (p.km < 1 ? t('A menos de 1 km') : t('A {n} km', { n: Math.round(p.km) })), p.label, ago(p.at)].filter(Boolean).join(', ')}><Button small onClick={() => openPlan({ who: [p.person], ...(p.label && { place: p.label }) })}>{t('Combinar')}</Button><Button small onClick={() => void navigate(`/perfil/${p.person.handle}`)}>{t('Ver perfil')}</Button></PersonRow>)}</ul>}</Card>;
}
const LISTS: [string, LucideIcon][] = [['Família', House], ['Vizinhos', DoorOpen], ['Os do café', Coffee], ['De longa data', Heart]];
function Lists() {
  const { data } = useGet('getLists'), save = useDo('saveList', { ok: t('A lista já está guardada.') }), del = useDo('deleteList'), create = async (idea?: string) => { const name = idea ?? await ask({ title: t('Nova lista'), field: { label: t('Nome'), max: 40, min: 1 }, yes: t('Continuar') }); if (name) pickPeople({ title: name, yes: t('Criar lista'), min: 1, onDone: (people) => save.mutate({ name, people }) }); };
  return <Card data-peca="listas"><Pad><Heading action={<Button small icon={ListPlus} onClick={() => void create()}>{t('Nova lista')}</Button>}>{t('Listas')}</Heading><Text kind="muted">{t('Cada lista mostra só o que essas pessoas publicam. Ninguém sabe em que listas está.')}</Text></Pad><ul className="x-listas" style={INK}>{data?.map((l) => <li key={l.id}><span className="x-monte" aria-hidden>{l.people.slice(0, 5).map((p) => <Avatar key={p.id} who={p} size={40} />)}</span><span><b>{l.name}</b><small>{l.people.length ? l.people.map((p) => firstName(p.name)).join(', ') : t('Vazia')}</small></span><Menu label={t('Opções da lista')} items={[{ label: t('Escolher pessoas'), icon: UsersRound, run: () => pickPeople({ title: l.name, yes: t('Guardar'), value: l.people.map((p) => p.id), onDone: (people) => save.mutate({ id: l.id, name: l.name, people }) }) }, { label: t('Mudar o nome'), icon: Pencil, run: async () => { const name = await ask({ title: t('Mudar o nome'), field: { label: t('Nome'), value: l.name, max: 40, min: 1 } }); if (name) save.mutate({ id: l.id, name, people: l.people.map((p) => p.id) }); } }, { label: t('Apagar lista'), icon: Trash2, danger: true, run: () => void ask({ title: t('Apagar a lista {name}?', { name: l.name }), text: t('As pessoas continuam tuas amigas.'), yes: t('Apagar'), danger: true }).then((ok) => { if (ok) del.mutate({ id: l.id }); }) }]} /></li>)}</ul>{data && !data.length && <><Pad><Text>{t('Ainda não tens listas. Começa por uma destas.')}</Text></Pad><ul className="x-temas x-alta" style={INK}>{LISTS.map(([name, icon], i) => { const sea = paper(i); return <li key={name}><button type="button" onClick={() => void create(t(name))}><i className={sea.paper}><Icon as={icon} size={16} /></i><b>{t(name)}</b></button></li>; })}</ul></>}</Card>;
}
type Mate = Out<'getPeople'>[number]; type Sort = 'proximos' | 'nome' | 'recentes' | 'calados'; type Only = 'todos' | 'online' | 'proximos' | 'terra';
function Viewed({id,children}:{id:string;children:React.ReactNode}) {
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!ref.current || !window.IntersectionObserver) return;
    const io=new IntersectionObserver(([e])=>{if(e.isIntersecting){io.disconnect();void rpc('seenSuggestion',{who:id}).catch(()=>{});}},{threshold:0.6});
    io.observe(ref.current);return ()=>io.disconnect();
  },[id]);
  return <div ref={ref}>{children}</div>;
}
const WHY = [['encontro','Encontros'], ['amigos', 'Amigos em comum'], ['grupos', 'Comunidades'], ['cidade', 'Da tua terra'], ['interesses', 'Interesses em comum'], ['trabalho', 'O mesmo trabalho']] as const;
const ORDER: [Sort, string][] = [['proximos', 'Próximos primeiro'], ['nome', 'Por nome'], ['recentes', 'Mais recentes'], ['calados', 'Há mais tempo sem falar']];
const SORTS: Record<Sort, (a: Mate, b: Mate) => number> = { proximos: (a, b) => Number(b.close) - Number(a.close), nome: () => 0, recentes: (a, b) => (b.since ?? 0) - (a.since ?? 0), calados: (a, b) => (a.talked ?? 0) - (b.talked ?? 0) };
export default function Friends() {
  const me = useMe(), [before, setBefore] = useState(0), [sort, setSort] = useState<Sort>('proximos'), [only, setOnly] = useState<Only>('todos'), [why, setWhy] = useState('');
  const { data } = useGet('getPeople'), { data: ideas } = useGet('suggestPeople'), { data: tops } = useGet('getBlocked', { kind: 'favorito' }), { data: kept } = useGet('getKeptPeople'), [out, setOut] = useState<string[]>([]), cancel = useDo('setFriend', { also: ['posts', 'me'] }), up = (p: Person) => !!tops?.some((k) => k.id === p.id), [params, setParams] = useSearchParams(), [q, setQ] = useState(''), got = data?.filter((p) => p.friendship === 'recebido') ?? [], sent = data?.filter((p) => p.friendship === 'enviado') ?? [], friends = data?.filter((p) => p.friendship === 'amigo') ?? [], tab = (['todos', 'pedidos', 'enviados', 'sugestoes', 'listas', 'mapa'] as const).find((k) => k === params.get('ver')) ?? (got.length ? 'pedidos' : 'todos'), bond = useDo('setLink'), f = fold(q), list = friends.filter((p) => fold(`${p.name} ${p.handle}`).includes(f) && (only === 'todos' || (only === 'online' ? p.online : only === 'proximos' ? p.close : !!me.city && fold(p.city ?? '') === fold(me.city)))).sort(SORTS[sort]), said = (p: Mate) => (sort === 'recentes' && p.since ? t('Amigos desde {when}', { when: new Date(p.since).toLocaleDateString(locale, { month: 'long', year: 'numeric' }) }) : sort === 'calados' ? p.talked ? t('Falaram {when}', { when: ago(p.talked) }) : t('Ainda não conversaram') : undefined);
  // Quem acabou de responder a todos tem direito a um fim; a quem não tinha pedidos diz-se só isso.
  useEffect(() => { if (got.length) setBefore(got.length); }, [got.length]);
  const asksIn = useChegam('pedidos', !!data), ideasIn = useChegam('sugestoes', !!ideas && (tab === 'sugestoes' || tab === 'pedidos'));
  // Em ecrã largo, tocar num amigo abre a ficha dele ao lado, em vez de mudar de página.
  const wide = useWide(1081), [picked, setPicked] = useState(''), file = wide && tab === 'todos' ? list.find((p) => p.id === picked) ?? list.find((p) => p.online) ?? list[0] : undefined;
  const reasons = WHY.filter(([k]) => ideas?.some((p) => p.all.includes(k))), shown = ideas?.filter((p) => !why || p.all.includes(why)), about = (p: Out<'suggestPeople'>[number]) => (p.all.includes('encontro') ? 'Estiveram no mesmo encontro' : p.mutual ? undefined : p.club ? t('Também está em {name}', { name: p.club }) : p.all.includes('cidade') ? t('Da tua terra') : p.all.includes('interesses') ? t('Interesses em comum') : p.all.includes('trabalho') ? t('O mesmo trabalho') : undefined);
  // Com a ordem de sempre, quem está cá agora vem à frente e à parte.
  const parts = sort === 'proximos' && !q && only !== 'online' ? [[t('No topo'), list.filter(up)] as const, [t('Os teus amigos'), list.filter((p) => !up(p))] as const].filter(([, l]) => l.length) : [['', list] as const];
  const near = <Button small icon={Star} onClick={() => pickPeople({ title: t('Amigos próximos'), yes: t('Guardar'), value: friends.filter((p) => p.close).map((p) => p.id), hint: t('Veem as histórias e publicações que marcares para os próximos, e não ficam a saber que estão nesta lista.'), onDone: (ids) => { for (const p of friends) if (p.close !== ids.includes(p.id)) bond.mutate({ who: p.id, kind: 'proximo', on: ids.includes(p.id) }); } })}>{t('Escolher')}</Button>;
  const hints = <><Card>{!!ideas?.length && <Pad><Heading>{t('Pessoas que se calhar conheces')}</Heading><Text kind="muted">{t('Têm amigos, comunidades ou a terra em comum contigo.')}</Text>{reasons.length > 1 && <div style={{ paddingTop: 12 }}><Chips row label={t('Porque é que se haviam de conhecer')} value={why} onChange={setWhy} options={[['', t('Todas')], ...reasons.map(([k, n]) => [k, t(n)] as [string, string])]} /></div>}</Pad>}{shown?.length ? <Cards {...ideasIn}>{shown.map((p) => { const say = about(p); return <Viewed key={p.id} id={p.id}><PersonCard who={p} drop by={p.by} {...(say && { say })} /></Viewed>; })}</Cards> : <Empty icon={UsersRound} title={t('Já conheces toda a gente')}>{t('Assim que chegar alguém novo, apresentamos-vos aqui.')}</Empty>}</Card><Ties friends={friends} /></>;
  return (
    <Page title={t('Amigos')} sub={data && plural(friends.length, 'amigo', 'amigos')} actions={<><GoButton to="/aniversarios" icon={Cake} style={tight}>{t('Aniversários')}</GoButton><Button variant="primary" icon={UserRoundPlus} style={tight} onClick={() => show((close) => <Import onClose={close} />)}>{t('Procurar gente')}</Button></>} tabs={[{ id: 'todos', label: t('Todos') }, { id: 'pedidos', label: t('Pedidos'), count: got.length }, ...(sent.length || tab === 'enviados' ? [{ id: 'enviados' as const, label: t('Enviados') }] : []), { id: 'sugestoes', label: t('Sugestões') }, { id: 'listas', label: t('Listas') }, ...(!me.minor||tab==='mapa'?[{ id: 'mapa' as const, label: t('Mapa') }]:[])] satisfies { id: Tab; label: string; count?: number }[]} tab={tab} onTab={(v) => setParams({ ver: v }, { replace: true })} above={tab === 'todos' && friends.some((p) => p.online) && <div className="q-fila q-gente"><FaceRail bare talk people={friends.filter((p) => p.online)} /></div>}>
      <Columns wide={!file} side={file && <Ficha key={file.id} who={file} since={file.since} />}>
        {!data ? <Card><RowsSkeleton /></Card> : tab === 'todos' ? <><Card><Pad><Line gap={8}><SearchField label={t('Procurar nos amigos')} value={q} onChange={setQ} />{friends.length > 4 && <Menu label={t('Ordenar')} icon={ArrowDownWideNarrow} items={ORDER.map(([id, label]) => ({ label: t(label), on: sort === id, run: () => setSort(id) }))} />}</Line>{friends.length > 4 && <div style={{ paddingTop: 12 }}><Chips row label={t('Mostrar')} value={only} onChange={setOnly} options={[['todos', t('Todos')], ['online', t('No Lusorae agora')], ['proximos', t('Próximos')], ...(me.city ? [['terra', t('Da minha terra')] as [Only, string]] : [])]} /></div>}</Pad></Card>
          {list.length ? parts.map(([name, l]) => <Card key={name} label={name || undefined} style={s.flat}>{name && <Pad style={s.near}><Heading>{name}</Heading></Pad>}<Mates>{l.map((p) => <Mate key={p.id} who={p} say={said(p)} top={up(p)} {...(file && { on: p.id === file.id, onPick: () => setPicked(p.id) })} />)}</Mates></Card>) : <Card><Empty icon={UsersRound} title={friends.length ? q ? t('Não encontrámos ninguém com esse nome') : t('Para já, ninguém') : t('A tua gente ainda não chegou')} action={!friends.length ? <GoButton to="/amigos?ver=sugestoes">{t('Ver sugestões')}</GoButton> : q ? <GoButton to={`/pesquisa?q=${encodeURIComponent(q.trim())}&ver=pessoas`}>{t('Procurar em todo o Lusorae')}</GoButton> : <Button onClick={() => setOnly('todos')}>{t('Ver todos')}</Button>} /></Card>}{sort === 'proximos' && !q && only === 'todos' && <Reencontro people={friends} />}</>
          : tab === 'pedidos' ? <><Card data-peca="preto"><Pad><Heading>{t('Pedidos de amizade')}</Heading></Pad>{got.length ? <div className="x-pedidos"><Cards {...asksIn}>{got.map((p) => <PersonCard key={p.id} who={p} {...((p.ask || p.fresh) && { say: [p.fresh && t('Conta nova, sem ninguém em comum.'), p.ask && `“${p.ask}”`].filter(Boolean).join(' ') })} />)}</Cards></div> : before ? <Fim title={t('Está tudo respondido')} /> : <Pad><Text>{t('Está tudo respondido.')}</Text></Pad>}</Card>{got.length < 5 && !!ideas?.length && hints}</>
          : tab === 'enviados' ? <><Card><Pad><Heading action={sent.length > 1 && <Button small onClick={() => setOut(out.length === sent.length ? [] : sent.map((p) => p.id))}>{out.length === sent.length ? t('Nenhum') : t('Escolher todos')}</Button>}>{t('Pedidos que enviaste')}</Heading><Text kind="muted">{sent.length ? t('Se cancelares, ninguém fica a saber.') : t('Não tens pedidos à espera de resposta.')}</Text></Pad><ul>{sent.map((p) => <PersonRow key={p.id} who={p}><Tick name={p.name} on={out.includes(p.id)} flip={() => setOut(out.includes(p.id) ? out.filter((k) => k !== p.id) : [...out, p.id])} /></PersonRow>)}</ul></Card>{out.length > 0 && <PickBar n={out.length}><Button small variant="danger" disabled={cancel.isPending} onClick={async () => { for (const who of out) await cancel.mutateAsync({ who, on: false }).catch(() => {}); setOut([]); toast(t('Já cancelámos os pedidos.')); }}>{t('Cancelar pedidos')}</Button></PickBar>}</>
          : tab === 'sugestoes' ? hints
          : tab === 'listas' ? <>{friends.some((p) => p.close) ? <FaceRail gold title={t('Amigos próximos')} people={friends.filter((p) => p.close)} action={near} /> : <Card><Pad><Heading action={near}>{t('Amigos próximos')}</Heading><Text kind="muted">{t('Escolhe quem vê o que é só para os mais chegados.')}</Text></Pad></Card>}<Lists />{!!kept?.length && <Card><Pad><Heading>{t('Perfis que guardaste')}</Heading><Text kind="muted">{t('Só tu sabes quem está aqui.')}</Text></Pad><ul>{kept.map((p) => <PersonRow key={p.id} who={p} />)}</ul></Card>}</> : <FriendMap />}
      </Columns>
    </Page>
  );
}
