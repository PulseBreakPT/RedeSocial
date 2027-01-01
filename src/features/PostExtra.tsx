// O que só interessa a quem publicou, e o histórico do que se escondeu. Vem quando se pede.
import { AtSign, ChartNoAxesColumn, Clock, CopyPlus, Eye, EyeOff, Globe, Lock, MessageCircle, UserRoundPlus, UsersRound } from 'lucide-react';
import type { Audience, Post } from '../../core/types';
import type { Out } from '../api/backend';
import { rpc } from '../api/backend';
import { touch, useDo, useGet, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { sessionDraftEpoch } from '../lib/sessionDrafts';
import { toast } from '../ui/toast';
import { ago, firstName } from '../lib/util';
import { wait } from './comunidade/ritmo';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Empty, Heading, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Pad, Row, Stack, Text } from '../ui/kit';
import type { Items } from '../ui/Menu';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { pickPeople } from './pick';
import { AUDIENCE, PostCard } from './PostCard';
import { hideFrom, retag } from './PostMore';

const SEES: [Audience, string][] = [['publico', 'Toda a gente, também quem ainda não conheces'], ['amigos', 'Só os teus amigos'], ['proximos', 'Só quem está nos teus amigos próximos'], ['eu', 'Fica no teu perfil, mas só tu a vês']];
/** Guarda sem componente: as linhas vivem dentro do menu, que se recolhe ao escolher. */
const save = (input: Parameters<typeof rpc<'editPost'>>[1], ok: string) => void rpc('editPost', input).then(() => { touch('posts'); toast(ok); }, (e: Error) => toast(e.message));
export const audienceItems = (post: Post): Items => SEES.map(([k, say]) => ({ label: t(AUDIENCE[k][0]), note: t(say), icon: AUDIENCE[k][1], on: k === post.audience, run: () => { if (k !== post.audience) save({ id: post.id, audience: k }, t('Já mudámos quem pode ver.')); } }));
const WHY = { bloqueio: 'Há um bloqueio entre vocês.', escondida: 'Escondeste-a desta pessoa.', grupo: 'Não faz parte da comunidade onde a puseste.', fora: 'Ainda não está publicada.', audiencia: 'Não está entre quem escolheste para a ver.' } as const;
function Sight({ post, who, onClose }: { post: Post; who: string; onClose: () => void }) {
  const { data, error } = useGet('checkSight', { id: post.id, who });
  return <Dialog title={t('Ver como outra pessoa')} onClose={onClose}>{error ? <Text>{error.message}</Text> : !data ? <RowsSkeleton /> : <Stack><Row flat lead={<Avatar who={data.person} size={48} />} title={data.sees ? t('{name} vê esta publicação', { name: firstName(data.person.name) }) : t('{name} não vê esta publicação', { name: firstName(data.person.name) })} sub={data.sees ? data.comment ? t('E pode comentar.') : t('Mas não pode comentar.') : data.why && t(WHY[data.why])}><Icon as={data.sees ? Eye : EyeOff} /></Row></Stack>}</Dialog>;
}
export const checkSight = (post: Post) => pickPeople({ title: t('Quem queres experimentar?'), yes: t('Ver'), min: 1, max: 1, onDone: ([who]) => { if (who) show((close) => <Sight post={post} who={who} onClose={close} />); } });
const commentSaves = new Set<string>();
/** Um pedido de cada vez por publicação, e nada do que uma conta começou se conclui noutra. */
function saveComments(post: Post, comments: 'todos' | 'amigos' | 'mencionados' | 'ninguem', epoch: number) {
  const key = `${epoch}:${post.id}`, mine = () => epoch === sessionDraftEpoch(); if (!mine()) return; if (commentSaves.has(key)) return toast(t('A guardar…')); commentSaves.add(key);
  void rpc('editPost', { id: post.id, comments }).then(() => { if (mine()) { touch('posts'); toast(t('Guardado.')); } }, () => { if (mine()) toast(t('Não foi possível confirmar a alteração. Verifica antes de tentar novamente.')); }).finally(() => commentSaves.delete(key));
}
/** O segundo nível do menu de uma publicação tua. */
export function adjustItems(post: Post): Items {
  const epoch = sessionDraftEpoch(), hidden = post.likes === null;
  return [
    { label: t('Quem pode comentar'), note: post.canComment ? undefined : t('Agora está fechado'), icon: MessageCircle, more: ([['todos', t('Todos os que veem'), Globe], ['amigos', t('Amigos'), UsersRound], ['mencionados', t('Só quem mencionei'), AtSign], ['ninguem', t('Ninguém'), Lock]] as const).map(([v, label, icon]) => ({ label, icon, run: () => saveComments(post, v, epoch) })) },
    post.canSlow && { label: t('Abrandar os comentários'), note: post.slow ? t('Cada pessoa espera {n} entre comentários', { n: wait(post.slow) }) : undefined, icon: Clock, run: () => void import('./comunidade/Equipa').then((m) => m.openPace(post.id, post.slow)) },
    { label: hidden ? t('Mostrar quantas reações tem') : t('Esconder o número de reações'), icon: ChartNoAxesColumn, run: () => save({ id: post.id, hideCounts: !hidden }, t('Guardado.')) },
    !post.group && !post.chain?.n && { label: t('Esconder de…'), note: post.but && t('Não veem: {names}', { names: post.but.map((x) => firstName(x.name)).join(', ') }), icon: EyeOff, run: () => hideFrom(post) },
    !post.veiled && { label: t('Marcar pessoas'), note: post.tagged?.map((x) => firstName(x.name)).join(', '), icon: UserRoundPlus, run: () => retag(post) },
    post.status === 'publicado' && !post.veiled && { label: t('Ver como outra pessoa'), note: t('Confirma se alguém a vê e pode comentar'), icon: Eye, run: () => checkSight(post) },
    !post.veiled && !!(post.text || post.poll || post.words) && { label: t('Duplicar como rascunho'), note: post.media.length ? t('Leva o texto. As fotografias ficam só na original.') : t('Mudas o que quiseres antes de publicar'), icon: CopyPlus, run: () => void rpc('copyPost', { id: post.id }).then(() => { touch('posts'); toast(t('Tens a cópia nos teus rascunhos.')); }, (e: Error) => toast(e.message)) },
  ];
}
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
