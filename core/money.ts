// Carteira por partidas dobradas: cada movimento sai de uma conta e entra noutra, por isso não há dinheiro a aparecer nem a sumir.
// Contas especiais: `fora` (banco ou cartão), `casa` (a plataforma) e `retido:<encomenda>` (à espera de entrega).
import { ban, blocked, changed, has, limit, minor, need, notify, own, person, postRow, read, seesPost, user, write, type Ctx } from './ctx';
import { bool, Fault, id, int, list, none, obj, one, opt, text } from './schema';
import { DAY, day, fold, newId } from './text';
import type * as T from './types';

export const FEE = 0.05, NO_ADS = 399, CENTS_VIEW = 1, CENTS_CLICK = 10, MONTH = 30 * DAY;
export const balance = (x: Ctx, a: string) => x.db.ledger.by('account', a).reduce((t, r) => t + (r.to === a ? r.cents : 0) - (r.from === a ? r.cents : 0), 0);
export const move = (x: Ctx, from: string, to: string, cents: number, kind: T.LedgerRow['kind'], ref?: string) => x.db.ledger.put({ id: newId('lg'), from, to, cents, kind, at: x.now, ...(ref && { ref }) });
const adult = (x: Ctx) => { if (minor(x, need(x.db.users.get(x.me)))) ban('Pagamentos só a partir dos 16 anos.'); };
export function pay(x: Ctx, to: string, cents: number, kind: T.LedgerRow['kind'], ref?: string) {
  adult(x);
  if (balance(x, x.me) < cents) throw new Fault('Não tens saldo suficiente. Carrega a carteira primeiro.', 'limite');
  const fee = to === 'casa' || to.startsWith('retido:') ? 0 : Math.round(cents * FEE);
  move(x, x.me, to, cents - fee, kind, ref);
  if (fee) move(x, x.me, 'casa', fee, 'comissao', ref);
}
/** Entrada de dinheiro confirmada por quem processa o pagamento. A referência impede que o mesmo pagamento conte duas vezes. */
export function credit(x: Ctx, who: string, cents: number, ref: string) {
  if (x.db.ledger.by('ref', ref).length) return false;
  move(x, 'fora', who, cents, 'carregamento', ref);
  changed(x, [who], 'wallet', 'me');
  return true;
}

const listing = (x: Ctx, l: T.ListingRow): T.Listing => {
  const rated = x.db.orders.by('listing', l.id).filter((o) => o.rating);
  return {
    id: l.id, seller: person(x, l.seller), kind: l.kind, name: l.name, about: l.about, cents: l.cents, photos: l.photos, category: l.category, stock: l.stock, place: l.place, at: l.at, open: l.open, mine: l.seller === x.me, ...(l.state && { state: l.state }),
    slots: l.slots.filter((s) => s.at > x.now).map((s) => ({ at: s.at, free: !s.by })), saved: x.db.saves.has(`${x.me}:${l.id}`), ...(rated.length && { rating: { avg: rated.reduce((t, o) => t + o.rating!, 0) / rated.length, n: rated.length } }),
  };
};
const order = (x: Ctx, o: T.OrderRow): T.Order => ({ id: o.id, listing: listing(x, need(x.db.listings.get(o.listing))), buyer: person(x, o.buyer), qty: o.qty, cents: o.cents, state: o.state, at: o.at, address: o.address, selling: o.seller === x.me, ...(o.slot && { slot: o.slot }), ...(o.rating && { rating: o.rating }) });

