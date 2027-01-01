// Guias: o melhor da comunidade arrumado por temas, para quem chega não andar às voltas.
import { ArrowDown, ArrowLeft, ArrowUp, BookMarked, Check, GraduationCap, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Group, Post } from '../../../core/types';
import type { Out } from '../../api/backend';
import { useDo, useGet } from '../../api/queries';
import { t } from '../../lib/i18n';
import { plural } from '../../lib/util';
import { Area, Button, Card, Empty, Field, Heading, Icon, IconButton } from '../../ui/controls';
import { ask } from '../../ui/ask';
import { Dialog } from '../../ui/Dialog';
import { CheckRow, Line, Menu, Pad, Progress, Stack, Text } from '../../ui/kit';
import { Photo } from '../../ui/media';
import { show } from '../../ui/modal';
import { RowsSkeleton } from '../../ui/Skeleton';
import { INK } from '../ink';
import { PostCard } from '../PostCard';
import { Failed } from '../PostList';
import './gestao.css';

type Guide = Out<'getGuides'>[number];
const steps = (k: Guide) => (k.n ? k.done === k.n ? t('Curso completo') : t('{done} de {n} lições feitas', { done: k.done ?? 0, n: k.n }) : t('Ainda sem lições'));
const size = (n: number) => (n ? plural(n, 'publicação', 'publicações') : t('Ainda vazio'));
function GuideForm({ id, old, post, onClose }: { id: string; old?: Guide | undefined; post?: string | undefined; onClose: () => void }) {
  const [title, setTitle] = useState(old?.title ?? ''), [about, setAbout] = useState(old?.about ?? ''), [course, setCourse] = useState(!!old?.course), save = useDo('saveGuide', { ok: t('Guardado.'), done: onClose });
  return <Dialog title={old ? t('Editar guia') : t('Novo guia')} onClose={onClose} foot={<Button type="submit" form="guia" variant="primary" disabled={title.trim().length < 2 || save.isPending}>{old ? t('Guardar') : t('Criar')}</Button>}><form id="guia" onSubmit={(e) => { e.preventDefault(); save.mutate({ id, title, about, course, ...(old && { guide: old.id }), ...(post && { post }) }); }}><Stack>
    <Field label={t('Tema')} autoFocus maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} />
    <Area label={t('O que lá se encontra (opcional)')} maxLength={200} value={about} onChange={(e) => setAbout(e.target.value)} />
    <CheckRow label={t('É um curso')} hint={t('As publicações passam a lições, por ordem, e cada pessoa marca as que já fez.')} checked={course} onChange={setCourse} />
  </Stack></form></Dialog>;
}
const openForm = (id: string, old?: Guide, post?: string) => show((close) => <GuideForm id={id} old={old} post={post} onClose={close} />);

/** A partir de uma publicação: em que guias fica. */
function Pick({ post, group, onClose }: { post: Post; group: string; onClose: () => void }) {
  const { data, error } = useGet('getGuides', { id: group, post: post.id }), put = useDo('guidePost');
  return <Dialog title={t('Guardar num guia')} onClose={onClose} foot={<Button icon={Plus} onClick={() => { onClose(); openForm(group, undefined, post.id); }}>{t('Novo guia')}</Button>}>{error ? <Text>{error.message}</Text> : !data ? <RowsSkeleton /> : !data.length ? <Text kind="muted">{t('Ainda não há guias. Cria o primeiro com esta publicação.')}</Text> : <div>{data.map((k) => <CheckRow key={k.id} label={k.title} hint={size(k.n)} checked={!!k.has} onChange={(on) => put.mutate({ id: group, guide: k.id, post: post.id, on })} />)}</div>}</Dialog>;
}
export const openGuides = (post: Post) => { const group = post.group?.id; if (group) show((close) => <Pick post={post} group={group} onClose={close} />); };

