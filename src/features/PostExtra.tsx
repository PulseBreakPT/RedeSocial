// O que só interessa a quem publicou, e o histórico do que se escondeu. Vem quando se pede.
import { Check, ChartNoAxesColumn, Clock, CopyPlus, Eye, EyeOff, MessageCircle, UserRoundPlus } from 'lucide-react';
import { useState } from 'react';
import type { Audience, Post } from '../../core/types';
import type { Out } from '../api/backend';
import { useDo, useGet, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { sessionDraftEpoch } from '../lib/sessionDrafts';
import { toast } from '../ui/toast';
import { ago, firstName } from '../lib/util';
import { wait } from './comunidade/ritmo';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Empty, Heading, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Pad, Row, Stack, Text, Wrong } from '../ui/kit';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { pickPeople } from './pick';
import { AUDIENCE, PostCard } from './PostCard';
import { hideFrom, retag } from './PostMore';

const SEES: [Audience, string][] = [['publico', 'Toda a gente, também quem ainda não conheces'], ['amigos', 'Só os teus amigos'], ['proximos', 'Só quem está nos teus amigos próximos'], ['eu', 'Fica no teu perfil, mas só tu a vês']];
function Audiences({ post, onClose }: { post: Post; onClose: () => void }) {
  const edit = useDo('editPost', { ok: t('Já mudámos quem pode ver.'), done: onClose });
  return <Dialog title={t('Quem pode ver')} onClose={onClose}><ul>{SEES.map(([k, say]) => <Row key={k} flat lead={<Icon as={AUDIENCE[k][1]} />} title={t(AUDIENCE[k][0])} sub={t(say)} onClick={() => (k === post.audience ? onClose() : edit.mutate({ id: post.id, audience: k }))}>{k === post.audience && <Icon as={Check} />}</Row>)}</ul></Dialog>;
}
export const openAudience = (post: Post) => show((close) => <Audiences post={post} onClose={close} />);
const WHY = { bloqueio: 'Há um bloqueio entre vocês.', escondida: 'Escondeste-a desta pessoa.', grupo: 'Não faz parte da comunidade onde a puseste.', fora: 'Ainda não está publicada.', audiencia: 'Não está entre quem escolheste para a ver.' } as const;
function Sight({ post, who, onClose }: { post: Post; who: string; onClose: () => void }) {
  const { data, error } = useGet('checkSight', { id: post.id, who });
  return <Dialog title={t('Ver como outra pessoa')} onClose={onClose}>{error ? <Text>{error.message}</Text> : !data ? <RowsSkeleton /> : <Stack><Row flat lead={<Avatar who={data.person} size={48} />} title={data.sees ? t('{name} vê esta publicação', { name: firstName(data.person.name) }) : t('{name} não vê esta publicação', { name: firstName(data.person.name) })} sub={data.sees ? data.comment ? t('E pode comentar.') : t('Mas não pode comentar.') : data.why && t(WHY[data.why])}><Icon as={data.sees ? Eye : EyeOff} /></Row></Stack>}</Dialog>;
}
export const checkSight = (post: Post) => pickPeople({ title: t('Quem queres experimentar?'), yes: t('Ver'), min: 1, max: 1, onDone: ([who]) => { if (who) show((close) => <Sight post={post} who={who} onClose={close} />); } });
const commentSaves = new Set<string>();
function Adjust({ post, epoch, onClose }: { post: Post; epoch: number; onClose: () => void }) {
  const key = `${epoch}:${post.id}`;
  const edit = useDo('editPost', { ok: t('Guardado.') }), comment = useDo('editPost', { quiet: true }), copy = useDo('copyPost', { ok: t('Tens a cópia nos teus rascunhos.'), done: onClose }), [who, setWho] = useState(false), go = (f: () => void) => () => { onClose(); f(); };
  if (who) return <Dialog title={t('Quem pode comentar')} onClose={onClose}><fieldset disabled={comment.isPending} aria-busy={comment.isPending} style={{ minWidth: 0, border: 0, padding: 0, margin: 0 }}><ul>{([['todos', t('Todos os que veem')], ['amigos', t('Amigos')], ['mencionados', t('Só quem mencionei')], ['ninguem', t('Ninguém')]] as const).map(([v, label]) => <Row key={v} flat title={label} onClick={() => { if (epoch !== sessionDraftEpoch() || commentSaves.has(key)) return; commentSaves.add(key); void comment.mutateAsync({ id: post.id, comments: v }).then(() => { if (epoch === sessionDraftEpoch()) { toast(t('Guardado.')); onClose(); } }, () => { if (epoch === sessionDraftEpoch()) toast(t('Não foi possível confirmar a alteração. Verifica antes de tentar novamente.')); }).finally(() => commentSaves.delete(key)); }} />)}</ul></fieldset>{comment.isPending && <p role="status">{t('A guardar…')}</p>}{comment.isError && <Wrong>{t('Não foi possível confirmar a alteração. Verifica antes de tentar novamente.')}</Wrong>}</Dialog>;
  return <Dialog title={t('Ajustes da publicação')} onClose={onClose}><ul>
    <Row flat lead={<Icon as={MessageCircle} />} title={t('Quem pode comentar')} sub={post.canComment ? undefined : t('Agora está fechado')} onClick={() => setWho(true)} />
    {post.canSlow && <Row flat lead={<Icon as={Clock} />} title={t('Abrandar os comentários')} sub={post.slow ? t('Cada pessoa espera {n} entre comentários', { n: wait(post.slow) }) : undefined} onClick={go(() => void import('./comunidade/Equipa').then((m) => m.openPace(post.id, post.slow)))} />}
    <Row flat lead={<Icon as={ChartNoAxesColumn} />} title={post.likes === null ? t('Mostrar quantas reações tem') : t('Esconder o número de reações')} onClick={() => { edit.mutate({ id: post.id, hideCounts: post.likes !== null }); onClose(); }} />
    {!post.group && !post.chain?.n && <Row flat lead={<Icon as={EyeOff} />} title={t('Esconder de…')} sub={post.but && t('Não veem: {names}', { names: post.but.map((x) => firstName(x.name)).join(', ') })} onClick={go(() => hideFrom(post))} />}
    {!post.veiled && <Row flat lead={<Icon as={UserRoundPlus} />} title={t('Marcar pessoas')} sub={post.tagged?.map((x) => firstName(x.name)).join(', ')} onClick={go(() => retag(post))} />}
    {post.status === 'publicado' && !post.veiled && <Row flat lead={<Icon as={Eye} />} title={t('Ver como outra pessoa')} sub={t('Confirma se alguém a vê e pode comentar')} onClick={go(() => checkSight(post))} />}
    {!post.veiled && (post.text || post.poll || post.words) && <Row flat lead={<Icon as={CopyPlus} />} title={t('Duplicar como rascunho')} sub={post.media.length ? t('Leva o texto. As fotografias ficam só na original.') : t('Mudas o que quiseres antes de publicar')} onClick={() => copy.mutate({ id: post.id })} />}
  </ul></Dialog>;
}
export const openAdjust = (post: Post) => { const epoch = sessionDraftEpoch(); if (commentSaves.has(`${epoch}:${post.id}`)) { toast(t('A guardar…')); return; } show((close) => <Adjust post={post} epoch={epoch} onClose={close} />); };
export async function endPoll(post: Post, go: () => void) { if (await ask({ title: t('Fechar a sondagem agora?'), text: t('Ninguém vota mais, e quem votou fica a saber o resultado.'), bad: true, yes: t('Encerrar') })) { go(); void post; } }

