// Pedidos de ajuda à conta e investigações internas. Não altera credenciais, selos nem sanções.
import { active, as, audit, ban, changed, limit, need, notify, person, read, write, type Ctx } from './ctx';
import { suspicion } from './mod';
import { permissionsFor, requireStaffCapability, staffAllowed } from './staffAccess';
import { Fault, id, int, none, obj, one, opt, text } from './schema';
import { DAY, HOUR, fold, newId } from './text';
import type { UserRow } from './types';

const KINDS = ['verificacao', 'recuperacao', 'identidade', 'abuso', 'menores'] as const;
const STATES = ['novo', 'analise', 'aguarda', 'escalado', 'concluido', 'rejeitado', 'falso-positivo'] as const;
const SECTIONS = { verificacoes: ['verificacao', 'recuperacao', 'identidade'], 'contas-suspeitas': ['abuso', 'identidade'], menores: ['menores'] } as const;
export type AccountKind = (typeof KINDS)[number];
export type AccountReviewState = (typeof STATES)[number];
export type AccountSection = keyof typeof SECTIONS;
export interface AccountReviewRow {
  id: string; user: string; kind: AccountKind; by: string; at: number; updated: number; version: number;
  source: 'pessoa' | 'equipa'; state: AccountReviewState; on?: string; evidence?: string; note: string; related?: string[];
  conversation: { at: number; by: 'equipa' | 'pessoa'; text: string }[];
  history: { at: number; by: string; action: string; note?: string }[];
}
const closed = (r: AccountReviewRow) => ['concluido', 'rejeitado', 'falso-positivo'].includes(r.state);
const kinds = (section: AccountSection): readonly AccountKind[] => SECTIONS[section];
const cap = (kind: AccountKind) => kind === 'menores' ? 'minors' as const : ['verificacao', 'recuperacao', 'identidade'].includes(kind) ? 'security' as const : 'accountsRead' as const;
const allowed = (x: Ctx, kind: AccountKind, writeAccess = false) => staffAllowed(x, writeAccess ? 'accountsWrite' : 'accountsRead') && staffAllowed(x, cap(kind));
function requireKind(x: Ctx, kind: AccountKind, writeAccess = false) { requireStaffCapability(x, writeAccess ? 'accountsWrite' : 'accountsRead'); requireStaffCapability(x, cap(kind)); }
const staffTarget = (x: Ctx, u: UserRow) => { if (x.me === u.id) ban('Não podes investigar nem decidir sobre a tua própria conta.'); if (u.role !== 'pessoa' && x.db.users.get(x.me)?.role !== 'admin') ban('Só a administração investiga contas da equipa.'); };
const people = (x: Ctx, r: AccountReviewRow) => x.db.users.all().filter((u) => active(x, u) && !u.memorial && u.id !== r.user && allowed(as(x, u.id), r.kind, true)).map((u) => ({ id: u.id, name: u.name }));
const identity = (u: UserRow) => ({ id: u.id, name: u.name, handle: u.handle, role: u.role, verified: u.verified, tone: u.tone });
const publicCase = (r: AccountReviewRow) => ({ id: r.id, kind: r.kind, state: r.state, at: r.at, updated: r.updated, note: r.source === 'pessoa' ? r.note : '', conversation: r.conversation });
const visible = (x: Ctx, r: AccountReviewRow) => allowed(x, r.kind) && r.user !== x.me && (x.db.users.get(r.user)?.role === 'pessoa' || x.db.users.get(x.me)?.role === 'admin');
function alert(x: Ctx, r: AccountReviewRow, message?: string) {
  changed(x, [r.user, ...x.db.users.all().filter((u) => {const p=permissionsFor(x,u);return p.includes('accountsRead')&&p.includes(cap(r.kind));}).map((u) => u.id)], 'mod');
  if (message) notify(as(x, 'sistema'), r.user, 'moderacao', { href: '/definicoes/casos', key: `conta-revisao:${r.id}:${r.version}`, text: message });
}
function start(x: Ctx, u: UserRow, kind: AccountKind, note: string, source: AccountReviewRow['source'], evidence?: string) {
  const old = x.db.accountReviews.by('user', u.id).find((r) => r.kind === kind && r.source === source && !closed(r));
  if (old) return { id: old.id, created: false };
  if (evidence) { const r = need(x.db.reports.get(evidence), 'Não encontrámos a denúncia indicada.'); if (r.owner !== u.id || (kind === 'menores' && r.reason !== 'menores')) ban('A denúncia não corresponde a esta investigação.'); }
  const row: AccountReviewRow = { id: newId('ar'), user: u.id, kind, by: x.me, at: x.now, updated: x.now, version: 1, source, state: 'novo', evidence, note, conversation: [], history: [{ at: x.now, by: x.me, action: 'Criado' }] };
  x.db.accountReviews.put(row); if (source === 'equipa') audit(x, `Abriu análise de conta (${kind})`, u.id); alert(x, row);
  return { id: row.id, created: true };
}
export const accountCareOps = {
  getAccountReviews: read('mod', obj({ section: one('verificacoes', 'contas-suspeitas', 'menores'), q: text(80), state: one('abertos', 'fechados', 'todos'), take: int(1, 200), skip: opt(int(0, 100000)) }), (x, i) => {
    requireStaffCapability(x, 'accountsRead'); const include = kinds(i.section).filter((k) => allowed(x, k)); if (!include.length) ban('Esta área exige permissão especializada.');
    const q = fold(i.q.replace(/^@/, '')), all = x.db.accountReviews.all().filter((r) => include.includes(r.kind) && visible(x, r));
    const rows = all.filter((r) => (i.state === 'todos' || closed(r) === (i.state === 'fechados')) && (!q || fold(`${r.id} ${r.user} ${x.db.users.get(r.user)?.name ?? ''} ${x.db.users.get(r.user)?.handle ?? ''}`).includes(q))).sort((a, b) => Number(a.state !== 'escalado') - Number(b.state !== 'escalado') || b.updated - a.updated || a.id.localeCompare(b.id));
    return { total: rows.length, counts: { open: all.filter((r) => !closed(r)).length, waiting: all.filter((r) => r.state === 'aguarda').length, escalated: all.filter((r) => r.state === 'escalado').length, closed: all.filter(closed).length }, kinds: include, canOpen: include.filter((k) => allowed(x, k, true)), items: rows.slice(i.skip ?? 0, (i.skip ?? 0) + i.take).map((r) => { const eligible = people(x, r), on = eligible.some((p) => p.id === r.on) ? r.on : undefined; return { ...r, on, account: identity(x.db.users.get(r.user)!), assigned: on ? person(x, on).name : undefined, eligible, related: (r.related ?? []).filter((id) => { const other = x.db.accountReviews.get(id); return other && visible(x, other); }), canWrite: allowed(x, r.kind, true) }; }) };
  }),
  /** Somente sinais mensuráveis, sem inspeção das conversas privadas. Nenhuma lista geral de crianças. */
  getAccountSignals: read('mod', obj({ section: one('contas-suspeitas', 'menores'), q: text(80), take: int(1, 100), skip: opt(int(0, 100000)) }), (x, i) => {
    requireStaffCapability(x, 'accountsRead'); const kind = i.section === 'menores' ? 'menores' : 'abuso'; requireKind(x, kind);
    const q = fold(i.q.replace(/^@/, '')), latest = (u: UserRow) => x.db.accountReviews.by('user', u.id).filter((r) => r.kind === kind && r.source === 'equipa').sort((a, b) => b.updated - a.updated)[0];
    const rows = x.db.users.all().filter((u) => u.id !== x.me && !u.demo && !u.memorial && (u.role === 'pessoa' || x.db.users.get(x.me)?.role === 'admin') && (!q || fold(`${u.name} ${u.handle} ${u.id}`).includes(q))).flatMap((u) => {
      const reports = x.db.reports.by('owner', u.id).filter((r) => r.state === 'aberta' && r.reason === 'menores'); const signs = i.section === 'menores' ? { score: 0, why: reports.length ? ['Denúncia pendente de proteção de menores.'] : [] } : suspicion(x, u);
      if (i.section === 'menores' ? !reports.length : signs.score < 20) return [];
      const r = latest(u); return [{ account: identity(u), score: i.section === 'menores' ? null : signs.score, reasons: signs.why, evidence: i.section === 'menores' ? reports.map((r) => ({ id: r.id, at: r.at, what: r.what })) : [], previous: r && { id: r.id, state: r.state, at: r.updated }, canOpen: allowed(x, kind, true) }];
    }).sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || a.account.id.localeCompare(b.account.id));
    return { total: rows.length, items: rows.slice(i.skip ?? 0, (i.skip ?? 0) + i.take) };
  }),
  openAccountReview: write('mod', obj({ who: id, kind: one(...KINDS), note: text(1000, 10), evidence: opt(id) }), (x, i) => { requireKind(x, i.kind, true); const u = need(x.db.users.get(i.who) ?? x.db.users.by('handle', i.who.toLowerCase())[0], 'Conta não encontrada.'); staffTarget(x, u); return start(x, u, i.kind, i.note, 'equipa', i.evidence); }),
  editAccountReview: write('mod', obj({ id, version: int(1, 1000000), action: one('assumir', 'libertar', 'atribuir', 'nota', 'perguntar', 'escalar', 'concluir', 'rejeitar', 'falso-positivo', 'reabrir', 'relacionar', 'desligar'), note: text(1000, 5), to: opt(id) }), (x, i) => {
    const r = need(x.db.accountReviews.get(i.id)); requireKind(x, r.kind, true); const u = need(x.db.users.get(r.user)); staffTarget(x, u);
    if (r.version !== i.version) throw new Fault('O caso mudou. Atualiza antes de continuar.', 'conflito');
    if (closed(r) !== (i.action === 'reabrir')) ban(closed(r) ? 'Este caso já está encerrado.' : 'O caso ainda está aberto.');
    const eligible = people(x, r), validOn = eligible.some((p) => p.id === r.on) ? r.on : undefined;
    if (validOn && validOn !== x.me && x.db.users.get(x.me)?.role !== 'admin' && !['escalar', 'reabrir'].includes(i.action)) ban('O caso está atribuído a outra pessoa. Pede a transferência.');
    if (r.state === 'escalado' && x.db.users.get(x.me)?.role !== 'admin' && !['nota', 'escalar'].includes(i.action)) ban('O caso aguarda a administração.');
    if (i.action === 'falso-positivo' && !['abuso', 'identidade'].includes(r.kind)) ban('Este pedido não é um sinal de abuso.');
    if (i.action === 'perguntar' && r.source !== 'pessoa') ban('Não contactes o alvo de uma investigação interna neste fluxo.');
    if (i.action === 'perguntar' && r.conversation.length >= 100) throw new Fault('Este pedido atingiu o limite de mensagens.');
    const to = i.action === 'atribuir' ? eligible.find((p) => p.id === i.to) : undefined; if (i.action === 'atribuir' && !to) ban('O membro da equipa não tem acesso adequado.');
    const patch: Partial<AccountReviewRow> = { ...(!validOn && { on: undefined }), version: r.version + 1, updated: x.now, history: [...r.history, { at: x.now, by: x.me, action: i.action, note: i.note }] };
    if (i.action === 'relacionar' || i.action === 'desligar') {
      const other = need(x.db.accountReviews.get(i.to), 'O caso indicado não existe.'); if (other.id === r.id || other.kind !== r.kind || !['abuso', 'identidade'].includes(r.kind) || !visible(x, other) || other.source !== 'equipa' || r.source !== 'equipa') ban('Só podes relacionar investigações internas do mesmo tipo que possas consultar.');
      const has = (r.related ?? []).includes(other.id); if (has === (i.action === 'relacionar')) return { version: r.version }; if (i.action === 'relacionar' && ((r.related?.length ?? 0) >= 30 || (other.related?.length ?? 0) >= 30)) throw new Fault('Limite de casos relacionados atingido.');
      const add = (row: AccountReviewRow, id: string) => i.action === 'relacionar' ? [...new Set([...(row.related ?? []), id])] : (row.related ?? []).filter((k) => k !== id); patch.related = add(r, other.id);
      x.db.accountReviews.patch(other.id, { related: add(other, r.id), version: other.version + 1, updated: x.now, history: [...other.history, { at: x.now, by: x.me, action: i.action, note: `${r.id}: ${i.note}` }] });
    }
    if (i.action === 'assumir' || i.action === 'atribuir') { patch.on = to?.id ?? x.me; patch.state = 'analise'; }
    if (i.action === 'libertar' || i.action === 'reabrir') { patch.on = undefined; patch.state = 'novo'; }
    if (i.action === 'escalar') { patch.on = undefined; patch.state = 'escalado'; }
    if (i.action === 'perguntar') { patch.conversation = [...r.conversation, { at: x.now, by: 'equipa', text: i.note }]; patch.state = 'aguarda'; }
    if (i.action === 'concluir' || i.action === 'rejeitar' || i.action === 'falso-positivo') { patch.state = i.action === 'concluir' ? 'concluido' : i.action === 'rejeitar' ? 'rejeitado' : 'falso-positivo'; if (r.source === 'pessoa') patch.conversation = [...r.conversation, { at: x.now, by: 'equipa', text: i.note }]; }
    const next = x.db.accountReviews.patch(r.id, patch); audit(x, `Análise de conta (${r.kind}): ${i.action}`, r.user);
    alert(x, next, r.source === 'pessoa' && (i.action === 'perguntar' || closed(next) || i.action === 'reabrir') ? 'Há uma atualização no teu pedido de ajuda à conta.' : undefined); return { version: next.version };
  }),
  requestAccountReview: write('mod', obj({ kind: one('verificacao', 'recuperacao'), note: text(1000, 10) }), (x, i) => { limit(x, 'pedido-conta', 5, DAY); return start(x, need(x.db.users.get(x.me)), i.kind, i.note, 'pessoa'); }, true),
  getMyAccountReviews: read('mod', none, (x) => x.db.accountReviews.by('user', x.me).filter((r) => r.source === 'pessoa').sort((a, b) => b.updated - a.updated).slice(0, 50).map(publicCase)),
  replyAccountReview: write('mod', obj({ id, text: text(1000, 5) }), (x, i) => { limit(x, 'resposta-conta', 10, HOUR); const r = need(x.db.accountReviews.get(i.id)); if (r.user !== x.me || r.source !== 'pessoa' || closed(r)) ban('Não podes responder neste pedido.'); if (r.conversation.length >= 100) throw new Fault('O pedido atingiu o limite de mensagens.'); const next = x.db.accountReviews.patch(r.id, { conversation: [...r.conversation, { at: x.now, by: 'pessoa', text: i.text }], state: r.state === 'aguarda' ? 'analise' : r.state, updated: x.now, version: r.version + 1 }); alert(x, next); }, true),
};
