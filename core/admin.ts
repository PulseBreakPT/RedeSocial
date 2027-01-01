// O painel da equipa. Mostra somas e factos sobre a conta, nunca conversas. Tudo o que aqui se muda fica no registo.
import { ownerOf, active, as, audit, ban, changed, isStaff, minor, need, notify, person, read, write, type Ctx } from './ctx';
import { canReadCase, liftableSuspension, REASONS, suspicion } from './mod';
import { bool, Fault, id, int, none, obj, one, opt, text } from './schema';
import { BRAKES } from './site';
import { requireStaffCapability, staffAllowed } from './staffAccess';
import { clip, DAY, fold, HOUR, newId } from './text';
import type * as T from './types';

const role = (x: Ctx) => x.db.users.get(x.me)?.role, boss = (x: Ctx) => role(x) === 'admin';
const team = (x: Ctx) => { if (!isStaff(x)) ban('Só a equipa vê isto.'); }, admin = (x: Ctx) => { if (!boss(x)) ban('Só a administração pode fazer isto.'); };
const staffIds = (x: Ctx) => x.db.users.all().filter((u) => u.role !== 'pessoa').map((u) => u.id);
const told = (x: Ctx, ...more: string[]) => changed(x, [...staffIds(x), ...more], 'mod', 'me', 'people');
/** Em que se pode mexer: nunca na própria conta, e só a administração mexe em quem é da equipa. */
const reach = (x: Ctx, who: string) => { const u = need(x.db.users.get(who), 'Esta conta já não existe.'); if (u.id === x.me) ban('Não podes decidir sobre ti.'); if (u.role !== 'pessoa' && !boss(x)) ban('Só a administração mexe em quem é da equipa.'); return u; };
const shut = (x: Ctx, u: T.UserRow) => u.status === 'suspensa' && (u.until ?? Infinity) > x.now, state = (x: Ctx, u: T.UserRow): T.UserRow['status'] => (u.status === 'suspensa' && !shut(x, u) ? 'ativa' : u.status);
const middle = (list: number[]) => { if (!list.length) return null; const s = [...list].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2; };

const accountCaseVisible = (x: Ctx, r: T.ReportRow) => staffAllowed(x, 'casesRead') && canReadCase(x, r);
const SHOW = { todas: () => true, novas: (x, u) => u.at > x.now - 7 * DAY, equipa: (_, u) => u.role !== 'pessoa', suspensas: shut, denunciadas: (x, u) => x.db.reports.by('owner', u.id).some((r) => r.state === 'aberta' && accountCaseVisible(x, r)), menores: (x, u) => minor(x, u), verificadas: (_, u) => u.verified, desativadas: (_, u) => u.status === 'desativada', memoria: (_, u) => !!u.memorial } satisfies Record<string, (x: Ctx, u: T.UserRow) => boolean>;
const shows = Object.keys(SHOW) as (keyof typeof SHOW)[];
const LINE = { ativas: 0, novas: 1, publicacoes: 2, comentarios: 3, mensagens: 4, encontros: 5 }, METRICS = Object.keys(LINE) as (keyof typeof LINE)[];

/** De que trata uma linha do registo, para se poder lá ir. */
function subject(x: Ctx, target: string): { name: string; href?: string; who?: string } | undefined {
  const d = x.db, r = d.reports.get(target), t = r?.target ?? target, u = d.users.get(t); if (u) return { name: u.name, who: u.id }; const g = d.groups.get(t); if (g) return { name: g.name, href: `/grupos/${g.id}` };
  const p = d.posts.get(t) ?? d.posts.get(d.comments.get(t)?.post); if (p) return { name: `Publicação de ${person(x, p.author).name}`, href: `/p/${p.id}` }; return r && { name: person(x, r.owner).name, who: r.owner };
}
const LISBON = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', weekday: 'short', hour: '2-digit', hourCycle: 'h23' }), WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** Dia da semana e hora em Portugal, esteja o servidor onde estiver. Faz a conta uma vez por cada hora do calendário. */
function slots() { const seen = new Map<number, [number, number]>(); return (at: number) => { const k = Math.floor(at / HOUR); let v = seen.get(k); if (!v) { const p = LISBON.formatToParts(at); seen.set(k, v = [WEEK.indexOf(p.find((o) => o.type === 'weekday')!.value), Number(p.find((o) => o.type === 'hour')!.value)]); } return v; }; }
const line = (x: Ctx, a: T.AuditRow) => ({ id: a.id, at: a.at, what: a.what, who: person(x, a.who), on: subject(x, a.target) });

