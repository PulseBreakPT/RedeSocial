import { scene } from '../features/coverArt';
// Nós os dois: a história de uma amizade, feita do que cada um deixou ao outro.
import { DeadEnd, MoreOf } from '../features/society';
import { howLong } from '../features/social';
import { paper } from '../features/paper';
import { floorOf } from '../ui/floor';
import * as stylex from '@stylexjs/stylex';
import { AtSign, Cake, CalendarDays, Clapperboard, Coffee, CornerDownRight, Download, HeartHandshake, Hourglass, Images, MessageCircle, type LucideIcon, DoorClosed } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useGet, useMe } from '../api/queries';
import { rpc } from '../api/backend';
import { openAlbum } from '../features/Albums';
import { openPlan } from '../features/gather';
import { SideCard, useOpenChat } from '../features/people';
import { Columns } from '../features/PostList';
import { Page, Cover } from '../layout/Page';
import { locale, t } from '../lib/i18n';
import { REACTION } from '../lib/reactions';
import { ago, count, download, firstName, fullDate, plural } from '../lib/util';
import { bp, c, font } from '../theme/tokens.stylex';
import { Avatar, Button, Card, Empty, Go, GoButton, Heading, Icon } from '../ui/controls';
import { Chips, Menu, Pad, Row } from '../ui/kit';
import { openPhotos } from '../ui/media';
import { toast } from '../ui/toast';
import { RowsSkeleton } from '../ui/Skeleton';
import '../features/plus.css';

const s = stylex.create({
  
  // Os números de cada um lado a lado, com uma barra que mostra para onde pende.
  tally: { display: 'grid', gap: 24 }, pair: { display: 'grid', gridTemplateColumns: 'minmax(56px, auto) minmax(0, 1fr) minmax(56px, auto)', alignItems: 'center', gap: '8px 12px' }, n: { fontFamily: font.big, fontSize: { default: 31, [bp.phone]: 31 }, fontWeight: 700, letterSpacing: '-.045em', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }, right: { textAlign: 'right' }, name: { textAlign: 'center', fontWeight: 600 },
  rail: { gridColumn: '1 / -1', display: 'flex', gap: 4, height: 8 }, part: (w: number) => ({ flexGrow: w, flexBasis: 0, borderRadius: 99, backgroundColor: c.edge }), me: { backgroundColor: c.solid }, heads: { display: 'flex', justifyContent: 'space-between', color: c.muted, fontSize: 14, fontWeight: 600 },
  line: { display: 'flex', gap: 12, paddingInline: { default: 24, [bp.phone]: 16 }, paddingBlock: 8 }, mine: { flexDirection: 'row-reverse' }, say: { display: 'block', maxWidth: 'min(480px, 82%)', paddingBlock: 10, paddingInline: 14, borderRadius: 16, borderBottomLeftRadius: 6, backgroundColor: { default: c.hover, ':hover': c.edge }, fontSize: 16, lineHeight: 1.45, overflowWrap: 'anywhere', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link }, sayMine: { borderBottomLeftRadius: 18, borderBottomRightRadius: 6, backgroundColor: { default: c.soft, ':hover': c.soft } },
  kind: { display: 'flex', alignItems: 'center', gap: 8, color: c.muted, fontSize: 13, fontWeight: 600 }, love: { color: c.like }, list: { paddingBottom: 18 }, faces: { display: 'flex', flexWrap: 'wrap', gap: 8 },
});
const KIND: Record<string, [string, LucideIcon]> = { comentario: ['Comentou', MessageCircle], resposta: ['Respondeu', CornerDownRight], marcacao: ['Marcou', AtSign], mural: ['Nos anos', Cake] };

