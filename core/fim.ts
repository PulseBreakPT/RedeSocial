// «Como acabou?»: quem leu uma história a meio pede o final; quem a escreveu conta-o quando quiser, ou diz que prefere não contar.
// Quem publicou sabe quantas pessoas esperam, nunca quais. Os pedidos apagam-se assim que têm resposta.
import { as, ban, changed, limit, need, notify, postRow, seesPost, write, type Ctx } from './ctx';
import { bool, Fault, id, obj } from './schema';
import { clip, DAY, fold } from './text';
import type * as T from './types';

export interface Fim { /** Quantas pessoas esperam pelo final. */ n: number; /** Já pedi. */ mine: boolean; state: 'aberto' | 'contado' | 'fechado'; /** A publicação que conta o final. */ end?: string }
const key = (post: string) => `fim:${post}`, rowId = (post: string, who: string) => `${key(post)}:${who}`;
/** O que costuma deixar uma história a meio. */
const HANGING = /(desejem-?me sorte|figas|(logo|depois|amanha|mais logo) (vos |te )?(conto|digo)|a espera (da|do|de) (resposta|resultado|chamada)|vamos ver (como|no que|o que|se)|torcam por mim|e (hoje|amanha) (a|o) (entrevista|exame|teste|prova|consulta|operacao|final|estreia|mudanca)|(entrevista|exame|estreia|operacao|mudanca|prova) (e )?(hoje|amanha))/;
/** Quanto tempo se espera antes de perguntar a quem publicou. */
const WAIT = 3 * DAY, LATE = 45 * DAY;

const can = (p: T.PostRow) => p.status === 'publicado' && !p.repost && !p.chain && !p.event && !p.short && !p.daily && !p.veil && p.audience !== 'eu';
export function fimOf(x: Ctx, p: T.PostRow): Fim | undefined {
  if (!can(p)) return;
  const rows = x.db.votes.by('target', key(p.id)), author = rows.find((r) => r.user === p.author)?.options[0], end = author && x.db.posts.get(author);
  if (end && end.status === 'publicado' && seesPost(x, end)) return { n: 0, mine: false, state: 'contado', end: end.id };
  if (author === 'nao') return p.author === x.me ? { n: 0, mine: false, state: 'fechado' } : undefined;
  const wait = rows.filter((r) => r.user !== p.author);
  if (!wait.length && !HANGING.test(fold(p.text))) return;
  return { n: wait.length, mine: wait.some((r) => r.user === x.me), state: 'aberto' };
}
/** Quem publicou contou o final: só fica a saber quem o tinha pedido. */
export function endStory(x: Ctx, root: T.PostRow, end: T.PostRow) {
  if (!can(root)) return;
  for (const r of x.db.votes.by('target', key(root.id))) {
    x.db.votes.del(r.id);
    if (r.user !== x.me && seesPost(as(x, r.user), end)) { notify(x, r.user, 'publicou', { href: `/p/${root.id}?fim=1`, key: key(root.id), text: clip(end.text || root.text, 120) }); changed(x, [r.user], 'posts'); }
  }
  x.db.votes.put({ id: rowId(root.id, x.me), target: key(root.id), user: x.me, options: [end.id], at: x.now });
}
export const forgetEnding = (x: Ctx, post: string) => x.db.votes.by('target', key(post)).forEach((r) => x.db.votes.del(r.id));
/** Passados uns dias, pergunta uma única vez a quem publicou como correu. */
export function askEndings(x: Ctx) {
  for (const p of x.db.posts.all()) {
    if (p.at > x.now - WAIT || p.at < x.now - LATE || !can(p)) continue;
    const rows = x.db.votes.by('target', key(p.id)); if (!rows.length || rows.some((r) => r.user === p.author)) continue;
    x.db.votes.put({ id: rowId(p.id, p.author), target: key(p.id), user: p.author, options: ['perguntado'], at: x.now });
    notify(as(x, p.author), p.author, 'memoria', { href: `/p/${p.id}?fim=1`, key: key(p.id), text: clip(p.text || 'Fotografia ou vídeo', 120) });
  }
}

export const fim = {
  /** Quero saber como acabou, ou já não quero. */
  askEnding: write('posts', obj({ id, on: bool }), (x, i) => {
    const p = postRow(x, i.id), k = rowId(p.id, x.me); if (p.author === x.me) ban('Esta história é tua: podes contar o final quando quiseres.');
    if (!i.on) x.db.votes.del(k);
    else {
      if (!can(p)) ban('Esta publicação não tem final para contar.'); limit(x, 'final', 60);
      const said = x.db.votes.get(rowId(p.id, p.author))?.options[0];
      if (said === 'nao') ban('Quem publicou prefere não contar o final.'); if (said && x.db.posts.has(said)) throw new Fault('O final já foi contado.', 'conflito');
      if (!x.db.votes.has(k)) x.db.votes.put({ id: k, target: key(p.id), user: x.me, options: ['espera'], at: x.now });
    }
    changed(x, [x.me, p.author], 'posts');
  }),
  /** Prefiro não contar: os pedidos fecham-se sem avisar ninguém. Também dá para voltar atrás. */
  closeEnding: write('posts', obj({ id, on: bool }), (x, i) => {
    const p = need(x.db.posts.get(i.id)); if (p.author !== x.me) ban('Só quem publicou pode fazer isto.');
    if (i.on) { forgetEnding(x, p.id); x.db.votes.put({ id: rowId(p.id, x.me), target: key(p.id), user: x.me, options: ['nao'], at: x.now }); } else x.db.votes.del(rowId(p.id, x.me));
    changed(x, [x.me], 'posts');
  }),
};