export const adminOps = {
  /** O dia da rede num relance. O período compara-se com o anterior, do mesmo tamanho. */
  getPanel: read('mod', obj({ days: int(7, 90) }), (x, i) => {
    team(x); const d = x.db, n = i.days, last = Math.floor(x.now / DAY), from = last - 2 * n + 1, rows = METRICS.map(() => new Array<number>(2 * n).fill(0)), week = Array.from({ length: 7 }, () => new Array<number>(24).fill(0)), start = (last - n + 1) * DAY, slot = slots();
    const put = (k: keyof typeof LINE, at: number) => { const j = Math.floor(at / DAY) - from; if (j >= 0 && j < 2 * n) rows[LINE[k]]![j]!++; }, busy = (at: number) => { if (at >= start && at <= x.now) { const [w, h] = slot(at); week[w]![h]!++; } };
    for (const u of d.users.all()) put('novas', u.at); // Esteve cá quem passou tempo no Largo ou escreveu nesse dia; cada pessoa conta uma vez por dia.
    const came = new Map<string, number>(), here = (who: string, at: number) => came.set(`${who}:${Math.floor(at / DAY)}`, at); for (const u of d.usage.all()) here(u.user, Date.parse(u.day)); for (const p of d.posts.all()) if (p.status === 'publicado' && !p.repost) { put('publicacoes', p.at); busy(p.at); here(ownerOf(p), p.at); } for (const c of d.comments.all()) { put('comentarios', c.at); busy(c.at); here(ownerOf(c), c.at); } for (const m of d.messages.all()) if (!m.due && m.kind !== 'sistema') { put('mensagens', m.at); busy(m.at); here(m.from, m.at); } for (const e of d.events.all()) if (!e.cancelled) put('encontros', e.made); for (const at of came.values()) put('ativas', at);
    const open = d.reports.by('state', 'aberta'), done = d.reports.by('state', 'fechada').filter((r) => r.closed! >= start && r.mod), waits = done.map((r) => r.closed! - r.at), why = new Map<string, number>(); for (const r of d.reports.all()) if (r.at >= start) why.set(r.reason, (why.get(r.reason) ?? 0) + 1); const appeals = d.appeals.all().filter((a) => a.at >= start && a.state !== 'aberto');
    return {
      days: Array.from({ length: n }, (_, k) => (last - n + 1 + k) * DAY), metrics: METRICS.map((k) => { const all = rows[LINE[k]]!, now = all.slice(n), was = all.slice(0, n), sum = (l: number[]) => l.reduce((t, v) => t + v, 0); return { id: k, now, was, total: sum(now), before: sum(was) }; }), week,
      online: d.users.all().filter((u) => active(x, u) && x.env.online(u.id)).length, people: d.users.all().filter((u) => active(x, u)).length, groups: d.groups.all().filter((g) => !g.circle).length,
      queue: { open: open.length, free: open.filter((r) => !r.on).length, mine: open.filter((r) => r.on === x.me).length, grave: open.filter((r) => r.level === 3 || r.weight >= 60).length, up: open.filter((r) => r.up).length, oldest: open.length ? Math.min(...open.map((r) => r.at)) : null }, appeals: d.appeals.by('state', 'aberto').length, memorials: d.memorials.by('state', 'aberto').length,
      care: { decided: done.length, median: middle(waits), day: waits.length ? Math.round((waits.filter((w) => w <= DAY).length / waits.length) * 100) : null, answered: appeals.length, turned: appeals.filter((a) => a.state === 'aceite').length, reasons: [...why].map(([reason, k]) => ({ reason, n: k })).sort((a, b) => b.n - a.n) },
      brakes: [...d.site.all().filter((r) => r.id !== 'aviso' && (r.until ?? Infinity) > x.now && !(r.id==='contas'&&x.env.registrationClosedByConfig)).map((r) => ({ id: r.id as T.Brake, name: BRAKES[r.id as T.Brake], until: r.until })), ...(x.env.registrationClosedByConfig?[{id:'contas' as const,name:BRAKES.contas,until:undefined}]:[])], frozen: d.groups.all().filter((g) => g.frozen).length, log: staffAllowed(x,'auditRead') ? d.audit.all().sort((a, b) => b.at - a.at).slice(0, 6).map((a) => line(x, a)) : [],
    };
  }),

  // ---------- contas ----------
  getAccounts: read('mod', obj({ q: text(60), show: one(...shows), sort: one('novas', 'vistas', 'publicacoes'), take: int(1, 1000), skip: opt(int(0, 100000)) }), (x, i) => {
    team(x); if (i.show === 'menores') requireStaffCapability(x, 'minors'); const canSeeMinors = staffAllowed(x, 'minors'), f = fold(i.q.replace(/^@/, '')), all = x.db.users.all(), hit = all.filter((u) => SHOW[i.show](x, u) && (!f || fold(`${u.name} ${u.handle} ${u.id}`).includes(f))), posts = (u: T.UserRow) => x.db.posts.count('author', u.id);
    hit.sort((a, b) => (i.sort === 'vistas' ? b.seen - a.seen : i.sort === 'publicacoes' ? posts(b) - posts(a) : b.at - a.at));
    return { total: hit.length, counts: Object.fromEntries(shows.map((k) => [k, k === 'menores' && !canSeeMinors ? 0 : all.filter((u) => SHOW[k](x, u)).length])) as Record<keyof typeof SHOW, number>, items: hit.slice(i.skip ?? 0, (i.skip ?? 0) + i.take).map((u) => ({ person: person(x, u), role: u.role, status: state(x, u), until: u.until, at: u.at, seen: u.seen, minor: canSeeMinors && minor(x, u), posts: posts(u), open: x.db.reports.by('owner', u.id).filter((r) => r.state === 'aberta' && accountCaseVisible(x, r)).length })) };
  }),
  /** Tudo o que a equipa precisa para decidir com justiça, numa folha só. */
  getAccount: read('mod', obj({ who: id }), (x, i) => {
    team(x); const d = x.db, u = need(d.users.get(i.who) ?? d.users.by('handle', i.who.toLowerCase())[0], 'Esta conta já não existe.'), against = d.reports.by('owner', u.id).filter(r => accountCaseVisible(x, r)).sort((a, b) => b.at - a.at), made = d.reports.by('by', u.id).filter(r => accountCaseVisible(x, r)), files = d.media.by('owner', u.id);
    if (u.role !== 'pessoa' && u.id !== x.me && !boss(x)) ban('Só a administração consulta a ficha de outra pessoa da equipa.');
    return {
      person: person(x, u), role: u.role, status: state(x, u), until: u.until, at: u.at, seen: u.seen, minor: staffAllowed(x, 'minors') && minor(x, u), mine: u.id === x.me, can: u.id !== x.me && (u.role === 'pessoa' || boss(x)), memorial: !!u.memorial, canLiftSuspension: !!liftableSuspension(x, u),
      numbers: { publicacoes: d.posts.by('author', u.id).filter((p) => p.author === u.id && p.status === 'publicado').length, comentarios: d.comments.count('author', u.id), amigos: d.edges.count('from', `amigo:${u.id}`), comunidades: d.members.count('user', `membro:${u.id}`) }, files: { n: files.length, size: files.reduce((t, m) => t + m.size, 0) },
      signs: suspicion(x, u), cases: against.slice(0, 20).map((r) => ({ id: r.id, reason: r.reason, what: r.what, at: r.at, state: r.state, decision: r.decision, proof: r.what === 'mensagem' || r.reason === 'menores' || !staffAllowed(x,'casesRead') || r.owner===x.me || r.by===x.me ? 'Evidência reservada ao caso' : clip(r.proof, 140) })), made: { n: made.length, right: made.filter((r) => r.state === 'fechada' && r.decision !== 'nada').length, wrong: made.filter((r) => r.state === 'fechada' && r.decision === 'nada').length },
      notes: d.staffNotes.by('about', u.id).sort((a, b) => b.at - a.at).map((n) => ({ id: n.id, text: n.text, at: n.at, who: person(x, n.by), mine: n.by === x.me || boss(x) })), log: (staffAllowed(x,'auditRead') ? d.audit.all() : []).filter((a) => a.target === u.id).sort((a, b) => b.at - a.at).slice(0, 20).map((a) => line(x, a)), access: boss(x) ? x.env.access?.(u.id) : undefined,
    };
  }),
  /** Suspende sem esperar por uma denúncia. Fica um caso fechado, para a pessoa saber porquê e poder recorrer. */
  suspendAccount: write('mod', obj({ who: id, days: one('7', '30', 'sempre'), reason: one(...REASONS), why: text(500, 5) }), (x, i) => {
    team(x); if (i.reason === 'menores') requireStaffCapability(x, 'minors'); const u = reach(x, i.who); if (u.memorial) ban('Esta conta está em memória.'); if (u.status === 'desativada') ban('A conta está desativada. Cria um caso para a equipa avaliar.'); if (i.days === 'sempre') ban('O encerramento permanente exige um caso de moderação e revisão.'); if (shut(x, u)) throw new Fault('Esta conta já está suspensa.', 'conflito');
    const r = x.db.reports.put({ id: newId('rp'), by: 'sistema', target: u.id, what: 'pessoa', owner: u.id, reason: i.reason, note: i.why, proof: `@${u.handle}: ${u.name}`, at: x.now, weight: 0, state: 'fechada', decision: `suspender${i.days}`, decisionWhy: i.why, mod: x.me, closed: x.now, appliedUntil: x.now + Number(i.days) * DAY });
    x.db.users.patch(u.id, { status: 'suspensa', until: x.now + Number(i.days) * DAY }); const label = `Conta suspensa ${i.days} dias`;
    notify(as(x, 'sistema'), u.id, 'moderacao', { href: '/definicoes/casos', key: r.id, text: 'Há uma decisão da equipa. Consulta a fundamentação no teu historial.' }); audit(x, `${label} (${i.reason})`, u.id); told(x, u.id);
  }),
  /** Exporta apenas metadados operacionais. Nunca provas de mensagens, contactos ou notas internas. */
  exportAccountSummary: write('mod', obj({ who: id, why: text(300, 10) }), (x, i) => {
    admin(x); const u = reach(x, i.who), d = x.db;
    audit(x, `Exportou resumo administrativo de conta: ${i.why}`, u.id); changed(x, staffIds(x), 'mod');
    return { at: x.now, by: x.me, reason: i.why, account: { id: u.id, handle: u.handle, role: u.role, status: state(x, u), created: u.at }, cases: d.reports.by('owner', u.id).map((r) => ({ id: r.id, reason: r.reason, state: r.state, decision: r.decision, at: r.at, closed: r.closed })), investigations: d.accountReviews.by('user', u.id).map((r) => ({ id: r.id, kind: r.kind, state: r.state, at: r.at, updated: r.updated })) };
  }),
  /** Cria uma investigação na fila oficial de denúncias, sem executar uma sanção. */
  createAccountCase: write('mod', obj({ who: id, reason: one(...REASONS), why: text(500, 10) }), (x, i) => {
    team(x); if (i.reason === 'menores') requireStaffCapability(x, 'minors'); const u = reach(x, i.who);
    const old = x.db.reports.by('owner', u.id).find((r) => r.what === 'pessoa' && r.reason === i.reason && r.state === 'aberta'); if (old) return { id: old.id, created: false };
    const r = x.db.reports.put({ id: newId('rp'), by: 'sistema', target: u.id, what: 'pessoa', owner: u.id, reason: i.reason, note: i.why, proof: `@${u.handle}: ${u.name}`, at: x.now, weight: ['menores', 'autolesao', 'violencia'].includes(i.reason) ? 80 : 30, state: 'aberta' });
    audit(x, `Abriu caso de conta (${i.reason})`, u.id); told(x); return { id: r.id, created: true };
  }),
  warnAccount: write('mod', obj({ who: id, reason: one(...REASONS), why: text(500, 10) }), (x, i) => {
    team(x); if (i.reason === 'menores') requireStaffCapability(x, 'minors'); const u = reach(x, i.who); if (!active(x, u) || u.memorial) ban('A conta não está disponível.');
    const old = x.db.reports.by('owner', u.id).find((r) => r.what === 'pessoa' && r.reason === i.reason && r.note === i.why && r.decision === 'avisar' && r.closed! > x.now - DAY); if (old) return { id: old.id, created: false };
    const r = x.db.reports.put({ id: newId('rp'), by: 'sistema', target: u.id, what: 'pessoa', owner: u.id, reason: i.reason, note: i.why, proof: `@${u.handle}: ${u.name}`, at: x.now, weight: 0, state: 'fechada', decision: 'avisar', decisionWhy: i.why, mod: x.me, closed: x.now });
    notify(as(x, 'sistema'), u.id, 'moderacao', { href: '/definicoes/casos', key: r.id, text: 'Há uma decisão da equipa. Consulta a fundamentação no teu historial.' }); audit(x, `Aviso de conta (${i.reason})`, u.id); told(x, u.id); return { id: r.id, created: true };
  }),
  staffNote: write('mod', obj({ who: id, text: text(600, 3) }), (x, i) => { team(x); const u = reach(x, i.who); x.db.staffNotes.put({ id: newId('sn'), about: u.id, by: x.me, text: i.text, at: x.now }); audit(x, 'Escreveu uma nota interna', u.id); changed(x, staffIds(x), 'mod'); }),
  dropStaffNote: write('mod', obj({ id }), (x, i) => { team(x); const n = need(x.db.staffNotes.get(i.id)); reach(x, n.about); if (n.by !== x.me && !boss(x)) ban('Só quem escreveu a nota a pode apagar.'); x.db.staffNotes.del(n.id); audit(x, 'Apagou uma nota interna', n.about); changed(x, staffIds(x), 'mod'); }),
  /** Fecha a conta em todos os aparelhos, por exemplo se alguém entrou nela sem autorização. */
  endSessions: write('mod', obj({ who: id }), (x, i) => { admin(x); const u = reach(x, i.who); if (!x.env.signOut) throw new Fault('Aqui não dá para terminar sessões.'); const n = x.env.signOut(u.id); audit(x, `Terminou ${n} ${n === 1 ? 'sessão' : 'sessões'}`, u.id); notify(as(x, 'sistema'), u.id, 'moderacao', { href: '/definicoes/seguranca', key: `sessoes:${x.now}`, text: 'Terminámos as tuas sessões por segurança. Confirma a tua palavra-passe e a verificação em dois passos.' }); told(x); return { n }; }),

  // ---------- comunidades ----------
  /** Os círculos de amigos ficam de fora: são um espaço só deles. */
  getClubs: read('mod', obj({ q: text(60), show: one('todas', 'pausa', 'denunciadas', 'paradas'), take: int(1, 1000) }), (x, i) => {
    team(x); const d = x.db, f = fold(i.q), rows = d.groups.all().filter((g) => !g.circle && (!f || fold(`${g.name} ${g.topic}`).includes(f))).map((g) => { const posts = d.posts.by('group', g.id).filter((p) => p.status === 'publicado'), ids = new Set(posts.map((p) => p.id)), owner = d.members.by('group', `membro:${g.id}`).find((m) => m.role === 'dono')?.user; return { id: g.id, name: g.name, tone: g.tone, ...(g.photo && { photo: g.photo }), topic: g.topic, privacy: g.privacy, members: g.crowd + d.members.count('group', `membro:${g.id}`), at: g.at, month: posts.filter((p) => p.at > x.now - 30 * DAY).length, last: posts.length ? Math.max(...posts.map((p) => p.at)) : null, owner: owner ? person(x, owner) : undefined, gone: !owner || !active(x, d.users.get(owner)), open: d.reports.by('state', 'aberta').filter((r) => r.target === g.id || ids.has(r.target) || ids.has(d.comments.get(r.target)?.post ?? '')).length, frozen: g.frozen && { ...g.frozen, by: person(x, g.frozen.by) } }; });
    const is = { todas: () => true, pausa: (g: (typeof rows)[number]) => !!g.frozen, denunciadas: (g: (typeof rows)[number]) => g.open > 0, paradas: (g: (typeof rows)[number]) => !g.month }, hit = rows.filter(is[i.show]).sort((a, b) => Number(!!b.frozen) - Number(!!a.frozen) || b.open - a.open || b.month - a.month || b.members - a.members);
    return { total: hit.length, counts: { todas: rows.length, pausa: rows.filter(is.pausa).length, denunciadas: rows.filter(is.denunciadas).length, paradas: rows.filter(is.paradas).length }, items: hit.slice(0, i.take) };
  }),
  /** Em pausa, lê-se tudo e não se escreve nada. Não se apaga nada e volta ao que era com um toque. */
  freezeGroup: write('mod', obj({ id, on: bool, why: text(300) }), (x, i) => { team(x); const g = need(x.db.groups.get(i.id), 'Esta comunidade já não existe.'); if (i.on && i.why.length < 5) throw new Fault('Explica porquê a quem lá está.'); if (i.on ? g.frozen && !g.frozen.own : !g.frozen) return; x.db.groups.patch(g.id, { frozen: i.on ? { at: x.now, by: x.me, why: i.why } : undefined }); const members = x.db.members.by('group', `membro:${g.id}`); for (const m of members) if (m.role === 'dono') notify(as(x, 'sistema'), m.user, 'moderacao', { href: `/grupos/${g.id}`, key: `pausa:${g.id}`, name: g.name, text: i.on ? `A comunidade está em pausa. ${i.why}` : 'A comunidade já não está em pausa.' }); audit(x, i.on ? `Comunidade em pausa: ${i.why}` : 'Comunidade reaberta', g.id); changed(x, members.map((m) => m.user), 'groups'); changed(x, staffIds(x), 'mod', 'groups'); }),

  // ---------- equipa ----------
  getTeam: read('mod', none, (x) => {
    team(x); const d = x.db, month = x.now - 30 * DAY, open = d.reports.by('state', 'aberta'), done = d.reports.by('state', 'fechada').filter((r) => r.mod && r.closed! > month);
    return d.users.all().filter((u) => u.role !== 'pessoa').map((u) => { const mine = done.filter((r) => r.mod === u.id), back = d.appeals.all().filter((a) => a.state === 'aceite' && a.at > month && d.reports.get(a.report)?.mod === u.id).length; return { person: person(x, u), role: u.role, seen: u.seen, me: u.id === x.me, open: open.filter((r) => r.on === u.id).length, decided: mine.length, median: middle(mine.map((r) => r.closed! - r.at)), back, access: boss(x) ? x.env.access?.(u.id) : undefined }; }).sort((a, b) => Number(b.role === 'admin') - Number(a.role === 'admin') || b.decided - a.decided);
  }),
  getLog: read('mod', obj({ q: text(80), who: opt(id), days: opt(int(1, 3650)), take: int(1, 5000) }), (x, i) => { team(x); const f = fold(i.q), all = x.db.audit.all(), hit = all.filter((a) => (!i.who || a.who === i.who) && (!i.days || a.at > x.now - i.days * DAY)).sort((a, b) => b.at - a.at).map((a) => line(x, a)).filter((l) => !f || fold(`${l.what} ${l.who.name} ${l.on?.name ?? ''}`).includes(f)); return { total: hit.length, items: hit.slice(0, i.take), by: [...new Set(all.map((a) => a.who))].map((w) => ({ id: w, name: person(x, w).name })) }; }),

  // ---------- a rede inteira ----------
  getSite: read('mod', none, (x) => { team(x); const show = (r: T.SiteRow | undefined) => r && (r.until ?? Infinity) > x.now ? { text: r.text, href: r.href, until: r.until, at: r.at, by: person(x, r.by) } : undefined; return { notice: show(x.db.site.get('aviso')), brakes: (Object.keys(BRAKES) as T.Brake[]).map((k) => ({ id: k, name: BRAKES[k], on: show(x.db.site.get(k)), ...(k==='contas'&&x.env.registrationClosedByConfig&&{forced:true as const}) })), people: x.db.users.all().filter((u) => active(x, u)).length }; }),
  setNotice: write('mod', obj({ text: text(200), href: opt(text(200)), hours: opt(int(1, 720)) }), (x, i) => { admin(x); if (i.href && !/^\/(?!\/)/.test(i.href)) throw new Fault('A ligação tem de ser de uma página do Lusorae e começar por /.'); if (i.text && i.text.length < 5) throw new Fault('Escreve o que queres dizer a toda a gente.'); if (i.text) x.db.site.put({ id: 'aviso', text: i.text, by: x.me, at: x.now, ...(i.href && { href: i.href }), ...(i.hours && { until: x.now + i.hours * HOUR }) }); else x.db.site.del('aviso'); audit(x, i.text ? `Aviso a toda a gente: ${i.text}` : 'Tirou o aviso geral', 'aviso'); changed(x, x.db.users.all().map((u) => u.id), 'me'); changed(x, staffIds(x), 'mod'); }),
  setBrake: write('mod', obj({ id: one('contas', 'publicar', 'ficheiros', 'diretos'), on: bool, why: text(200), hours: opt(int(1, 720)) }), (x, i) => { admin(x); if (i.id==='contas'&&!i.on&&x.env.registrationClosedByConfig)ban('As inscrições estão fechadas pela configuração de arranque.'); if (i.on && i.why.length < 5) throw new Fault('Explica porquê: é o que as pessoas vão ler.'); if (i.on) x.db.site.put({ id: i.id, text: i.why, by: x.me, at: x.now, ...(i.hours && { until: x.now + i.hours * HOUR }) }); else x.db.site.del(i.id); audit(x, `${BRAKES[i.id]}: ${i.on ? `em pausa. ${i.why}` : 'voltou ao normal'}`, i.id); changed(x, x.db.users.all().map((u) => u.id), 'me'); changed(x, staffIds(x), 'mod'); }),
  /** Como está a máquina: números, nunca conteúdo, moradas ou chaves. */
  getSystem: read('mod', none, (x) => {
    team(x); const d = x.db, kinds = new Map<string, { n: number; size: number }>(); for (const m of d.media.all()) { const k = kinds.get(m.kind) ?? { n: 0, size: 0 }; kinds.set(m.kind, { n: k.n + 1, size: k.size + m.size }); }
    return { now: x.now, machine: x.env.status?.(), files: [...kinds].map(([kind, k]) => ({ kind, ...k })).sort((a, b) => b.size - a.size), tables: Object.values(d).map((t) => ({ name: t.name, n: t.size })).filter((t) => t.n).sort((a, b) => b.n - a.n), waiting: { posts: d.posts.by('status', 'agendado').length, messages: d.messages.by('due', 'sim').length, notices: d.notices.by('later', 'sim').length, late: d.posts.by('status', 'agendado').filter((p) => p.at < x.now - 2 * 6e4).length + d.messages.by('due', 'sim').filter((m) => m.due! < x.now - 2 * 6e4).length } };
  }),
};