export default function Us() {
  const id = useParams().id!, me = useMe(), chat = useOpenChat(), { data, error } = useGet('getUs', { who: id }), [year, setYear] = useState(''), navigate = useNavigate();
  if (error) return <DeadEnd page={t('Nós os dois')} icon={DoorClosed} title={t('Não dá para abrir')}>{error.message}</DeadEnd>;
  if (!data) return <Page title={t('Nós os dois')}><Card><RowsSkeleton /></Card></Page>;
  const p = data.person, long = howLong(data.since), sea = paper(p.tone, floorOf(p), 1.9), name = firstName(p.name), rows: [string, number, number][] = [[t('Reações'), data.mine.reactions, data.theirs.reactions], [t('Comentários'), data.mine.comments, data.theirs.comments], [t('Marcações'), data.mine.tags, data.theirs.tags]], given = rows.filter(([, a, b]) => a + b > 0), yearOf = (at: number) => String(new Date(at).getFullYear()), years = [...new Set(data.moments.map((m) => yearOf(m.at)))].sort().reverse(), moments = data.moments.filter((m) => !year || yearOf(m.at) === year);
  const photos = async () => { try { const l = await rpc('getTimeline', { who: p.id }), looks = l.items.flatMap((k) => (k.photo ? [{ id: k.photo, kind: 'foto' as const, alt: k.text }] : [])); if (looks.length) openPhotos(looks); else toast(t('Ainda não há fotografias dos dois. Falta marcarem um café.')); } catch (e) { toast((e as Error).message); } };
  // Só leva o que é de quem pede: o que o outro escreveu não é nosso para guardar num ficheiro.
  const mine = () => download(`lusorae-${p.handle}.txt`, new Blob([[t('O que deixaste a {name}', { name: p.name }), '', ...data.moments.filter((m) => m.mine).map((m) => `${fullDate(m.at)}, ${t(m.reaction ? REACTION[m.reaction][0] : KIND[m.kind]?.[0] ?? 'Comentou')}: ${m.text}`)].join('\n')], { type: 'text/plain' }));
  return (
    <Page tint={p.tone} cover={<Cover backdrop={scene("conversa")} tone={p.tone} ground={floorOf(p)} />} title={t('Tu e {name}', { name })} trail={[[p.name, `/perfil/${p.handle}`]]} lead={<span className="x-par"><Avatar who={me} size={96} /><Avatar who={p} size={96} /></span>}
      sub={[t('Amigos desde {when}', { when: new Date(data.since).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }) }), data.messages > 0 && plural(data.messages, 'mensagem trocada', 'mensagens trocadas').replaceAll(' ', '\u00a0')].filter(Boolean).join(', ')}
      actions={p.memorial ? undefined : <><Button variant="primary" icon={Coffee} onClick={() => openPlan({ who: [p] })}>{t('Combinar')}</Button><Button icon={MessageCircle} onClick={() => void chat(p.id)}>{t('Mensagem')}</Button><Menu label={t('Mais opções')} items={[{ label: t('Vídeos a dois'), icon: Clapperboard, to: `/videos?com=${p.id}` }, { label: t('Fotografias dos dois'), icon: Images, run: () => void photos() }, { label: t('Criar álbum a dois'), icon: Images, run: () => openAlbum({ who: [p], done: (k) => void navigate(`/memorias?ver=albuns&id=${k}`) }) }, { label: t('Cápsulas do tempo'), note: t('Uma mensagem para abrirem mais tarde'), icon: Hourglass, to: '/memorias?ver=capsulas' }, data.moments.some((m) => m.mine) && { label: t('Guardar a minha parte'), note: t('Só o que tu escreveste e reagiste'), icon: Download, run: mine }]} /></>}>
      <Columns side={<>
        {data.common.length > 0 && <SideCard title={`${t('Amigos em comum')} (${count(data.mutual)})`}><div {...stylex.props(s.faces)}>{data.common.map((k) => <Go key={k.id} to={`/perfil/${k.handle}`} aria-label={k.name} data-dica={k.name}><Avatar who={k} size={48} presence /></Go>)}</div></SideCard>}
        {data.groups.length > 0 && <SideCard title={t('Comunidades onde estão os dois')}><ul>{data.groups.map((g) => <Row key={g.id} flat to={`/grupos/${g.id}`} lead={<Avatar who={g} size={40} square />} title={g.name} sub={plural(g.members, 'membro', 'membros')} />)}</ul></SideCard>}
        {data.events.length > 0 && <SideCard title={t('Encontros a que vão os dois')}><ul>{data.events.map((e) => <Row key={e.id} flat to={`/eventos/${e.id}`} lead={<Icon as={CalendarDays} />} title={e.name} sub={fullDate(e.at)} />)}</ul></SideCard>}
      </>}>
        <section className={`x-tempo ${sea.paper}`} data-mar="capa" style={sea.style}><small>{t('De amizade')}</small><p>{long.text}</p>{long.left > 0 && <span>{long.left === 1 ? t('Amanhã fazem {n}', { n: plural(long.turn, 'ano', 'anos') }) : t('Faltam {d} dias para fazerem {n}', { d: long.left, n: plural(long.turn, 'ano', 'anos') })}</span>}</section>
        <Card><ul><Row lead={<Icon as={MessageCircle} />} title={data.talked ? t('Falaram {when}', { when: ago(data.talked) }) : t('Ainda não meteram conversa por aqui')} sub={data.talked && Date.now() - data.talked > 30 * 864e5 ? t('Já lá vai um tempinho.') : undefined}>{!p.memorial && (!data.talked || Date.now() - data.talked > 30 * 864e5) && <Button small onClick={() => void chat(p.id)}>{t('Dizer olá')}</Button>}</Row><Row lead={<Icon as={CalendarDays} />} title={data.met ? t('Estiveram juntos {when}', { when: ago(data.met.at) }) : t('Ainda não foram juntos a nenhum encontro')} sub={data.met?.name} {...(data.met && { to: `/eventos/${data.met.id}` })}>{!p.memorial && !data.met && !data.events.length && <Button small onClick={() => openPlan({ who: [p] })}>{t('Marcar o primeiro')}</Button>}</Row></ul></Card>
        {given.length > 0 && <Card><Pad><div {...stylex.props(s.tally)}><div {...stylex.props(s.heads)}><span>{t('De ti para {name}', { name })}</span><span>{t('De {name} para ti', { name })}</span></div>
          {given.map(([label, a, b]) => <div key={label} {...stylex.props(s.pair)}><span {...stylex.props(s.n)}>{count(a)}</span><span {...stylex.props(s.name)}>{label}</span><span {...stylex.props(s.n, s.right)}>{count(b)}</span><span aria-hidden {...stylex.props(s.rail)}>{a > 0 && <i {...stylex.props(s.part(a), s.me)} />}{(b > 0 || !a) && <i {...stylex.props(s.part(b || 1))} />}</span></div>)}</div></Pad></Card>}
        <Card style={s.list}><Pad><Heading>{t('Recordações dos dois')}</Heading>{years.length > 1 && <Chips row label={t('Ano')} value={year} onChange={setYear} options={[['', t('Todos')], ...years.map((y) => [y, y] as const)]} />}</Pad>
          {moments.length ? <ul>{moments.map((m) => { const [label, icon] = m.reaction ? REACTION[m.reaction] : KIND[m.kind] ?? KIND.comentario!; return <li key={m.id} {...stylex.props(s.line, m.mine && s.mine)}><Avatar who={m.mine ? me : p} size={40} /><Go to={m.href} style={[s.say, m.mine && s.sayMine]}><span {...stylex.props(s.kind)}><Icon as={icon} size={14} filled={m.reaction === 'gosto'} style={!!m.reaction && s.love} />{t(label)}, {ago(m.at)}</span>{m.text}</Go></li>; })}</ul>
            : <Empty icon={HeartHandshake} title={t('Ainda está tudo por contar')} action={p.memorial ? undefined : <GoButton to={`/perfil/${p.handle}`}>{t('Ver o que {name} publicou', { name })}</GoButton>}>{t('O que forem dizendo e partilhando os dois vai ficando aqui.')}</Empty>}</Card>
        <MoreOf who={p} skip="" />
      </Columns>
    </Page>
  );
}