function One({ g, k, lead, first, last, open }: { g: Group; k: Guide; lead: boolean; first: boolean; last: boolean; open: () => void }) {
  const save = useDo('saveGuide'), drop = useDo('dropGuide', { ok: t('Guia apagado.') }), move = (to: 'cima' | 'baixo') => save.mutate({ id: g.id, guide: k.id, title: k.title, move: to });
  return <li className="g-guia"><button type="button" onClick={open}><i>{k.photo ? <Photo id={k.photo} /> : <Icon as={k.course ? GraduationCap : BookMarked} size={24} />}</i><span><b>{k.title}</b>{k.about && <span>{k.about}</span>}<small>{k.course ? steps(k) : [size(k.n), ...k.peek.slice(0, 2)].join(' · ')}</small>{k.course && !!k.done && <Progress value={k.done / k.n} label={steps(k)} />}</span></button>
    {lead && <Menu label={t('Opções de {name}', { name: k.title })} items={[{ label: t('Editar'), icon: Pencil, run: () => openForm(g.id, k) }, !first && { label: t('Subir'), icon: ArrowUp, run: () => move('cima') }, !last && { label: t('Descer'), icon: ArrowDown, run: () => move('baixo') }, { label: t('Apagar guia'), icon: Trash2, danger: true, run: async () => { if (await ask({ title: t('Apagar o guia {name}?', { name: k.title }), text: t('As publicações ficam na comunidade. Só desaparece o guia.'), yes: t('Apagar'), danger: true })) drop.mutate({ id: g.id, guide: k.id }); } }]} />}</li>;
}
function Inside({ g, guide, back }: { g: Group; guide: string; back: () => void }) {
  const { data, error } = useGet('getGuide', { id: g.id, guide }), lead = !!g.role && g.role !== 'membro', tick = useDo('doneLesson'), shift = useDo('moveLesson');
  if (error) return <Failed error={error} />; if (!data) return <Card><RowsSkeleton /></Card>;
  return <><Card><Pad><Line gap={8} top><IconButton label={t('Todos os guias')} icon={ArrowLeft} onClick={back} /><Stack gap={4}><Heading>{data.title}</Heading>{data.about && <Text>{data.about}</Text>}<Text kind="small">{data.course ? steps(data) : size(data.n)}</Text>{data.taken && <Text kind="small">{t('{began} começaram e {ended} acabaram. Só a equipa vê isto.', { began: data.taken.began, ended: data.taken.ended })}</Text>}</Stack></Line>{data.course && data.n > 0 && <Progress value={(data.done ?? 0) / data.n} label={steps(data)} />}</Pad></Card>
    {data.posts.length ? data.posts.map((p, i) => { if (!data.course) return <PostCard key={p.id} post={p} />; const on = data.ticked.includes(p.id); return <section key={p.id} className="g-curso" style={INK} aria-label={t('Lição {n}', { n: i + 1 })}><div className="g-licao" data-feita={on || undefined}><b aria-hidden>{on ? <Icon as={Check} size={16} /> : i + 1}</b><span>{t('Lição {n}', { n: i + 1 })}</span>{lead && <><IconButton label={t('Subir')} icon={ArrowUp} disabled={!i || shift.isPending} onClick={() => shift.mutate({ id: g.id, guide, post: p.id, move: 'cima' })} /><IconButton label={t('Descer')} icon={ArrowDown} disabled={i === data.posts.length - 1 || shift.isPending} onClick={() => shift.mutate({ id: g.id, guide, post: p.id, move: 'baixo' })} /></>}{g.joined && <Button small variant={on ? 'secondary' : 'primary'} icon={Check} aria-pressed={on} disabled={tick.isPending} onClick={() => tick.mutate({ id: g.id, guide, post: p.id, on: !on })}>{on ? t('Feita') : t('Marcar como feita')}</Button>}</div><PostCard post={p} /></section>; }) : <Card><Empty icon={BookMarked} title={t('Este guia ainda está vazio')}>{t('No menu de uma publicação, quem modera escolhe «Guardar num guia».')}</Empty></Card>}</>;
}
export default function Guias({ g, at, go }: { g: Group; /** O guia aberto. */ at: string; go: (guide: string) => void }) {
  const { data, error } = useGet('getGuides', { id: g.id }), lead = !!g.role && g.role !== 'membro';
  if (at) return <Inside g={g} guide={at} back={() => go('')} />; if (error) return <Failed error={error} />; if (!data) return <Card><RowsSkeleton /></Card>;
  const make = lead && <Button small icon={Plus} onClick={() => openForm(g.id)}>{t('Novo guia')}</Button>;
  return <Card>{data.length ? <><Pad><Heading action={make}>{t('Guias')}</Heading></Pad><ul style={INK}>{data.map((k, i) => <One key={k.id} g={g} k={k} lead={lead} first={!i} last={i === data.length - 1} open={() => go(k.id)} />)}</ul></> : <Empty icon={BookMarked} title={t('Ainda não há guias')} action={make}>{lead ? t('Junta por temas o que vale a pena reencontrar: dúvidas que se repetem, receitas, percursos.') : t('Quem modera pode juntar aqui, por temas, o melhor da comunidade.')}</Empty>}</Card>;
}
