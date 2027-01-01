import './palco.css';
import './groups.css';
import { FaceRail } from '../features/social';
import { useHabit, useView } from '../lib/view';
import { useMarks } from '../features/marks';
import { Bookmark, CircleDashed, Compass, EyeOff, Megaphone, MessagesSquare, Plus, UsersRound, CalendarDays } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { pageOf } from '../../core/paginas';
import type { Group } from '../../core/types';
import { useDo, useGet } from '../api/queries';
import { Running } from '../features/Challenges';
import { ComposerInvite } from '../features/ComposerInvite';
import { ClubCard, PRIVACY, Rail } from '../features/people';
import { pickPeople } from '../features/pick';
import { Columns, Failed, Feed, Slot } from '../features/PostList';
import { INK } from '../features/ink';
import { Club, Clubs } from '../features/rows';
import { openComposer, type ComposerStart } from '../layout/composer-state';
import { Page } from '../layout/Page';
import { t } from '../lib/i18n';
import { fold, plural } from '../lib/util';
import { Avatar, Button, Card, Empty, Field, Go, GoButton, Heading, Icon } from '../ui/controls';
import { openGroupForm } from '../features/forms';
import { Dialog } from '../ui/Dialog';
import { useChegam } from '../ui/motion';
import { Filtrar } from '../ui/Filtrar';
import { Line, Pad, Row, SearchField, Select, Sr, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import '../ui/canto.css';

/** Espaços só de alguns amigos. Ninguém de fora sabe que existem. */
function Circles({ list, make }: { list: Group[] | undefined; make: () => void }) {
  return <Card><Pad><Heading action={!!list?.length && <Button small icon={Plus} onClick={make}>{t('Novo círculo')}</Button>}>{t('Círculos')}</Heading><Text kind="muted">{t('Só para a tua gente mais chegada. Ninguém de fora os vê, e só convida quem os cria.')}</Text></Pad>{!list ? <RowsSkeleton /> : list.length ? <Clubs>{list.map((g) => <Club key={g.id} group={g} />)}</Clubs> : <Empty icon={CircleDashed} title={t('Ainda não tens círculos')} action={<Button variant="primary" icon={Plus} onClick={make}>{t('Novo círculo')}</Button>}>{t('A família, os do café, a turma de sempre: um sítio só vosso para falar e guardar fotografias.')}</Empty>}</Card>;
}
function CircleForm({ onClose, save }: { onClose: () => void; save: (name: string, people: string[]) => void }) {
  const [name, setName] = useState('');
  return <Dialog title={t('Novo círculo')} onClose={onClose} foot={<Button type="submit" form="circulo" variant="primary" disabled={name.trim().length < 3}>{t('Escolher amigos')}</Button>}><form id="circulo" onSubmit={(e) => { e.preventDefault(); onClose(); pickPeople({ title: name.trim(), yes: t('Criar círculo'), max: 40, hint: t('Cada um recebe um convite e entra se quiser.'), onDone: (ids) => save(name.trim(), ids) }); }}><Field label={t('Nome do círculo')} required minLength={3} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></form></Dialog>;
}
/** Publicar a partir das novidades: com uma comunidade só, abre logo a caixa; com várias, pergunta em qual. */
function Write({ list }: { list: Group[] }) {
  if (!list.length) return null;
  const into = (start: ComposerStart, g: Group) => openComposer(start, { group: { id: g.id, name: g.name } });
  return <ComposerInvite prompt={t('Conta a uma comunidade')} onStart={(start) => list.length === 1 ? into(start, list[0]!) : show((close) => <Dialog title={t('Publicar em que comunidade?')} onClose={close}><ul>{list.map((g) => <Row key={g.id} flat lead={<Avatar who={g} size={48} square />} title={g.name} sub={`${t(PRIVACY[g.privacy])}, ${plural(g.members, 'membro', 'membros')}`} onClick={() => { close(); into(start, g); }} />)}</ul></Dialog>)} />;
}
/** Outras comunidades, a meio das novidades. Não mudam enquanto se olha para elas: quem entra numa vê que entrou. */
function Ideas({ list }: { list: Group[] }) {
  const off = useMarks('semGrupo'), [ids] = useState(() => list.filter((g) => g.state === 'fora' && !g.circle && !pageOf(g) && !off.has(g.id)).slice(0, 8).map((g) => g.id)), shown = ids.flatMap((id) => (off.has(id) ? [] : list.find((g) => g.id === id) ?? []));
  return shown.length > 0 && <Card label={t('Comunidades para ti')}><Pad><Heading action={<GoButton small variant="text" to="/grupos?ver=descobrir">{t('Ver todas')}</GoButton>}>{t('Comunidades para ti')}</Heading></Pad><div style={{ paddingBottom: 16 }}><Rail>{shown.map((g) => <ClubCard key={g.id} group={g} onDrop={() => off.set(g.id, true, t('Já não a sugerimos. Se a procurares, continua lá.'))} />)}</Rail></div></Card>;
}
/** As que pus à frente, depois as que têm novidades. */
const useMine = (list: Group[]) => { const fav = useMarks('grupo'); return list.filter((g) => g.joined).sort((a, b) => Number(fav.has(b.id)) - Number(fav.has(a.id)) || (b.fresh ?? 0) - (a.fresh ?? 0) || (b.latest?.at ?? 0) - (a.latest?.at ?? 0)); };
/** As tuas comunidades em fila no palco, com o que há de novo em cada uma. */
function Casas({ list, make }: { list: Group[]; make: () => void }) {
  const mine = useMine(list); return <ul className="x-fila x-casas" style={INK} aria-label={t('As tuas comunidades')}>{mine.map((g) => <li key={g.id}><Go to={`/grupos/${g.id}`} aria-label={g.fresh ? `${g.name}, ${plural(g.fresh, 'nova', 'novas')}` : g.name}><Avatar who={g} size={96} square up px={24} seal={!!g.fresh && <em>{g.fresh > 9 ? '9+' : g.fresh}</em>} /><b>{g.name}</b></Go></li>)}<li><button type="button" onClick={make}><i><Icon as={Plus} size={24} /></i><b>{t('Criar')}</b></button></li></ul>;
}
/** Convites, caixa de publicar e o que se anda a dizer nas comunidades. */
function News({ list, all }: { list: Group[]; /** Todas, para propor as que ainda não são minhas. */ all: Group[] }) {
  const asks = list.filter((g) => g.state === 'convidado'), mine = useMine(list);
  return <>{asks.length > 0 && <Card><Pad><Heading>{t('Convites à tua espera')}</Heading></Pad><Clubs>{asks.map((g) => <Club key={g.id} group={g} />)}</Clubs></Card>}
    <Write list={mine.filter((g) => !g.frozen || (g.pause && g.role !== 'membro'))} />
    <Feed scope="grupos" between={{ 3: <Slot><Ideas list={all} /></Slot> }} /></>;
}
/** Artistas, clubes e projetos: segue-se, e quem publica é a equipa de cada um. */
function Pages({ list, make }: { list: Group[] | undefined; make: () => void }) {
  if (!list) return <Card><RowsSkeleton /></Card>; const mine = list.filter((g) => g.joined), rest = list.filter((g) => !g.joined && g.state !== 'banido');
  return !list.length ? <Card><Empty icon={Megaphone} title={t('Ainda não há páginas')} action={<Button variant="primary" icon={Plus} onClick={make}>{t('Criar página')}</Button>}>{t('Tens uma banda, uma equipa ou um projeto? Aqui publica a equipa e segue quem quiser.')}</Empty></Card>
    : <>{mine.length > 0 && <Card><Pad><Heading>{t('As que segues')}</Heading></Pad><Clubs>{mine.map((g) => <Club key={g.id} group={g} />)}</Clubs></Card>}{rest.length > 0 && <Card><Pad><Heading>{t('Para seguir')}</Heading></Pad><Clubs>{rest.map((g) => <Club key={g.id} group={g} />)}</Clubs></Card>}</>;
}
/** Os assuntos em peças: um toque mostra só as comunidades desse assunto, outro volta a mostrar todas. */
function Topics({ list, topics, value, onChange }: { list: Group[]; topics: string[]; value: string; onChange: (v: string) => void }) {
  const of = (k: string) => list.filter((g) => g.topic.trim() === k), all = topics.map((k) => [k, of(k)] as const).filter(([k, l]) => l.length || k === value).sort((a, b) => b[1].length - a[1].length);
  return all.length > 0 && <div className="q-assuntos" role="group" aria-label={t('Assunto')}>{all.map(([k, l]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(value === k ? '' : k)}><b>{k[0]!.toUpperCase() + k.slice(1)}</b><small aria-label={plural(l.length, 'comunidade', 'comunidades')}>{l.length}</small></button>)}</div>;
}
const WHY = [['amigos', 'Onde tens amigos'], ['interesses', 'A teu gosto'], ['cidade', 'Perto de ti'], ['', 'Para descobrires']] as const;
export default function Groups() {
  const { data, error } = useGet('getGroups'), [asked, setTab] = useView<'' | 'novidades' | 'minhas' | 'circulos' | 'descobrir' | 'paginas'>('ver', '', ['novidades', 'minhas', 'circulos', 'descobrir', 'paginas']), tab = asked || undefined, [q, setQ] = useState(''), navigate = useNavigate(), all = data?.filter((g) => g.joined || g.state === 'convidado') ?? [], mine = all.filter((g) => !g.circle), circles = all.filter((g) => g.circle), circle = useDo('createCircle', { done: (r) => void navigate(`/grupos/${r.id}`) }), newCircle = () => show((close) => <CircleForm onClose={close} save={(name, people) => circle.mutate({ name, people })} />), at = tab ?? (data && !mine.length ? (circles.length ? 'circulos' : 'descobrir') : data ? 'novidades' : 'minhas'), [sort, setSort] = useHabit<'atividade' | 'nome' | 'membros'>('comunidades-ordem', 'atividade', ['atividade', 'nome', 'membros']), [topic, setTopic] = useState(''), [priv, setPriv] = useState<'' | 'publico' | 'privado'>(''), fav = useMarks('grupo'), later = useMarks('verGrupo'), off = useMarks('semGrupo'), filtered = !!(topic || priv), topics = [...new Set([...(data ?? []).filter((g) => !g.circle).map((g) => g.topic.trim()).filter(Boolean), ...(topic ? [topic] : [])])].sort((a, b) => a.localeCompare(b, 'pt')), fits = (g: Group) => fold(`${g.name} ${g.about} ${g.topic}`).includes(fold(q)) && (!topic || g.topic.trim() === topic) && (!priv || g.privacy === priv), rest = data?.filter((g) => !g.joined && !g.circle && !pageOf(g) && (!!q || !off.has(g.id))) ?? [], other = q ? (at === 'minhas' ? rest.filter((g) => g.state !== 'convidado') : mine).filter(fits).length : 0, make = (name?: string, page?: boolean) => openGroupForm(undefined, (id) => void navigate(`/grupos/${id}`), name, page), list = (at === 'minhas' ? mine : rest).filter(fits).sort((a, b) => (at === 'minhas' ? Number(b.state === 'convidado') - Number(a.state === 'convidado') || Number(fav.has(b.id)) - Number(fav.has(a.id)) : Number(later.has(b.id)) - Number(later.has(a.id))) || (sort === 'nome' ? a.name.localeCompare(b.name, 'pt') : sort === 'membros' ? b.members - a.members : at === 'minhas' ? Number(!!b.fresh) - Number(!!a.fresh) || (b.latest?.at ?? 0) - (a.latest?.at ?? 0) : b.friends.length - a.friends.length)), more = rest.filter((g) => g.state !== 'convidado' && g.state !== 'banido').sort((a, b) => b.friends.length - a.friends.length || b.members - a.members).slice(0, 4), asked2 = at === 'minhas' ? list.filter((g) => g.state === 'convidado') : [], saved = at === 'descobrir' ? list.filter((g) => later.has(g.id)) : [], others = list.filter((g) => !asked2.includes(g) && !saved.includes(g)),
    // Sem procura nem filtros, a razão de cada sugestão é o título da sua parte.
    parts = at === 'descobrir' && !q && !filtered && sort === 'atividade' ? WHY.map(([why, name]) => [t(name), others.filter((g) => (WHY.some(([k]) => k === g.why) ? g.why : '') === why)] as [string, Group[]]).filter(([, some]) => some.length > 0) : [], groups: [string, Group[]][] = parts.length > 1 ? parts : [[asked2.length > 0 || saved.length > 0 ? at === 'minhas' ? t('As minhas') : t('Outras comunidades') : '', others]], tools = (g: Group) => (g.joined ? undefined : [{ label: later.has(g.id) ? t('Tirar das guardadas') : t('Guardar para depois'), icon: Bookmark, on: later.has(g.id), run: () => later.set(g.id, !later.has(g.id)) }, { label: t('Não sugerir esta comunidade'), icon: EyeOff, run: () => off.set(g.id, true, t('Já não a sugerimos. Se a procurares, continua lá.')) }]);
  const chegam = useChegam('comunidades', !!data && at === 'descobrir');
  return <Page title={t('Comunidades')} sub={t('Gente à volta do mesmo assunto')} actions={<Button variant="primary" icon={Plus} onClick={() => make('', at === 'paginas')}>{at === 'paginas' ? t('Criar página') : t('Criar')}</Button>} tabs={[{ id: 'novidades', label: t('Novidades'), icon: MessagesSquare }, { id: 'minhas', label: t('As minhas'), icon: UsersRound }, { id: 'eventos', label: t('Eventos'), icon: CalendarDays }, { id: 'circulos', label: t('Círculos'), icon: CircleDashed, count: circles.filter((g) => g.state === 'convidado').length }, { id: 'descobrir', label: t('Descobrir'), icon: Compass }, { id: 'paginas', label: t('Páginas'), icon: Megaphone }]} tab={at as typeof at | 'eventos'} onTab={(v) => (v === 'eventos' ? void navigate('/eventos') : setTab(v))} above={at === 'novidades' && mine.length > 0 && <div className="q-fila q-casas"><Casas list={mine} make={() => make()} /></div>}><Columns wide>{error ? <Failed error={error} /> : at === 'paginas' ? <Pages list={data?.filter((g) => !!pageOf(g))} make={() => make('', true)} /> : at === 'circulos' ? <Circles list={data && circles} make={newCircle} /> : at === 'novidades' ? <News list={mine} all={data ?? []} /> : <>{at === 'descobrir' && !q && (topics.length > 1 || !!topic) && <Topics list={rest} topics={topics} value={topic} onChange={setTopic} />}<Card><Pad>{(data?.length ?? 0) > 3 || filtered ? <Filtrar n={Number(sort !== 'atividade') + Number(!!priv)} clear={() => { setSort('atividade'); setPriv(''); }} search={<SearchField label={t('Procurar comunidades')} value={q} onChange={setQ} />}><Line gap={8} wrap><Select compact label={t('Ordenar')} value={sort} onChange={setSort} options={[['atividade', at === 'minhas' ? t('Com novidades primeiro') : t('Onde tens amigos')], ['membros', t('Com mais gente')], ['nome', t('Por nome')]]} /><Select compact label={t('Privacidade')} value={priv} onChange={setPriv} options={[['', t('Públicas e privadas')], ['publico', t('Públicas')], ['privado', t('Privadas')]]} /></Line></Filtrar> : <SearchField label={t('Procurar comunidades')} value={q} onChange={setQ} />}<Sr><span role="status">{data && filtered && !list.length ? t('Não há comunidades com estes filtros') : ''}</span></Sr></Pad>{asked2.length > 0 && <><Pad><Heading>{t('Convites à tua espera')}</Heading></Pad><Clubs>{asked2.map((g) => <Club key={g.id} group={g} />)}</Clubs></>}{saved.length > 0 && <><Pad><Heading>{t('Guardadas para depois')}</Heading></Pad><Clubs>{saved.map((g) => <Club key={g.id} group={g} tools={tools(g)} />)}</Clubs></>}{!data ? <RowsSkeleton /> : list.length ? others.length > 0 && <>{groups.map(([name, some], k) => some.length > 0 && <section key={name || 'todas'}>{name && <Pad><Heading>{name}</Heading></Pad>}<Clubs {...(k === 0 && at === 'descobrir' && chegam)} big={at === 'descobrir' && !q && (name ? some.length % 2 === 1 : some.length > 2)}>{some.map((g) => <Club key={g.id} group={g} tools={tools(g)} />)}{at === 'minhas' && !q && others.length % 2 === 1 && <li className="r-nova"><button type="button" onClick={() => make()}><Icon as={Plus} size={24} /><b>{t('Começar uma comunidade')}</b><span>{t('Um canto para a tua rua, a tua equipa ou o vosso passatempo.')}</span></button></li>}</Clubs></section>)}</> : <Empty icon={UsersRound} title={filtered ? t('Não há comunidades com estes filtros') : q ? t('Não encontrámos nenhuma com esse nome') : at === 'minhas' ? t('Ainda não tens o teu canto') : t('Já conheces todas')} action={filtered ? <Button onClick={() => { setTopic(''); setPriv(''); }}>{t('Limpar filtros')}</Button> : other ? <Button onClick={() => setTab(at === 'minhas' ? 'descobrir' : 'minhas')}>{at === 'minhas' ? t('Ver {n} em Descobrir', { n: other }) : t('Ver {n} nas tuas', { n: other })}</Button> : q ? <Button icon={Plus} onClick={() => make(q.trim())}>{t('Criar “{name}”', { name: q.trim() })}</Button> : at === 'minhas' ? <Button onClick={() => setTab('descobrir')}>{t('Descobrir')}</Button> : <Button icon={Plus} onClick={() => make()}>{t('Criar')}</Button>} />}</Card>{at === 'minhas' && !q && !topic && !priv && more.length > 0 && <Card><Pad><Heading action={<Button small variant="text" onClick={() => { setTab('descobrir'); scrollTo({ top: 0 }); }}>{t('Ver todas')}</Button>}>{t('Podes gostar destas')}</Heading></Pad><Clubs>{more.map((g) => <Club key={g.id} group={g} tools={tools(g)} />)}</Clubs></Card>}{at === 'minhas' && !q && <FaceRail talk title={t('Amigos nas tuas comunidades')} people={[...new Map(mine.filter((g) => g.joined).flatMap((g) => g.friends).map((p) => [p.id, p])).values()]} />}{at === 'descobrir' && !q && <Running />}</>}</Columns></Page>;
}