/** O que mandei esconder, para mudar de ideias. */
function Hidden({ onClose }: { onClose: () => void }) {
  const { data, error } = useGet('getHidden'), back = useDo('notInterested', { ok: t('Volta a poder aparecer.') }), person = useDo('unhidePerson', { ok: t('Volta às sugestões.'), also: ['posts'] }), all = useDo('unhideAll', { ok: t('Pedido de reposição concluído.') }), none = data && !data.posts.length && !data.people.length, limited = !!data && data.posts.length + data.people.length > 100, restore = t(limited ? 'Repor até 100' : 'Repor apresentados');
  return <Dialog title={t('O que escondeste')} onClose={onClose} foot={data && !none && <Button disabled={all.isPending} onClick={async () => { if (await ask({ title: t(limited ? 'Repor até 100 itens apresentados?' : 'Repor os itens apresentados?'), yes: restore })) all.mutate({ ids: [...data.posts.map((p) => p.id), ...data.people.map((p) => p.who.id)].slice(0, 100) }); }}>{restore}</Button>}>{error ? <Text>{error.message}</Text> : !data ? <RowsSkeleton /> : none ? <Empty icon={EyeOff} title={t('Não escondeste nada')}>{t('Se disseres que alguma coisa não te interessa, fica aqui, para poderes voltar atrás.')}</Empty> : <Stack>
    {data.posts.length > 0 && <div><Text kind="strong">{t('Publicações')}</Text><ul>{data.posts.map((p) => <Row key={p.id} flat lead={<Avatar who={p.who} size={40} />} title={p.who.name} sub={`${p.text}, ${ago(p.at)}`}><Button small onClick={() => back.mutate({ id: p.id, undo: true })}>{t('Repor')}</Button></Row>)}</ul></div>}
    {data.people.length > 0 && <div><Text kind="strong">{t('Sugestões de pessoas')}</Text><ul>{data.people.map((p) => <Row key={p.who.id} flat lead={<Avatar who={p.who} size={40} />} title={p.who.name} sub={ago(p.at)}><Button small onClick={() => person.mutate({ who: p.who.id })}>{t('Repor')}</Button></Row>)}</ul></div>}
  </Stack>}</Dialog>;
}
export const openHidden = () => show((close) => <Hidden onClose={close} />);

/** Outras publicações sobre o mesmo, no fim da página de uma publicação. */
export function Related({ id }: { id: string }) {
  useMe(); const { data } = useGet('getRelated', { id }) as { data: Out<'getRelated'> | undefined };
  return data?.length ? <><Card><Pad><Heading>{t('Sobre o mesmo')}</Heading></Pad></Card>{data.map((p) => <PostCard key={p.id} post={p} />)}</> : null;
}