export const money = {
  getWallet: read('wallet', none, (x) => {
    const all = x.db.ledger.by('account', x.me).sort((a, b) => b.at - a.at), in30 = all.filter((r) => r.to === x.me && r.kind !== 'carregamento' && r.kind !== 'devolucao' && r.at > x.now - MONTH);
    return {
      balance: balance(x, x.me), test: x.env.testMoney, plan: x.db.plans.get(x.me), earned: in30.reduce((t, r) => t + r.cents, 0), noAds: x.db.users.get(x.me)?.noAds ?? 0,
      moves: all.slice(0, 200).map((r) => ({ id: r.id, kind: r.kind, cents: r.to === x.me ? r.cents : -r.cents, at: r.at, who: [r.from, r.to].filter((a) => a !== x.me && x.db.users.has(a)).map((a) => person(x, a))[0] })),
      subs: x.db.subs.by('user', x.me).filter((s) => s.until > x.now).map((s) => ({ id: s.id, person: person(x, s.creator), cents: s.cents, until: s.until, renew: s.renew })), fans: x.db.subs.by('creator', x.me).filter((s) => s.until > x.now).map((s) => person(x, s.user)), payouts: x.db.payouts.by('user', x.me).sort((a, b) => b.at - a.at),
    };
  }),
  /** Só com moedas de teste. Dinheiro a sério entra pelo servidor, depois de o pagamento estar confirmado. */
  topUp: write('wallet', obj({ cents: int(100, 50000) }), (x, i) => { adult(x); if (!x.env.testMoney) ban('Os carregamentos são feitos na página de pagamento.'); limit(x, 'carregar', 10); credit(x, x.me, i.cents, newId('teste')); }),
  requestPayout: write('wallet', obj({ cents: int(1000, 10_000_00), to: text(80, 5) }), (x, i) => {
    adult(x);
    if (balance(x, x.me) < i.cents) throw new Fault('Não tens saldo suficiente.', 'limite');
    const p = x.db.payouts.put({ id: newId('po'), user: x.me, cents: i.cents, to: i.to, state: 'pedido', at: x.now });
    move(x, x.me, 'fora', i.cents, 'levantamento', p.id); changed(x, [x.me], 'wallet', 'me');
  }),
  getPayouts: read('mod', none, (x) => { if (x.db.users.get(x.me)?.role !== 'admin') ban('Só para a administração.'); return x.db.payouts.all().sort((a, b) => b.at - a.at).map((p) => ({ ...p, person: person(x, p.user) })); }),
  payPayout: write('mod', obj({ id }), (x, i) => { if (x.db.users.get(x.me)?.role !== 'admin') ban('Só para a administração.'); const p = need(x.db.payouts.get(i.id)); x.db.payouts.patch(p.id, { state: 'pago' }); changed(x, [p.user, x.me], 'wallet', 'mod'); }),

  tip: write('wallet', obj({ who: id, cents: int(50, 50000), post: opt(id) }), (x, i) => {
    const u = user(x, i.who); if (u.id === x.me) ban('Não podes dar gorjeta a ti.');
    if (minor(x, u)) ban('Esta conta não recebe gorjetas.');
    pay(x, u.id, i.cents, 'gorjeta', i.post); notify(x, u.id, 'gorjeta', { href: '/carteira', name: euros(i.cents) }); changed(x, [x.me, u.id], 'wallet', 'me');
  }),
  savePlan: write('wallet', obj({ name: text(40, 2), cents: int(99, 9999), perks: list(text(80, 1), 6), on: bool }), (x, i) => { adult(x); x.db.plans.put({ id: x.me, user: x.me, ...i }); changed(x, [x.me], 'wallet', 'people'); }),
  subscribe: write('wallet', obj({ who: id }), (x, i) => {
    const u = user(x, i.who), p = x.db.plans.get(u.id); if (!p?.on || u.id === x.me) return ban('Esta pessoa não tem subscrições abertas.');
    const old = x.db.subs.get(`${x.me}:${u.id}`); if (old && old.until > x.now) { x.db.subs.patch(old.id, { renew: true }); return; }
    pay(x, u.id, p.cents, 'subscricao', u.id); x.db.subs.put({ id: `${x.me}:${u.id}`, user: x.me, creator: u.id, cents: p.cents, until: x.now + MONTH, renew: true, at: x.now });
    notify(x, u.id, 'subscricao', { href: '/carteira', key: 'todas' }); changed(x, [x.me, u.id], 'wallet', 'me', 'posts', 'people');
  }),
  /** Sair é tão fácil como entrar: fica ativa até ao fim do mês pago e não renova. */
  cancelSub: write('wallet', obj({ id }), (x, i) => { const s = need(x.db.subs.get(i.id)); if (s.user !== x.me) ban('Esta subscrição não é tua.'); x.db.subs.patch(s.id, { renew: false }); changed(x, [x.me], 'wallet'); }),
  unlock: write('posts', obj({ post: id }), (x, i) => { const p = postRow(x, i.post); if (!p.price || p.author === x.me || x.db.unlocks.has(`${x.me}:${p.id}`)) return; pay(x, p.author, p.price, 'conteudo', p.id); x.db.unlocks.put({ id: `${x.me}:${p.id}`, user: x.me, post: p.id, at: x.now }); notify(x, p.author, 'compra', { href: `/p/${p.id}`, key: p.id, name: euros(p.price) }); changed(x, [x.me, p.author], 'posts', 'wallet', 'me'); }),
  buyNoAds: write('wallet', none, (x) => { const u = need(x.db.users.get(x.me)); pay(x, 'casa', NO_ADS, 'semAnuncios'); x.db.users.patch(x.me, { noAds: Math.max(x.now, u.noAds ?? 0) + MONTH }); changed(x, [x.me], 'wallet', 'me', 'posts'); }),

  // ---------- mercado ----------
  getListings: read('market', obj({ q: opt(text(80)), kind: opt(one('produto', 'usado', 'servico')), category: opt(text(40)), seller: opt(id), saved: opt(bool), sort: opt(one('recente', 'barato', 'caro')) }), (x, i) => {
    const f = fold(i.q ?? '');
    return x.db.listings.all().filter((l) => (l.open || l.seller === x.me) && !blocked(x, x.me, l.seller) && (!i.kind || l.kind === i.kind) && (!i.category || l.category === i.category) && (!i.seller || l.seller === i.seller) && (!i.saved || x.db.saves.has(`${x.me}:${l.id}`)) && (!f || fold(`${l.name} ${l.about} ${l.place}`).includes(f)))
      .sort((a, b) => (i.sort === 'barato' ? a.cents - b.cents : i.sort === 'caro' ? b.cents - a.cents : b.at - a.at)).slice(0, 200).map((l) => listing(x, l));
  }),
  getListing: read('market', obj({ id }), (x, i) => { const l = need(x.db.listings.get(i.id), 'Este artigo já não está à venda.'); if (blocked(x, x.me, l.seller)) ban('Este artigo não está disponível.'); return { ...listing(x, l), reviews: x.db.orders.by('listing', l.id).filter((o) => o.rating).map((o) => ({ id: o.id, person: person(x, o.buyer), rating: o.rating!, text: o.review ?? '', at: o.at })) }; }),
  saveListing: write('market', obj({ id: opt(id), kind: one('produto', 'usado', 'servico'), name: text(80, 2), about: text(1500), cents: int(0, 1_000_000), photos: list(id, 8), category: text(40, 1), state: opt(text(30)), stock: int(0, 9999), place: text(80), slots: opt(list(int(0, 9e15), 100)) }), (x, i) => {
    adult(x); limit(x, 'artigo', 20);
    const old = i.id ? need(x.db.listings.get(i.id)) : undefined; if (old && old.seller !== x.me) ban('Este artigo não é teu.');
    own(x, i.photos);
    const { slots, ...rest } = i, l = x.db.listings.put({ ...rest, id: old?.id ?? newId('ar'), seller: x.me, at: old?.at ?? x.now, open: true, slots: (slots ?? []).sort((a, b) => a - b).map((at) => old?.slots.find((s) => s.at === at) ?? { at }) });
    changed(x, [x.me], 'market'); return { id: l.id };
  }),
  closeListing: write('market', obj({ id, open: bool }), (x, i) => { if (need(x.db.listings.get(i.id)).seller !== x.me) ban('Este artigo não é teu.'); x.db.listings.patch(i.id, { open: i.open }); changed(x, [x.me], 'market'); }),
  likeListing: write('market', obj({ id, on: bool }), (x, i) => { need(x.db.listings.get(i.id)); if (i.on) x.db.saves.put({ id: `${x.me}:${i.id}`, user: x.me, post: i.id, at: x.now }); else x.db.saves.del(`${x.me}:${i.id}`); changed(x, [x.me], 'market'); }),
  /** O dinheiro fica retido até quem compra confirmar que recebeu. */
  buy: write('market', obj({ id, qty: int(1, 99), address: text(300), slot: opt(int(0, 9e15)) }), (x, i) => {
    const l = need(x.db.listings.get(i.id)); if (!l.open || l.seller === x.me || blocked(x, x.me, l.seller)) ban('Este artigo não está disponível para ti.');
    const o: T.OrderRow = { id: newId('en'), listing: l.id, buyer: x.me, seller: l.seller, qty: l.kind === 'servico' ? 1 : i.qty, cents: 0, state: 'pago', at: x.now, address: i.address, ...(i.slot && { slot: i.slot }) };
    o.cents = l.cents * o.qty;
    if (l.kind === 'servico') { const s = l.slots.find((k) => k.at === i.slot && !k.by && k.at > x.now); if (!s) throw new Fault('Escolhe um horário livre.'); } else { if (l.stock < o.qty) throw new Fault('Não há quantidade suficiente.'); if (i.address.length < 5) throw new Fault('Escreve onde queres receber ou combinar a entrega.'); }
    if (o.cents) pay(x, `retido:${o.id}`, o.cents, 'compra', o.id);
    x.db.listings.patch(l.id, l.kind === 'servico' ? { slots: l.slots.map((s) => (s.at === i.slot ? { ...s, by: x.me } : s)) } : { stock: l.stock - o.qty, open: l.stock > o.qty });
    x.db.orders.put(o); notify(x, l.seller, 'compra', { href: '/mercado/encomendas', name: l.name }); changed(x, [x.me, l.seller], 'market', 'wallet', 'me'); return { id: o.id };
  }),
  getOrders: read('market', none, (x) => [...x.db.orders.by('buyer', x.me), ...x.db.orders.by('seller', x.me)].sort((a, b) => b.at - a.at).map((o) => order(x, o))),
  setOrder: write('market', obj({ id, state: one('enviado', 'recebido', 'cancelado') }), (x, i) => {
    const o = need(x.db.orders.get(i.id)), buyer = o.buyer === x.me, seller = o.seller === x.me, hold = `retido:${o.id}`;
    if (!buyer && !seller) ban('Esta encomenda não é tua.');
    if (i.state === 'enviado' && (!seller || o.state !== 'pago')) ban('Só quem vende marca como enviada.');
    if (i.state === 'recebido') { if (!buyer || !['pago', 'enviado'].includes(o.state)) ban('Só quem compra confirma que recebeu.'); if (o.cents) { const fee = Math.round(o.cents * FEE); move(x, hold, o.seller, o.cents - fee, 'compra', o.id); if (fee) move(x, hold, 'casa', fee, 'comissao', o.id); } }
    if (i.state === 'cancelado') {
      if (!(seller ? ['pago', 'enviado'] : ['pago']).includes(o.state)) ban('Já não dá para cancelar. Fala com a outra pessoa.');
      if (o.cents) move(x, hold, o.buyer, o.cents, 'devolucao', o.id);
      const l = x.db.listings.get(o.listing); if (l) x.db.listings.patch(l.id, l.kind === 'servico' ? { slots: l.slots.map((s) => (s.at === o.slot ? { at: s.at } : s)) } : { stock: l.stock + o.qty });
    }
    x.db.orders.patch(o.id, { state: i.state }); notify(x, buyer ? o.seller : o.buyer, 'encomenda', { href: '/mercado/encomendas', key: o.id, name: i.state }); changed(x, [o.buyer, o.seller], 'market', 'wallet', 'me');
  }),
  rateOrder: write('market', obj({ id, rating: int(1, 5), review: text(500) }), (x, i) => { const o = need(x.db.orders.get(i.id)); if (o.buyer !== x.me || o.state !== 'recebido') ban('Avalia depois de receberes.'); x.db.orders.patch(o.id, { rating: i.rating, review: i.review }); changed(x, [o.buyer, o.seller], 'market'); }),

  // ---------- anúncios ----------
  createAd: write('wallet', obj({ post: id, budget: int(500, 100_000), city: opt(text(60)), topics: list(text(40, 2), 10), min: int(16, 99), max: int(16, 99) }), (x, i) => {
    const p = postRow(x, i.post); if (p.author !== x.me || p.audience !== 'publico' || p.group || p.price) ban('Só podes promover publicações tuas, públicas e gratuitas.');
    if (i.min > i.max) throw new Fault('A idade mínima não pode passar a máxima.');
    const a = newId('ad'); pay(x, `retido:${a}`, i.budget, 'anuncio', a);
    x.db.ads.put({ id: a, owner: x.me, post: p.id, budget: i.budget, spent: 0, topics: i.topics.map((t) => fold(t.replace(/^#/, ''))), min: i.min, max: i.max, views: 0, clicks: 0, state: 'ativo', at: x.now, ...(i.city && { city: i.city }) }); changed(x, [x.me], 'wallet', 'me'); return { id: a };
  }),
  setAd: write('wallet', obj({ id, state: one('ativo', 'pausado', 'terminado') }), (x, i) => {
    const a = need(x.db.ads.get(i.id)); if (a.owner !== x.me || a.state === 'terminado') ban('Este anúncio já não pode ser alterado.');
    x.db.ads.patch(a.id, { state: i.state }); if (i.state === 'terminado') closeAd(x, a.id); changed(x, [x.me], 'wallet', 'me');
  }),
  getAds: read('wallet', none, (x) => x.db.ads.by('owner', x.me).sort((a, b) => b.at - a.at).map((a) => ({ ...a, text: x.db.posts.get(a.post)?.text ?? '' }))),
  clickAd: write('posts', obj({ id }), (x, i) => { const a = x.db.ads.get(i.id); if (a?.state === 'ativo' && a.owner !== x.me && !x.db.hides.has(`clique:${x.me}:${a.id}:${day(x.now)}`)) { x.db.hides.put({ id: `clique:${x.me}:${a.id}:${day(x.now)}`, user: 'anuncios', target: a.id, at: x.now }); charge(x, a, CENTS_CLICK, true); } }),

  /** Números de quem publica: últimos 28 dias, sem expor quem viu. */
  getStats: read('wallet', none, (x) => {
    const since = x.now - 28 * DAY, posts = x.db.posts.by('author', x.me).filter((p) => p.author === x.me && p.status === 'publicado' && !p.repost), days = Array.from({ length: 28 }, (_, k) => ({ day: day(x.now - (27 - k) * DAY), views: 0, reactions: 0, followers: 0 })), at = new Map(days.map((d) => [d.day, d]));
    const hours = Array.from({ length: 24 }, () => 0);
    for (const p of posts) { for (const v of x.db.views.by('post', p.id)) { const d = at.get(day(v.at)); if (d) d.views++; if (v.at > since) hours[new Date(v.at).getHours()]!++; } for (const r of x.db.reactions.by('target', p.id)) { const d = at.get(day(r.at)); if (d) d.reactions++; } }
    for (const e of x.db.edges.by('to', `segue:${x.me}`)) { const d = at.get(day(e.at)); if (d) d.followers++; }
    const cities = new Map<string, number>(); for (const e of x.db.edges.by('to', `segue:${x.me}`)) { const c = x.db.users.get(e.from)?.city; if (c) cities.set(c, (cities.get(c) ?? 0) + 1); }
    return {
      days, hours, followers: x.db.edges.count('to', `segue:${x.me}`), cities: [...cities].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, n]) => ({ name, n })),
      top: posts.filter((p) => p.at > since).map((p) => ({ id: p.id, text: p.text || (p.media.length ? 'Fotografia ou vídeo' : 'Publicação'), at: p.at, views: p.views, reactions: x.db.reactions.count('target', p.id), comments: x.db.comments.count('post', p.id), saves: x.db.saves.count('post', p.id) })).sort((a, b) => b.views + b.reactions * 5 - a.views - a.reactions * 5).slice(0, 10),
    };
  }),
};
export function closeAd(x: Ctx, adId: string) { const left = balance(x, `retido:${adId}`), a = x.db.ads.get(adId)!; if (left > 0) move(x, `retido:${adId}`, a.owner, left, 'devolucao', adId); x.db.ads.patch(adId, { state: 'terminado' }); changed(x, [a.owner], 'wallet', 'me'); }
export function charge(x: Ctx, a: T.AdRow, cents: number, click = false) {
  const c = Math.min(cents, a.budget - a.spent); if (c > 0) move(x, `retido:${a.id}`, 'casa', c, 'anuncio', a.id);
  const now = x.db.ads.patch(a.id, { spent: a.spent + c, views: a.views + Number(!click), clicks: a.clicks + Number(click) }); if (now.spent >= now.budget) closeAd(x, a.id);
}
/** Escolhe um anúncio para esta pessoa e diz porquê. Sem personalização, só conta a idade mínima. */
export function pickAd(x: Ctx, topics: Record<string, number>): { ad: T.AdRow; why: string } | undefined {
  const me = need(x.db.users.get(x.me)); if ((me.noAds ?? 0) > x.now || minor(x, me)) return;
  const years = new Date(x.now).getUTCFullYear() - Number(me.birth.slice(0, 4)), personal = me.settings.anuncios;
  const fit = x.db.ads.all().filter((a) => a.state === 'ativo' && a.owner !== x.me && a.spent < a.budget && years >= a.min && years <= a.max && !blocked(x, x.me, a.owner) && !has(x, 'silencia', x.me, a.owner) && !x.db.hides.has(`${x.me}:${a.post}`) && !!x.db.posts.get(a.post) && seesPost(x, x.db.posts.get(a.post)!))
    .map((a) => { const city = personal && !!a.city && fold(a.city) === fold(me.city ?? ''), topic = personal ? a.topics.find((t) => (topics[t] ?? 0) > 0) : undefined, open = !a.city && !a.topics.length; return { ad: a, ok: open || city || !!topic, why: city ? `Vês este anúncio porque indicaste ${me.city} no perfil.` : topic ? `Vês este anúncio porque te interessas por #${topic}.` : `Vês este anúncio porque é para pessoas dos ${a.min} aos ${a.max} anos.` }; }).filter((f) => f.ok);
  return fit.sort((a, b) => a.ad.views - b.ad.views)[0];
}
export const euros = (c: number) => (c / 100).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });
