import {REVIEW_BASE,REVIEW_RESERVED} from './reviewPrefix';
import {reportDecisionEmail} from './emailTemplates';
// Segurança: denúncias, deteção automática, decisões humanas, recursos e contexto da comunidade.
import { staffAllowed, requireStaffCapability, eligibleCaseAssignee, currentCaseAssignee, caseParty } from './staffAccess';
import { deadlineFor } from './adminConfig';
import { ownerOf, active, ban, blocked, changed, friends, has, isStaff, limit, memberOf, minor, need, notify, person, read, audit, as, seesPost, seesStory, write, type Ctx } from './ctx';
import { seesEvent } from './events';
import { seat, gist, chatBlockSince } from './chats';
import { tombstone } from './messagePrivacy';
import { canEnter, endRoom } from './rooms';
import { erasePost } from './people';
import { showComment, WEIGHTS } from './posts';
import { bool, Fault, id, int, none, obj, one, opt, text, url } from './schema';
import { jaVedada, naDuvida, veda } from './porteiro';
import { flags, HURTS } from './palavras';
import { reader } from './stories';
import { DAY, day, fold, HOUR, links, newId } from './text';
import type * as T from './types';

export const REASONS = ['spam', 'burla', 'odio', 'assedio', 'violencia', 'nudez', 'menores', 'autolesao', 'desinformacao', 'identidade', 'direitos', 'moderacao', 'outro'] as const;
const WEIGHT: Record<string, number> = { menores: 100, autolesao: 80, violencia: 60, burla: 40, odio: 40, assedio: 40, nudez: 30, identidade: 25, direitos: 20, moderacao: 30, desinformacao: 15, spam: 10, outro: 10 };
type What = T.ReportRow['what'];
function find(x: Ctx, what: What, target: string): { owner: string; proof: string } | undefined {
  const d = x.db; if (what === 'publicacao') { const p = d.posts.get(target); return p && { owner: ownerOf(p), proof: p.text || p.words?.lines.join(' / ') || (p.media.length ? 'Fotografia ou vídeo' : '') }; } if (what === 'comentario') { const c = d.comments.get(target); return c && { owner: ownerOf(c), proof: c.text }; } if (what === 'pessoa') { const u = d.users.get(target); return u && { owner: u.id, proof: `@${u.handle}: ${u.name}. ${u.bio}` }; }
  if (what === 'mensagem') { const m = d.messages.get(target); return m && { owner: m.from, proof: m.kind === 'cifrada' || m.once ? 'Mensagem protegida — só o relato de quem denunciou' : gist(m) }; } if (what === 'historia') { const s = d.stories.get(target); return s && { owner: s.author, proof: s.text || 'Fotografia ou vídeo' }; } if (what === 'grupo') { const g = d.groups.get(target); return g && { owner: d.members.by('group', `membro:${g.id}`).find((m) => m.role === 'dono')?.user ?? '', proof: `${g.name}. ${g.about}` }; } if (what === 'canal') { const c = d.chats.get(target); return c?.group ? { owner: d.members.by('group', `membro:${c.group}`).find((m) => m.role === 'dono')?.user ?? '', proof: `#${c.name} em ${d.groups.get(c.group)?.name}. ${c.about ?? ''}` } : undefined; } if (what === 'evento') { const e = d.events.get(target); return e && { owner: e.host, proof: `${e.name}. ${e.about}` }; }
  if (what === 'sala') { const r = d.rooms.get(target); return r && { owner: r.host, proof: r.title }; }
  return undefined;
}
/** Um identificador não autoriza acesso a conteúdo privado ou a uma conversa alheia. */
function reportable(x: Ctx, what: What, target: string): boolean {
  const d = x.db, group = (g: T.GroupRow | undefined) => !!g && (g.privacy === 'publico' || !!memberOf(x, g.id));
  const post = (p: T.PostRow | undefined) => !!p && p.status === 'publicado' && p.at <= x.now && (!p.group || group(d.groups.get(p.group))) && seesPost(x, p);
  if (what === 'publicacao') return post(d.posts.get(target));
  if (what === 'comentario') {
    const c=d.comments.get(target), p=c&&d.posts.get(c.post); if(!c||!p||!post(p))return false;
    // A reply in an invisible branch is not shown in the thread. Respect
    // restrictions and blocks, but allow the post owner to report a comment
    // they already hid (it remains visible to them). Fail closed on cycles.
    const seen=new Set<string>(); let current:T.CommentRow|undefined=c;
    while(current){
      if(current.post!==p.id||seen.has(current.id)||!showComment(x,p,current))return false;
      seen.add(current.id); current=current.parent?d.comments.get(current.parent):undefined;
    }
    return true;
  }
  if (what === 'pessoa') return !!d.users.get(target);
  if (what === 'historia') { const a = d.stories.get(target); return !!a && !a.removed && a.until > x.now && seesStory(x, a); }
  if (what === 'grupo') return group(d.groups.get(target));
  if (what === 'evento') { const e = d.events.get(target); return !!e && !e.cancelled && (!e.group || group(d.groups.get(e.group))) && seesEvent(x, e); }
  if (what === 'canal') { const c = d.chats.get(target); return !!c?.group && !!seat(x, c); }
  if (what === 'mensagem') { const m = d.messages.get(target), c = m && d.chats.get(m.chat), member = c && seat(x, c); const since=m&&chatBlockSince(x,x.me,m.from);return !!m && !!member && !m.deleted && !m.hiddenFor.includes(x.me) && !m.due && (!m.until || m.until > x.now) && m.at >= member.at && (since===undefined||m.at<since); }
  if (what === 'sala') { const r = d.rooms.get(target); return !!r && !r.ended && (r.kind === 'direto' || r.kind === 'sala') && canEnter(x,r) && d.roomMembers.has(`${r.id}:${x.me}`); }
  return false;
}
const WHATS = ['publicacao', 'comentario', 'pessoa', 'mensagem', 'historia', 'grupo', 'evento', 'canal', 'sala'] as const;
const PHASES = ['triagem', 'investigacao', 'informacao', 'revisao'] as const;
const dueFor = (at: number, weight: number) => at + (weight >= 80 ? HOUR : weight >= 40 ? 6 * HOUR : DAY);
const casePhase = (r: T.ReportRow) => r.state === 'fechada' ? 'resolvido' : r.phase ?? (r.again ? 'revisao' : r.on ? 'investigacao' : 'triagem');
const caseDue = (r: T.ReportRow) => r.due ?? dueFor(r.at, r.level === 3 ? 80 : r.weight);

/** Vozes diferentes: amigos que denunciam a mesma coisa na mesma hora contam como uma só. Juntar gente não faz uma denúncia mais certa. */
const voices = (x: Ctx, l: { by: string; at: number }[]) => { const out: { by: string; at: number }[][] = []; for (const r of [...l].sort((a, b) => a.at - b.at)) { const same = out.find((g) => g.some((k) => Math.abs(k.at - r.at) < HOUR && friends(x, k.by, r.by))); if (same) same.push(r); else out.push([r]); } return out.length; };
// Uma decisão sem medida não prova má-fé. Não penalizar a próxima denúncia
// nem usar volume de denúncias como prova de fraude ou culpa.
const urgentCase=(r:T.ReportRow)=>r.level===3||['menores','autolesao','violencia'].includes(r.reason);
const queueWeight=(r:T.ReportRow)=>Math.max(WEIGHT[r.reason]??10, Math.min(r.weight,(WEIGHT[r.reason]??10)+45));
const compareOpen=(x:Ctx,a:T.ReportRow,b:T.ReportRow)=>Number(urgentCase(b))-Number(urgentCase(a))
  ||Number(!!x.env.trustedReporters?.has(b.by))-Number(!!x.env.trustedReporters?.has(a.by))
  ||caseDue(a)-caseDue(b)||queueWeight(b)-queueWeight(a)||a.at-b.at;
const file = (x: Ctx, r: Omit<T.ReportRow, 'id' | 'at' | 'state' | 'weight'>) => { const open = x.db.reports.by('target', r.target).filter((k) => k.state === 'aberta' && k.what === r.what && k.reason === r.reason); if (r.auto && open.some((k) => k.auto && k.reason === r.reason)) return; x.db.reports.put({ ...r, id: newId('rp'), at: x.now, state: 'aberta', phase: 'triagem', due: x.now + deadlineFor(x, WEIGHT[r.reason] ?? 10), weight: (x.env.trustedReporters?.has(r.by)?1000:0) + (WEIGHT[r.reason] ?? 10) + Math.min(45, (voices(x, [...open, { by: r.by, at: x.now }]) - 1) * 15) }); for (const u of x.db.users.all()) if (u.role !== 'pessoa') changed(x, [u.id], 'mod'); };
/** Vários contra um: três comentários que parecem ataques, de duas pessoas ou mais, no mesmo dia e às publicações da mesma pessoa. Os casos passam à frente e quem os recebe fica a saber o que pode fazer. */
function crowd(x: Ctx, target: string) {
  const on = (id: string) => { const c = x.db.comments.get(id); const p = c && x.db.posts.get(c.post); return p && ownerOf(p); }, hit = on(target); if (!hit) return;
  const l = x.db.reports.all().filter((r) => r.auto && r.what === 'comentario' && HURTS.includes(r.reason) && r.at > x.now - DAY && r.owner !== hit && on(r.target) === hit); if (new Set(l.map((r) => r.target)).size < 3) return;
  const repeat=l.filter(r=>r.owner===(x.db.comments.has(target)?ownerOf(x.db.comments.get(target)!):undefined));
  if(new Set(repeat.map(r=>r.target)).size>=3) {
    for(const r of repeat) if(r.state==='aberta' && !r.note.includes('Possível perseguição')) x.db.reports.patch(r.id,{weight:Math.max(85,r.weight),due:Math.min(r.due??Infinity,x.now+HOUR),note:'Possível perseguição. '+r.note});
    return;
  }
  if(new Set(l.map(r=>r.owner)).size<2)return;
  for (const r of l) if (r.state === 'aberta' && r.weight < 70) x.db.reports.patch(r.id, { weight: 70, due: Math.min(r.due ?? Infinity, x.now + deadlineFor(x, 70)), note: `${r.note}. Várias pessoas contra a mesma, no mesmo dia` });
  if (!x.db.notices.by('user', hit).some((n) => n.kind === 'escudo' && n.at > x.now - 7 * DAY)) notify(as(x, 'sistema'), hit, 'escudo', { href: '/ajuda#bullying', key: `escudo:${x.now}`, text: 'Se não estás à vontade com o que te têm escrito, vê o que podes fazer já.' });
}
/** Deteção automática. Nunca apaga sozinha: põe na fila para uma pessoa decidir. */
export function screen(x: Ctx, target: string, what: 'publicacao' | 'comentario' | 'historia', owner: string, t: string, /** O que também se lê: cartões, opções de uma sondagem. */ more: string[] = []) {
  // A deteção lê o que foi mesmo escrito, antes de se trocarem palavras.
  for (const [now, was] of x.dito ?? []) { t = t.replace(now, () => was); more = more.map((k) => (k === now ? was : k)); }
  const f = fold(t), found = flags([t, ...more].filter(Boolean).join('\n')), all = [t, ...more].filter(Boolean).join('\n'), put = (reason: string, note: string) => file(x, { by: 'sistema', target, what, owner, reason, note, proof: all.slice(0, 600), auto: true }); for (const k of found) put(k.reason, k.note); if (what === 'comentario' && found.some((k) => HURTS.includes(k.reason))) crowd(x, target);
  if (links(t).length > 4) put('spam', 'Muitas ligações na mesma publicação'); const root = x.db.posts.get(target)?.mirror, same = f.length > 25 ? [...x.db.posts.by('author', owner), ...x.db.posts.by('veil', owner), ...x.db.comments.by('author', owner), ...x.db.comments.by('veil', owner)]/* A mesma publicação feita de uma vez em várias comunidades é uma só. */.filter((p) => p.id !== target && !(root && (p.id === root || ('mirror' in p && p.mirror === root))) && p.at > x.now - HOUR && fold(p.text) === f).length : 0; if (same >= 2) put('spam', `O mesmo texto ${same + 1} vezes numa hora`);
}
/** Uma imagem que uma pessoa tem de ver: o computador ficou na dúvida, ou não a conseguiu abrir. */
export const porVer = (x: Ctx, what: What, target: string, note: string, reason: T.ReportRow['reason'] = 'nudez', said?: string) => { const f = find(x, what, target); if (f) file(x, { by: 'sistema', target, what, owner: f.owner, reason, note, proof: (said ?? f.proof).slice(0, 600), auto: true }); };
/** À vista de outras pessoas. O que só está numa conversa privada não se vê. */
const naMontra = (x: Ctx, id: string) => { const d = x.db; return d.posts.by('media', id).length + d.comments.by('media', id).length + d.users.by('media', id).length + d.groups.by('media', id).length + d.events.by('media', id).length + d.albums.by('media', id).length + d.stories.by('media', id).length > 0; };
/** O próximo ficheiro antigo por ver, publicado antes de haver verificação. */
export const porRever = (x: Ctx, done: Set<string>) => x.db.media.all().find((m) => m.nu === undefined && !done.has(m.id) && (m.kind === 'foto' || m.kind === 'video') && !x.db.users.get(m.owner)?.demo && naMontra(x, m.id));
/** O que já cá estava não se apaga sozinho: tapa-se, se for uma publicação, e uma pessoa decide. */
export function reveAntigo(x: Ctx, id: string) {
  const m = x.db.media.get(id); if (!m || !(naDuvida(x, id) || jaVedada(x, m.marcas))) return; const note = 'Já estava publicado e pode ter nudez ou conteúdo sexual'; let found = false;
  for (const p of x.db.posts.by('media', id)) if (p.status === 'publicado') { found = true; x.db.posts.patch(p.id, { sensitive: true }); porVer(x, 'publicacao', p.id, note); }
  for (const c of x.db.comments.by('media', id)) if (!c.hidden) { found = true; porVer(x, 'comentario', c.id, note); } for (const s of x.db.stories.by('media', id)) if (!s.removed && s.until > x.now) { found = true; porVer(x, 'historia', s.id, note); }
  if (!found) porVer(x, 'pessoa', m.owner, note);
}
/** As fotografias e os vídeos daquilo que foi denunciado. */
const filesOf = (x: Ctx, r: T.ReportRow) => (r.what === 'publicacao' ? x.db.posts.get(r.target)?.media.map((m) => m.id) : r.what === 'comentario' ? [x.db.comments.get(r.target)?.media?.id] : r.what === 'historia' ? [x.db.stories.get(r.target)?.media?.id] : [])?.filter((k): k is string => !!k) ?? [];
const VEDA = ['nudez', 'menores'];
reader.story = (x, s) => screen(x, s.id, 'historia', s.author, s.text, s.stickers.flatMap((k) => [k.text, ...(k.options ?? [])]));
/** Sinais de conta falsa, cada um com a sua razão. */
export function suspicion(x: Ctx, u: T.UserRow) {
  if (u.demo) return { score: 0, why: [] as string[] }; const why: string[] = []; let score = 0; const add = (n: number, w: string) => { score += n; why.push(w); }, asked = x.db.edges.by('from', `pedido:${u.id}`).length, fr = x.db.edges.count('from', `amigo:${u.id}`), young = x.now - u.at < 3 * DAY, posts = x.db.posts.by('author', u.id);
  if (young && asked > 15) add(35, `${asked} pedidos de amizade por aceitar em poucos dias`); if (fr === 0 && posts.length > 15) add(20, 'Muitas publicações e nenhum amigo'); const texts = posts.map((p) => fold(p.text)).filter((t) => t.length > 25); if (texts.length > 3 && new Set(texts).size < texts.length / 2) add(30, 'Repete o mesmo texto'); if (posts.length > 3 && posts.filter((p) => links(p.text).length).length > posts.length * 0.8) add(20, 'Quase tudo o que publica são ligações');
  const twin = x.db.users.all().find((o) => o.id !== u.id && o.verified && fold(o.name) === fold(u.name)); if (twin && !u.verified) add(45, `Tem o mesmo nome que a conta verificada @${twin.handle}`); return { score, why };
}
// ---------- denúncias de quem não tem conta ----------
const PLACES: Record<string, What> = { p: 'publicacao', perfil: 'pessoa', grupos: 'grupo', eventos: 'evento' };
/** De uma ligação copiada do sítio para aquilo que ela mostra. */
export function fromLink(x: Ctx, link: string, origin: string): { what: What; target: string } {
  const lost = () => new Fault('Esta ligação não leva a uma publicação, perfil, comunidade ou encontro que exista aqui. Abre o conteúdo, copia a ligação e cola-a.');
  let u: URL; try { u = new URL(/^[\w.-]+\.[a-z]{2,}(:\d+)?\//i.test(link) ? `https://${link}` : link, origin); } catch { throw lost(); } if (u.host !== new URL(origin).host) throw lost();
  const reserved=(p:string)=>p===REVIEW_RESERVED.slice(0,-1)||p.startsWith(REVIEW_RESERVED);
  let decoded=u.pathname;try{decoded=decodeURIComponent(u.pathname);}catch{/* o formato original continua a ser validado */}
  const review=x.env.reviewPrefix===true;
  if(review){if(u.protocol!=='https:'||u.username||u.password||!u.pathname.startsWith(REVIEW_BASE)||!decoded.startsWith(REVIEW_BASE))throw lost();}
  else if(reserved(u.pathname)||reserved(decoded))throw lost();
  const route=review?u.pathname.slice(REVIEW_BASE.length-1):u.pathname;
  const pattern=review?/^\/(p|perfil|grupos|eventos)\/([\w.:~-]{1,160})\/?$/:/(?:^|\/)(p|perfil|grupos|eventos)\/([\w.:~-]{1,160})/;
  const [,kind,key]=pattern.exec(route)??[],what=PLACES[kind??''];if(!what||!key)throw lost();
  const target = what === 'pessoa' ? (x.db.users.by('handle', key.toLowerCase())[0] ?? x.db.users.get(key))?.id : key; if (!target || !find(x, what, target) || !reportable(as(x, ''), what, target)) throw lost(); return { what, target };
}
/** Regista a denúncia. Quem avisa de abuso de menores pode ficar anónimo; nos outros casos é preciso saber a quem responder. */
export function openReport(x: Ctx, i: { link: string; reason: string; note: string; name?: string | undefined; email?: string | undefined; origin: string; code: string }) {
  if (i.reason !== 'menores' && (!i.name || !i.email)) throw new Fault('Escreve o teu nome e o teu email, para te podermos responder.'); const { what, target } = fromLink(x, i.link, i.origin), f = find(x, what, target)!;
  file(x, { by: 'fora', target, what, owner: f.owner, reason: i.reason, note: i.note, proof: f.proof.slice(0, 600), outside: { code: i.code, ...(i.name && { name: i.name }), ...(i.email && { email: i.email }) } });
}
/** O que quem denunciou sem conta pode saber: em que pé está. Nunca de quem é nem o que foi dito à outra pessoa. */
const byCode = (x: Ctx, code: string) => need(x.db.reports.by('by', 'fora').find((k) => k.outside?.code === code), 'Não encontrámos nenhuma denúncia com este código. Vê se o escreveste bem.');
/** Uma nova informação não cria outro caso, não repete o mesmo relato e não interrompe uma revisão independente. */
function appendReporterContext(x:Ctx,r:T.ReportRow,said:string){
  if(!said.trim()||said===r.note||r.talk?.some(k=>k.by==='pessoa'&&k.text===said))return;
  x.db.reports.patch(r.id,{phase:r.phase==='revisao'||r.again?'revisao':'investigacao',talk:[...r.talk??[],{at:x.now,by:'pessoa' as const,text:said}].slice(-20)});
  const readers=x.db.users.all().filter(u=>active(x,u)&&!u.memorial&&u.role!=='pessoa'&&staffAllowed(as(x,u.id),'casesRead')&&canReadCase(as(x,u.id),r)).map(u=>u.id);
  changed(x,[...readers,...(x.db.users.has(r.by)?[r.by]:[])],'mod');
}
/** Quem denunciou sem conta também pode juntar o que faltou, com o mesmo código. */
export function addOutside(x: Ctx, code: string, said: string) { const r = byCode(x, code); if (r.state !== 'aberta') ban('Esta denúncia já foi decidida.'); appendReporterContext(x,r,said); }
/** Reclamação autenticada pelo código de alta entropia da denúncia; nunca por ID de caso. */
export function appealOutside(x: Ctx, code: string, said: string) {
  const r = byCode(x, code);
  if (r.state !== 'fechada' || r.decision !== 'nada') ban('Não há decisão sem medida para recorrer.');
  if (x.db.appeals.by('report', r.id).some(a => a.user === 'fora')) ban('Já recorreste desta decisão.');
  x.db.appeals.put({ id: newId('ap'), user:'fora', report:r.id, text:said, at:x.now, state:'aberto' });
  tellStaff(x);
}
// Uma nota de quem denuncia nunca é a fundamentação de uma decisão da equipa. Não inventar motivos retroativos.
const lifted = (r: T.ReportRow) => r.decision === 'nada' && !!r.log?.some(k => k.what === 'Suspensão levantada por revisão independente');
const reversed = (r: T.ReportRow) => r.decision === 'nada' && !!r.log?.some(k => k.what === 'Decisão anterior anulada' || k.what.startsWith('Restaurou: ') || k.what.startsWith('Recurso aceite: '));
const LEGACY_REVERSAL = 'A medida anterior foi anulada. Consulta o historial e as vias de apoio e recurso disponíveis.';

const decisionExplanation = (r: T.ReportRow) => {
  if (reversed(r) && !r.log?.some(k => k.what === 'Decisão anterior anulada')) return LEGACY_REVERSAL;
  if (r.decisionWhy?.trim()) return r.decisionWhy;
  // As duas operações administrativas diretas antigas só gravavam a explicação pública na nota.
  if (r.by === 'sistema' && !r.auto && r.weight === 0 && r.what === 'pessoa' && r.target === r.owner && r.mod && r.closed !== undefined && ['avisar', 'suspender7', 'suspender30'].includes(r.decision ?? '') && r.note.trim()) return r.note;
  return 'A decisão anterior não tem uma fundamentação registada. Consulta as vias de apoio e recurso disponíveis.';
};
export const outsideState = (x: Ctx, code: string) => { const r = byCode(x, code), a=x.db.appeals.by('report',r.id).find(a=>a.user==='fora'); return { at: r.at, reason: r.reason, state: r.state, acted: r.state === 'fechada' && r.decision !== 'nada', ...(r.closed && { closed: r.closed }), ...(r.state === 'fechada' && r.decision === 'nada' && { why:decisionExplanation(r) }), ...(a && { appeal:{ state:a.state, answer:a.answer } }) }; };
/** Minimizar contactos separadamente; nunca apagar uma decisão ainda em contestação. */
export function forgetReports(x: Ctx) {
 const d=x.db, groups=new Map<string,{pending:boolean,last:number}>();
 for(const r of d.reports.all()){
  const key=r.actionCase??r.id, g=groups.get(key)??{pending:false,last:0}, appeals=d.appeals.by('report',r.id);
  g.pending ||= r.state!=='fechada'||r.closed===undefined||appeals.some(a=>a.state==='aberto');
  g.last=Math.max(g.last,r.closed??0,...appeals.map(a=>a.at),...(r.log??[]).filter(l=>l.what==='Recurso respondido'||l.what==='Decisão anterior anulada').map(l=>l.at));groups.set(key,g);
 }
 for(const r of d.reports.by('state','fechada')){
  const g=groups.get(r.actionCase??r.id)!;
  if(!g.pending&&x.now-g.last>730*DAY){d.appeals.by('report',r.id).forEach(a=>d.appeals.del(a.id));d.reports.del(r.id);continue;}
  if(r.closed!==undefined&&x.now-r.closed>182*DAY&&(r.outside?.name||r.outside?.email))d.reports.patch(r.id,{outside:{code:r.outside.code}});
 }
}

const staff = (x: Ctx) => { if (!isStaff(x) || !active(x, x.db.users.get(x.me))) ban('Só a equipa de moderação vê isto.'); };
const boss = (x: Ctx) => x.db.users.get(x.me)?.role === 'admin';
const independent = (x: Ctx, r: T.ReportRow, reviewer?: string) => {
  if(r.reason==='menores') requireStaffCapability(x,'minors');
  if (caseParty(x, r, x.me)) ban('Não podes decidir um caso em que és parte.');
  if ((r.up || x.db.users.get(r.owner)?.role !== 'pessoa' && !!x.db.users.get(r.owner)) && !boss(x)) ban('Só a administração decide este caso.');
  // The original decision-maker must not review their own decision, even if
  // nobody else is currently available. Keep the case pending for staffing.
  if (reviewer === x.me) ban('A segunda revisão é de outra pessoa da equipa.');
};
// Uma suspensão só pode ser levantada pelo atalho quando a medida atual está inequivocamente identificada.
const finiteSuspension = (r: T.ReportRow) => r.decision === 'suspender7' || r.decision === 'suspender30';
const legacyDirect = (r: T.ReportRow) => r.by === 'sistema' && !r.auto && r.weight === 0 && r.what === 'pessoa' && r.target === r.owner;
const suspensionEnd = (r: T.ReportRow) => r.appliedUntil ?? (finiteSuspension(r) && legacyDirect(r) && r.closed !== undefined ? r.closed + (r.decision === 'suspender7' ? 7 : 30) * DAY : undefined);
export function liftableSuspension(x: Ctx, u: T.UserRow): T.ReportRow | undefined {
  if (!staffAllowed(x, 'accountsWrite') || !staffAllowed(x, 'casesWrite') || u.id === x.me || u.memorial || u.status !== 'suspensa' || u.until === undefined || !Number.isFinite(u.until) || u.until <= x.now) return;
  if (u.role !== 'pessoa' && !boss(x)) return;
  const roots = x.db.reports.by('owner', u.id).filter(r => r.state === 'fechada' && !r.actionCase && (finiteSuspension(r) || r.decision === 'encerrar'));
  const current = roots.filter(r => finiteSuspension(r) && r.closed !== undefined && suspensionEnd(r) === u.until);
  if (current.length !== 1) return;
  const r = current[0]!;
  if (!r.mod || r.mod === x.me || !canReadCase(x, r) || !staffAllowed(x, 'casesRead') || r.up && !boss(x)) return;
  if (roots.some(k => k.id !== r.id && (k.closed === undefined || k.closed >= r.closed!))) return;
  const linked = x.db.reports.by('target', r.target).filter(k => k.id === r.id || k.actionCase === r.id);
  if (linked.some(k => !canReadCase(x, k) || k.up && !boss(x) || x.db.appeals.by('report', k.id).some(a => a.state === 'aberto'))) return;
  return r;
}
// A via formal também não pode servir de atalho à própria decisão, nem anular a medida de outro caso.
const suspensionDecision = (r: T.ReportRow) => finiteSuspension(r) || r.decision === 'encerrar';
function suspensionReview(x: Ctx, r: T.ReportRow, allowAppeal = false) {
  if (!suspensionDecision(r)) return;
  const root = r.actionCase ? need(x.db.reports.get(r.actionCase), 'A decisão original já não existe.') : r;
  if (!suspensionDecision(root) || root.owner !== r.owner || root.actionCase || !root.mod || root.mod === x.me || r.mod === x.me || !canReadCase(x, root)) ban('A suspensão exige revisão independente do caso original.');
  independent(x, root, root.mod);
  if (!allowAppeal && x.db.reports.by('target',root.target).some(k => (k.id === root.id || k.actionCase === root.id) && x.db.appeals.by('report', k.id).some(a => a.state === 'aberto'))) ban('Existe recurso pendente.');
}
const assigned = (x: Ctx, r: T.ReportRow) => { if (currentCaseAssignee(x,r) && r.on !== x.me && !boss(x)) ban('O caso pertence a outra pessoa da equipa.'); };
const addLog = (x: Ctx, r: T.ReportRow, what: string) => [...r.log ?? [], { at: x.now, who: x.me, what }];


// Uma nota de contexto não altera a audiência da publicação nem os bloqueios.
function notePost(x:Ctx,p:T.PostRow|undefined):p is T.PostRow{
  if(!p||p.status!=='publicado'||p.at>x.now||p.audience!=='publico')return false;
  const a=x.db.users.get(p.author);return active(x,a)&&!a.memorial&&!minor(x,a)&&!a.settings.privado&&(!p.group||x.db.groups.get(p.group)?.privacy==='publico');
}
function noteVisible(x:Ctx,n:T.NoteRow,p:T.PostRow|undefined):p is T.PostRow{
  const a=x.db.users.get(n.author);return notePost(x,p)&&seesPost(x,p)&&active(x,a)&&!a.memorial&&!blocked(x,x.me,n.author);
}
const canVoteNote=(x:Ctx,n:T.NoteRow,p:T.PostRow|undefined)=>noteVisible(x,n,p)&&n.author!==x.me&&p.author!==x.me&&!p.co.includes(x.me);
/** Uma nota só aparece quando pessoas sem ligação entre si a acham útil, para nenhum grupo decidir sozinho. */
export function noteStatus(x: Ctx, n: T.NoteRow): { state: 'visivel' | 'em avaliação' | 'recusada'; useful: number; total: number } {
  const p=x.db.posts.get(n.post),author=x.db.users.get(n.author);
  if(!notePost(x,p)||!active(x,author)||author.memorial)return {state:'em avaliação',useful:0,total:0};
  const v=[...new Map(x.db.votes.by('target', n.id).filter(r=>{const u=x.db.users.get(r.user);return active(x,u)&&!u.memorial&&r.user!==n.author&&r.user!==p.author&&!p.co.includes(r.user)&&r.options.length===1&&['util','nao'].includes(r.options[0]!);}).map(r=>[r.user,r])).values()],yes=v.filter(r=>r.options[0]==='util').map(r=>r.user),apart:string[]=[];
  for(const u of yes)if(!friends(x,u,n.author)&&apart.every(a=>!friends(x,a,u)))apart.push(u);
  return { useful: yes.length, total: v.length, state: v.length >= 5 && yes.length / v.length >= 0.7 && apart.length >= 3 ? 'visivel' : v.length >= 8 && yes.length / v.length < 0.4 ? 'recusada' : 'em avaliação' };
}
export const liveNote = (x: Ctx, post: string) => {const p=x.db.posts.get(post);if(!notePost(x,p))return;const n=x.db.notes.by('post',post).find(k=>noteVisible(x,k,p)&&noteStatus(x,k).state==='visivel');return n&&{id:n.id,text:n.text,source:n.source};};

const tellStaff = (x: Ctx, ...more: string[]) => changed(x, [...x.db.users.all().filter((u) => u.role !== 'pessoa').map((u) => u.id), ...more], 'mod', 'posts', 'me');
/** Põe as coisas como estavam antes da decisão. O que foi apagado numa conversa já não existe e não volta. */
function undo(x: Ctx, r: T.ReportRow) {
  const d = x.db, source = r.actionCase ? need(d.reports.get(r.actionCase), 'A decisão original já não existe.') : r, prev = source.previous;
  if (source.decision === 'nada' || source.decision === 'avisar') return;
  if (source.decision === 'remover') {
    if (VEDA.includes(source.reason)) veda(x, filesOf(x, source), false);
    if (d.reports.by('target',source.target).some(q => q.id !== source.id && q.actionCase !== source.id && q.what === source.what && q.state === 'fechada' && q.closed! > source.closed! && q.decision === 'remover')) return;
    if (source.what === 'publicacao' && d.posts.get(source.target)?.status === 'removido') {
      if (prev?.status && !['publicado','arquivado','pendente'].includes(prev.status)) ban('O estado anterior já não pode ser recuperado.');
      d.posts.patch(source.target, { status: (prev?.status as T.PostRow['status']) ?? 'publicado', reason: prev?.reason });
    }
    if (source.what === 'comentario' && d.comments.has(source.target)) d.comments.patch(source.target, { hidden: prev?.flag ?? false });
    if (source.what === 'historia' && d.stories.has(source.target)) d.stories.patch(source.target, { removed: prev?.flag ?? false });
    if (source.what === 'evento' && d.events.has(source.target)) d.events.patch(source.target, { cancelled: prev?.flag ?? false });
    if (source.what === 'canal' && d.chats.has(source.target)) d.chats.patch(source.target, { closed: prev?.flag ?? false });
    if (source.what === 'grupo' && d.groups.get(source.target)?.frozen?.at === source.closed) d.groups.patch(source.target, { frozen: prev?.frozen });
    if (source.what === 'mensagem' || source.what === 'sala') return; // A mensagem destruída / sessão terminada não se recriam.
  }
  if (source.decision === 'sensivel' && d.posts.has(source.target) && !d.reports.by('target',source.target).some(q => q.id !== source.id && q.actionCase !== source.id && q.state === 'fechada' && q.closed! > source.closed! && q.decision === 'sensivel')) d.posts.patch(source.target, { sensitive: prev?.flag ?? false });
  if (source.decision?.startsWith('suspender') || source.decision === 'encerrar') {
    const u = d.users.get(source.owner);
    if (u?.status === 'suspensa' && ((source.decision === 'encerrar' && u.until === undefined) || (finiteSuspension(source) && suspensionEnd(source) !== undefined && u.until === suspensionEnd(source))) && !d.reports.by('owner',source.owner).some(q => q.id !== source.id && q.actionCase !== source.id && q.state === 'fechada' && (q.closed === undefined || source.closed === undefined || q.closed >= source.closed) && suspensionDecision(q))) d.users.patch(u.id, { status: (prev?.status as T.UserRow['status']) ?? 'ativa', until: prev?.until });
  }
}
const DO = ['nada', 'avisar', 'sensivel', 'remover', 'suspender7', 'suspender30', 'encerrar'] as const;
const LABEL: Record<(typeof DO)[number], string> = { nada: 'Sem problema', avisar: 'Aviso', sensivel: 'Marcado como sensível', remover: 'Conteúdo removido', suspender7: 'Conta suspensa 7 dias', suspender30: 'Conta suspensa 30 dias', encerrar: 'Conta encerrada' };

// Uma medida agrupada tem uma só origem. A revisão não pode envolver pessoas impedidas em qualquer caso do grupo.
const reversalCases = (x: Ctx, source: T.ReportRow) => {
  const root = source.actionCase ? need(x.db.reports.get(source.actionCase), 'A decisão original já não existe.') : source;
  if (root.actionCase || root.state !== 'fechada' || root.owner !== source.owner || root.target !== source.target || root.decision !== source.decision) return ban('A decisão original precisa de revisão.');
  const group = x.db.reports.by('target',root.target).filter(k => (k.id === root.id || k.actionCase === root.id) && k.state === 'fechada' && k.decision === root.decision);
  if (!group.length || group.some(k => k.owner !== root.owner || k.what !== root.what || k.reason !== root.reason || !canReadCase(x,k) || k.up && !boss(x) || k.mod === x.me)) return ban('É necessária revisão independente dos casos associados.');
  return group;
};
const recordReversal = (x: Ctx, group: T.ReportRow[], why: string) => {
  for (const k of group) {
    const log = [...k.log ?? [], {at:x.now,who:x.me,what:`Medida anterior: ${LABEL[k.decision as (typeof DO)[number]]}; ${decisionExplanation(k)}`}, {at:x.now,who:x.me,what:'Decisão anterior anulada'}];
    x.db.reports.patch(k.id,{decision:'nada', decisionWhy:why, log});
    if (!k.auto && k.by !== 'sistema' && k.by !== 'fora') notify(as(x,'sistema'),k.by,'moderacao',{href:'/definicoes/casos',key:`revisao:${k.id}`,text:'A decisão sobre a tua denúncia foi revista. Consulta o historial.'});
  }
};
// A autorização é aplicada também a metadados de casos relacionados: a triagem não é uma via lateral para casos de menores.
export const canReadCase = (x: Ctx, r: T.ReportRow) => !caseParty(x, r, x.me) && (r.reason !== 'menores' || staffAllowed(x, 'minors'));

export const mod = {
  report: write('mod', obj({ what: one(...WHATS), target: id, reason: one(...REASONS), note: text(500) }), (x, i) => {
    limit(x, 'denuncia', 20, HOUR);
    if (!reportable(x, i.what, i.target)) ban(i.what === 'canal' ? 'Só quem faz parte pode denunciar este canal.' : 'Não tens acesso a este conteúdo.');
    const f = need(find(x, i.what, i.target), 'Isto já não existe.'); if (f.owner === x.me) ban('Isto é teu: podes apagá-lo.');
    const already=x.db.reports.by('by', x.me).find((r) => r.target === i.target && r.what === i.what && r.reason === i.reason && r.state === 'aberta'); if(already)appendReporterContext(x,already,i.note); else file(x, { by: x.me, target: i.target, what: i.what, owner: f.owner, reason: i.reason, note: i.note, proof: f.proof.slice(0, 600) });
    // Quem denuncia não tem de voltar a ver. Se a preocupação é com a pessoa, fica à vista, para se poder estar por perto.
    if (i.reason !== 'autolesao') { if (i.what === 'publicacao') { x.db.hides.put({ id: `${x.me}:${i.target}`, user: x.me, target: i.target, at: x.now }); changed(x, [x.me], 'posts'); } }
    // Uma palavra amiga a quem pode estar mal, sem dizer que alguém denunciou. No máximo uma vez por mês.
    else if (!already && !x.db.notices.by('user', f.owner).some((n) => n.kind === 'apoio' && n.at > x.now - 30 * DAY)) notify(as(x, 'sistema'), f.owner, 'apoio', { href: '/regras#risco', key: `apoio:${x.now}`, text: 'Se estás a passar por um mau bocado, fala com alguém. Em Portugal, se há perigo imediato, liga 112. A linha 1411 é gratuita e atende a qualquer hora.' });
  }, true),
  getReports: read('mod', obj({ state: one('aberta', 'fechada'), what: opt(one(...WHATS)), media: opt(bool), reason: opt(one(...REASONS)), q: opt(text(100)), take: opt(int(1, 200)), skip: opt(int(0, 100000)) }), (x, i) => { staff(x); const q = fold(i.q ?? ''); return x.db.reports.by('state', i.state).filter(r => canReadCase(x, r) && (!i.what || r.what === i.what) && (!i.reason || r.reason === i.reason) && (!q || fold(`${r.id} ${r.proof} ${r.note} ${r.owner}`).includes(q)) && (!i.media || (r.what === 'publicacao' && !!x.db.posts.get(r.target)?.media.length) || (r.what === 'historia' && !!x.db.stories.get(r.target)?.media) || (r.what === 'comentario' && !!x.db.comments.get(r.target)?.media))).sort((a, b) => (i.state === 'aberta' ? compareOpen(x,a,b) : b.closed! - a.closed!)).slice(i.skip ?? 0, (i.skip ?? 0) + (i.take ?? 200)).map((r) => ({ ...r, previous: undefined, phase: casePhase(r), due: caseDue(r), related: x.db.reports.by('target',r.target).filter(q => q.id !== r.id && q.what === r.what && canReadCase(x, q)).map(q => ({ id: q.id, reason: q.reason, state: q.state })), by: r.by === 'sistema' || r.by === 'fora' ? undefined : person(x, r.by), outside: r.outside && { name: r.outside.name, email: r.outside.email }, owner: person(x, r.owner), mod: r.mod ? person(x, r.mod) : undefined, on: (r.state==='fechada'?r.on:currentCaseAssignee(x,r)) ? person(x,r.on!) : undefined, log: (r.log ?? []).map((l) => ({ ...l, who: person(x, l.who) })), again: !!r.again, history: x.db.reports.by('owner', r.owner).filter((k) => k.state === 'fechada' && k.decision !== 'nada' && canReadCase(x, k)).length, href: r.what === 'publicacao' ? `/p/${r.target}` : r.what === 'comentario' ? (x.db.comments.has(r.target) ? `/p/${x.db.comments.get(r.target)!.post}` : undefined) : r.what === 'pessoa' ? (x.db.users.has(r.target) ? `/perfil/${x.db.users.get(r.target)!.handle}` : undefined) : r.what === 'grupo' ? `/grupos/${r.target}` : r.what === 'evento' ? `/eventos/${r.target}` : r.what === 'sala' ? `/direto/${r.target}` : undefined })); }),
  decide: write('mod', obj({ id, do: one(...DO), why: text(500) }), (x, i) => {
    staff(x); const r = need(x.db.reports.get(i.id)); if (r.state === 'fechada') ban('Esta denúncia já foi decidida.'); independent(x, r, r.again); assigned(x, r); if (i.why.length < 5) throw new Fault('Explica a decisão à pessoa, mesmo quando não aplicas medidas.'); if (i.do === 'encerrar') { if (!boss(x)) ban('Só a administração pode encerrar contas.'); if (!r.again || x.db.users.get(r.again)?.role !== 'admin') ban('Pede uma revisão independente a outra pessoa da administração antes de encerrar a conta.'); if(r.again===x.me)ban('O encerramento exige decisão de outra pessoa da administração.'); }
    if (i.do === 'remover' && r.what === 'pessoa') ban('Escolhe uma medida aplicável à conta.');
    let previous: T.ReportRow['previous']; let appliedUntil: number | undefined;
    if (i.do === 'sensivel') { if (r.what !== 'publicacao') ban('Só publicações podem ser marcadas como sensíveis.'); const p = need(x.db.posts.get(r.target)); previous = { flag: !!p.sensitive }; x.db.posts.patch(r.target, { sensitive: true }); }
    if (i.do === 'remover') {
      const d = x.db; if (VEDA.includes(r.reason)) veda(x, filesOf(x, r), true);
      if (r.what === 'publicacao') { const p = need(d.posts.get(r.target)); previous = { status: p.status, reason: p.reason }; if (p.status === 'removido') ban('Esta publicação já está removida.'); d.posts.patch(r.target, { status: 'removido', reason: i.why }); }
      if (r.what === 'comentario') { const c = need(d.comments.get(r.target)); previous = { flag: !!c.hidden }; d.comments.patch(c.id, { hidden: true }); }
      if (r.what === 'historia') { const h = need(d.stories.get(r.target)); previous = { flag: !!h.removed }; d.stories.patch(h.id, { removed: true }); }
      if (r.what === 'mensagem') { const m = need(d.messages.get(r.target)); if (m.deleted) ban('Esta mensagem já foi apagada.'); d.messages.patch(m.id,tombstone); d.reactions.by('target',m.id).forEach(a=>d.reactions.del(a.id)); const c = d.chats.get(m.chat); if (c) changed(x, d.chatMembers.by('chat', c.id).map(a => a.user), 'chats'); }
      if (r.what === 'canal') { const c = need(d.chats.get(r.target)); previous = { flag: !!c.closed }; d.chats.patch(c.id, { closed: true }); }
      if (r.what === 'evento') { const e = need(d.events.get(r.target)); previous = { flag: !!e.cancelled }; d.events.patch(e.id, { cancelled: true }); }
      if (r.what === 'grupo') { const g = need(d.groups.get(r.target)); previous = { frozen: g.frozen }; if (g.frozen && !g.frozen.own) ban('A comunidade já está em pausa.'); d.groups.patch(g.id, { frozen: { at: x.now, by: x.me, why: i.why } }); }
      if (r.what === 'sala') { const room = need(d.rooms.get(r.target)); if (room.ended) ban('A sala já terminou.'); endRoom(x, room); }
    }
    if (i.do.startsWith('suspender') || i.do === 'encerrar') { const target = need(x.db.users.get(r.owner), 'Esta conta já não existe.'); if (target.status !== 'ativa' && !(target.status === 'suspensa' && (target.until ?? Infinity) <= x.now)) ban('A conta já está suspensa ou inativa.'); previous = { status: target.status, until: target.until }; appliedUntil = i.do === 'encerrar' ? undefined : x.now + (i.do === 'suspender7' ? 7 : 30) * DAY; x.db.users.patch(r.owner, { status: 'suspensa', until: appliedUntil }); }
    // Só as denúncias equivalentes e livres ficam ligadas à decisão, preservando o relato original.
    for (const k of x.db.reports.by('target', r.target)) if (k.state === 'aberta' && k.what === r.what && k.reason === r.reason && (k.id === r.id || (!k.on && !k.again && !k.up))) { x.db.reports.patch(k.id, { state: 'fechada', decision: i.do, mod: x.me, closed: x.now, decisionWhy: i.why, previous: k.id === r.id ? previous : undefined, appliedUntil, actionCase: k.id !== r.id ? r.id : undefined, log: addLog(x, k, `${LABEL[i.do]}: ${i.why}`) }); if(k.outside?.email){const msg=reportDecisionEmail(i.do!=='nada');x.env.write?.(k.outside.email,msg.subject,msg.body);} else if (!k.auto) notify(as(x, 'sistema'), k.by, 'moderacao', { href: '/definicoes/casos', key: k.id, text: i.do === 'nada' ? 'Analisámos a tua denúncia e não aplicámos uma medida. Consulta a fundamentação no teu historial.' : 'Analisámos a tua denúncia e tomámos medidas. Obrigado por avisares.' }); }
    // Foi falso alarme: destapa-se, e a mesma imagem não volta a levantar dúvidas.
    if (i.do === 'nada' && r.auto && r.reason === 'nudez' && r.what === 'publicacao') { const p = x.db.posts.get(r.target), ours = p?.media.filter((m) => naDuvida(x, m.id)) ?? []; if (ours.length) { for (const m of ours) x.db.media.patch(m.id, { nu: 0 }); if (!p!.warn) x.db.posts.patch(p!.id, { sensitive: undefined }); } }
    if (i.do !== 'nada') notify(as(x, 'sistema'), r.owner, 'moderacao', { href: '/definicoes/casos', key: r.id, text: 'Há uma decisão da equipa. Consulta a fundamentação no teu historial.' }); audit(x, `${LABEL[i.do]}: ${i.why}`, r.target); changed(x, [x.me, r.owner], 'mod', 'posts', 'me');
  }),
  /** O que a moderação decidiu sobre mim, com direito a recurso. */
  getMyCases: read('mod', opt(obj({ receivedSkip: opt(int(0, 1000000)), sentSkip: opt(int(0, 1000000)), take: opt(int(1, 100)) })), (x,i) => {
    const take=i?.take??50, receivedSkip=i?.receivedSkip??0, sentSkip=i?.sentSkip??0;
    const received = x.db.reports.by('owner', x.me).filter((r) => r.state === 'fechada' && (r.decision !== 'nada' || lifted(r) || reversed(r) || x.db.appeals.by('report',r.id).some(a => a.user === x.me && a.state === 'aceite'))).sort((a,b)=>(b.closed??0)-(a.closed??0)||a.id.localeCompare(b.id));
    const sent=x.db.reports.by('by',x.me).sort((a,b)=>b.at-a.at||a.id.localeCompare(b.id));
    return { receivedTotal:received.length,sentTotal:sent.length,
      received:received.slice(receivedSkip,i?.take===undefined&&i?.receivedSkip===undefined?undefined:receivedSkip+take).map((r) => { const root=r.actionCase??r.id, a = x.db.appeals.by('report', r.id).find(a => a.user === x.me) ?? x.db.reports.by('target',r.target).filter(k=>(k.id===root||k.actionCase===root)&&k.owner===x.me&&k.state==='fechada'&&k.decision===r.decision).flatMap(k=>x.db.appeals.by('report',k.id)).find(a=>a.user===x.me); return { id: r.id, what: r.what, reason: r.reason, decision: lifted(r) ? 'Suspensão levantada' : reversed(r) ? 'Decisão anterior anulada' : LABEL[r.decision as (typeof DO)[number]], restored: lifted(r) || reversed(r), why: decisionExplanation(r), proof: r.proof, at: r.closed!, appeal: a && { state: a.state, answer: a.answer } }; }),
      sent:sent.slice(sentSkip,sentSkip+take).map((r) => { const a = x.db.appeals.by('report', r.id).find(a => a.user === x.me); return { id: r.id, what: r.what, reason: r.reason, at: r.at, state: r.state, acted: r.state === 'fechada' && r.decision !== 'nada', why: r.state === 'fechada' ? decisionExplanation(r) : undefined, talk: r.talk ?? [], appeal: a && { state: a.state, answer: a.answer } }; })
    };
  }),
  /** Arrumar o caso: quem trata dele, a gravidade e se passa para a administração. */
  setCase: write('mod', obj({ id, take: opt(bool), to: opt(id), level: opt(int(1, 3)), up: opt(bool), phase: opt(one(...PHASES)), note: opt(text(600, 3)) }), (x, i) => {
    staff(x); const r = need(x.db.reports.get(i.id)); if (r.state !== 'aberta') ban('Esta denúncia já foi decidida.'); independent(x, r); assigned(x, r);
    if (i.to && !boss(x)) ban('Só a administração pode atribuir a outra pessoa.'); if (i.up === false && !boss(x)) ban('Só a administração devolve o caso.');
    const up=i.up??r.up;
    if(i.to&&!eligibleCaseAssignee(x,r,i.to,up))ban('Escolhe uma pessoa com autorização atual para este caso.');
    const requested=i.to??(i.take!==undefined?i.take?x.me:undefined:r.on), to=eligibleCaseAssignee(x,r,requested,up)?requested:undefined;
    const said = [i.to && `Atribuiu a ${person(x,i.to).name}`, i.take !== undefined && (i.take ? 'Ficou com o caso' : 'Largou o caso'), i.level && `Gravidade: ${['baixa', 'média', 'alta'][i.level - 1]}`, i.up !== undefined && (i.up ? 'Passou para a administração' : 'Voltou à moderação'), r.on&&!to&&i.take!==false&&'Responsável deixou de ser elegível; voltou à fila', i.phase && `Fase: ${i.phase}`, i.note && `Nota interna: ${i.note}`].filter((k): k is string => !!k);
    if (!said.length) return;
    x.db.reports.patch(r.id, { on: to, phase: i.phase ?? (i.take === false ? 'triagem' : to ? 'investigacao' : r.phase), ...(i.level && { level: i.level as 1 | 2 | 3, due: Math.min(caseDue(r),r.at + deadlineFor(x,i.level === 3 ? 80 : i.level === 2 ? 40 : 10)) }), ...(i.up !== undefined && { up: i.up }), log: [...r.log ?? [], ...said.map(what => ({at:x.now,who:x.me,what}))] }); audit(x,said.join(', '),r.id); tellStaff(x);
  }),
  /** Pede revisão sem levantar a medida. Outro membro decide o recurso. */
  requestCaseReview: write('mod', obj({ id, why: text(300,5) }), (x,i) => { staff(x); const r=need(x.db.reports.get(i.id)); independent(x,r); assigned(x,r); if(r.state !== 'aberta') ban('Usa a revisão de decisão.'); x.db.reports.patch(r.id,{phase:'revisao',again:x.me,on:undefined,log:addLog(x,r,`Pediu revisão: ${i.why}`)}); audit(x,'Pediu revisão independente',r.id); tellStaff(x); }),
  /** Pedir mais informação a quem denunciou. A pergunta chega sem o nome de quem a faz. */
  askReporter: write('mod', obj({ id, text: text(300, 5) }), (x, i) => { staff(x); const r = need(x.db.reports.get(i.id)); independent(x,r); assigned(x,r); if (r.state !== 'aberta' || !x.db.users.has(r.by)) ban('Não há a quem perguntar.'); x.db.reports.patch(r.id, { phase: 'informacao', talk: [...r.talk ?? [], { at: x.now, by: 'equipa' as const, text: i.text }].slice(-20), log: [...r.log ?? [], { at: x.now, who: x.me, what: 'Pediu mais informação' }].slice(-50) }); notify(as(x, 'sistema'), r.by, 'moderacao', { href: '/definicoes/casos', key: `pergunta:${r.id}`, text: 'Precisamos de saber mais sobre a tua denúncia.' }); tellStaff(x, r.by); }),
  /** Quem denunciou responde, ou junta o que faltava, enquanto o caso está aberto. */
  addToReport: write('mod', obj({ id, text: text(600, 3) }), (x, i) => { limit(x, 'denuncia', 20, HOUR); const r = need(x.db.reports.get(i.id)); if (r.by !== x.me) ban('Esta denúncia não é tua.'); if (r.state !== 'aberta') ban('Esta denúncia já foi decidida.'); appendReporterContext(x,r,i.text); }, true),
  /** Voltar a abrir um caso decidido, para outra pessoa da equipa o ver. */
  reviewCase: write('mod', obj({ id, why: text(300, 5) }), (x, i) => { staff(x); const r = need(x.db.reports.get(i.id)); if (r.state !== 'fechada') ban('Este caso ainda está aberto.'); independent(x,r,r.mod); suspensionReview(x,r); if (r.actionCase) ban('Revê a decisão original.'); if (r.decision === 'remover' && (r.what === 'mensagem' || r.what === 'sala')) ban('Não é possível recriar este conteúdo.'); if (x.db.appeals.by('report',r.id).some(a => a.state === 'aberto')) ban('Existe recurso pendente.'); x.db.reports.patch(r.id, { state: 'aberta', phase: 'revisao', again: r.mod, on: undefined, decision: undefined, closed: undefined, log: [...r.log ?? [], { at: x.now, who: x.me, what: `Pediu segunda revisão: ${i.why}` }].slice(-50) }); undo(x, r); audit(x, `Segunda revisão: ${i.why}`, r.target); tellStaff(x, r.owner); }),
  /** Desfaz a decisão e devolve o conteúdo. A pessoa é avisada. */
  restoreCase: write('mod', obj({ id, why: text(300, 5) }), (x, i) => { staff(x); const r = need(x.db.reports.get(i.id)); if (r.state !== 'fechada' || r.decision === 'nada' || r.decision === 'avisar') ban('Não há nada para restaurar neste caso.'); independent(x,r,r.mod); suspensionReview(x,r); if (r.actionCase) ban('Restaura a decisão original.'); if (r.decision === 'remover' && (r.what === 'mensagem' || r.what === 'sala')) ban('Não é possível recriar este conteúdo.'); const group = reversalCases(x,r); if(group.some(k=>x.db.appeals.by('report',k.id).some(a=>a.state==='aberto'))) ban('Existe recurso pendente.'); undo(x, r); recordReversal(x,group,i.why); notify(as(x, 'sistema'), r.owner, 'moderacao', { href: '/definicoes/casos', key: `restauro:${r.id}`, text: 'Voltámos atrás numa decisão sobre ti.' }); audit(x, `Restaurado: ${i.why}`, r.target); tellStaff(x, r.owner); }),
  appeal: write('mod', obj({ report: id, text: text(1000, 10) }), (x, i) => { const r = need(x.db.reports.get(i.report)); const allowed = r.state === 'fechada' && (r.owner === x.me && r.decision !== 'nada' || r.by === x.me && r.decision === 'nada'); if (!allowed) ban('Não há decisão para recorrer.'); if (x.db.appeals.by('report', r.id).some(a => a.user === x.me)) ban('Já recorreste desta decisão.'); if (r.owner === x.me && r.decision !== 'nada') { const root=r.actionCase??r.id; if(x.db.reports.by('target',r.target).some(k=>(k.id===root||k.actionCase===root)&&k.state==='fechada'&&k.decision===r.decision&&x.db.appeals.by('report',k.id).some(a=>a.user===x.me))) ban('Já recorreste da medida comum a estes casos.'); } x.db.appeals.put({ id: newId('ap'), user: x.me, report: r.id, text: i.text, at: x.now, state: 'aberto' }); for (const u of x.db.users.all()) if (u.role !== 'pessoa') changed(x, [u.id], 'mod'); changed(x, [x.me], 'mod'); }, true),
  getAppeals: read('mod', none, (x) => { staff(x); return x.db.appeals.by('state', 'aberto').filter(a=>{const r=x.db.reports.get(a.report);return a.user!==x.me && !!r && canReadCase(x,r);}).sort((a, b) => a.at - b.at).map((a) => { const r = x.db.reports.get(a.report)!; return { ...a, reporter: a.user === r.by, external: a.user === 'fora', person: person(x, a.user), decision: LABEL[r.decision as (typeof DO)[number]], why: decisionExplanation(r), proof: r.proof, mine: r.mod === x.me }; }); }),
  answerAppeal: write('mod', obj({ id, on: bool, answer: text(500, 5) }), (x, i) => {
    staff(x); const a = need(x.db.appeals.get(i.id)), r = need(x.db.reports.get(a.report)); if (a.state !== 'aberto') ban('Este recurso já foi respondido.'); independent(x,r,r.mod); suspensionReview(x,r,true);
    const reporter = a.user === r.by;
    if (r.state !== 'fechada' || (reporter ? r.decision !== 'nada' : a.user !== r.owner || r.decision === 'nada')) ban('A decisão já não está nas condições deste recurso.');
    // Uma reclamação de quem denunciou não aplica sanção automática: reabre para revisão humana e preserva o relato e historial.
    if (i.on && reporter) { x.db.reports.patch(r.id, { state: 'aberta', phase: 'revisao', again: r.mod, on: undefined, decision: undefined, decisionWhy: undefined, closed: undefined, actionCase: undefined, previous: undefined, appliedUntil: undefined, log: addLog(x, r, `Recurso de quem denunciou aceite: ${i.answer}`) }); tellStaff(x, a.user); }
    else if (i.on) {
      const group = reversalCases(x,r); undo(x,r);
      // A resposta individual pode conter informação privada do recorrente. Outros denunciantes não a recebem.
      recordReversal(x,group,'A medida anterior foi anulada após revisão de um recurso. Consulta as vias disponíveis se não concordas.');
      for (const k of group) for (const other of x.db.appeals.by('report',k.id)) if (other.id !== a.id && other.user === a.user && other.state === 'aberto') {
        x.db.appeals.patch(other.id,{state:'aceite',mod:x.me,answer:'A medida comum foi anulada através de outro recurso teu. Consulta a decisão correspondente.'});
      }
    }
    const latest=need(x.db.reports.get(r.id));x.db.reports.patch(latest.id,{log:addLog(x,latest,'Recurso respondido')});
    x.db.appeals.patch(a.id, { state: i.on ? 'aceite' : 'recusado', mod: x.me, answer: i.answer }); if (a.user !== 'fora') notify(as(x, 'sistema'), a.user, 'recurso', { href: '/definicoes/casos', key: a.id, text: 'O teu recurso foi analisado. Consulta a resposta no teu historial.' }); audit(x, `Recurso ${i.on ? 'aceite' : 'recusado'}: ${i.answer}`, a.report); tellStaff(x, a.user);
  }),
  getSuspects: read('mod', none, (x) => { staff(x); return x.db.users.all().filter((u) => u.status === 'ativa').map((u) => ({ person: person(x, u), ...suspicion(x, u) })).filter((s) => s.score >= 20).sort((a, b) => b.score - a.score).slice(0, 50); }),
  /** As recomendações medidas pelo que as pessoas fizeram mesmo, em duas semanas. Só somas: nunca quem viu o quê. Com poucos dados não se tira conclusão nenhuma. */
  getFeedHealth: read('mod', none, (x) => {
    staff(x); const from = x.now - 14 * DAY, acts = new Set<string>(), rows = x.db.views.all().filter((v) => v.at > from && !v.off && x.db.posts.has(v.post) && !!x.db.users.get(v.user) && !x.db.users.get(v.user)?.demo && !x.db.users.get(v.user)?.memorial), by = new Map<string, Map<string, number>>(); let acted = 0, fresh = 0;
    for (const r of x.db.reactions.all()) acts.add(`${r.target}:${r.user}`); for (const c of x.db.comments.all()) acts.add(`${c.post}:${ownerOf(c)}`);
    for (const v of rows) { const a = ownerOf(x.db.posts.get(v.post)!), m = by.get(v.user) ?? new Map<string, number>(); by.set(v.user, m.set(a, (m.get(a) ?? 0) + 1)); if (acts.has(`${v.post}:${v.user}`)) acted++; if (!has(x, 'amigo', v.user, a) && !has(x, 'segue', v.user, a)) fresh++; }
    const hidden = rows.filter(v => (x.db.hides.get(`${v.user}:${v.post}`)?.at ?? 0) > from).length, wide = [...by.values()].filter((m) => [...m.values()].reduce((t, n) => t + n, 0) > 4), top = wide.reduce((t, m) => t + Math.max(...m.values()) / [...m.values()].reduce((k, n) => k + n, 0), 0), pc = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);
    const enough = rows.length >= 50 && by.size >= 10; return { enough, seen: enough ? rows.length : null, people: enough ? by.size : null, acted: enough ? pc(acted, rows.length) : null, hidden: enough ? pc(hidden, rows.length) : null, fresh: enough ? pc(fresh, rows.length) : null, top: enough && wide.length >= 10 ? pc(top, wide.length) : null, weights: WEIGHTS };
  }),
  /** Se as pessoas voltam e se encontram com quem falar. São só somas: nunca se mostra quem voltou ou deixou de voltar. */
  getRetention: read('mod', none, (x) => {
    staff(x); const d = x.db, month = x.now - 30 * DAY, all = d.users.all().filter((u) => !u.demo && !u.memorial), part = (list: T.UserRow[], hit: (u: T.UserRow) => boolean) => ({ of: list.length >= 10 ? list.length : null, pc: list.length >= 10 ? Math.round((list.filter(hit).length / list.length) * 100) : null }), eligible = new Set(all.map(u=>u.id)), aggregate = (population:Set<string>, n:number, of:number) => population.size >= 10 ? {n,of} : {n:null,of:null};
    const back = (n: number) => part(all.filter((u) => u.at <= x.now - (n + 1) * DAY && u.at > x.now - 180 * DAY), (u) => d.usage.has(`${u.id}:${day(u.at + n * DAY)}`)), first = new Map<string, T.PostRow>(); for (const p of d.posts.all()) if (p.status === 'publicado' && !p.repost && (first.get(ownerOf(p))?.at ?? Infinity) > p.at) first.set(ownerOf(p), p);
    const talk = new Map<string, Set<string>>(), pairs = new Set<string>(), tie = (a: string, b: string) => { if (a !== b) pairs.add(a < b ? `${a}|${b}` : `${b}|${a}`); };
    for (const m of d.messages.all()) if (m.at > month && !m.due && m.kind !== 'sistema' && eligible.has(m.from) && d.chats.has(m.chat)) talk.set(m.chat, (talk.get(m.chat) ?? new Set()).add(m.from)); for (const [c, who] of talk) if (d.chats.get(c)?.kind === 'privada' && who.size > 1) { const [a, b] = [...who]; tie(a!, b!); }
    for (const c of d.comments.all()) if (c.at > month) { const p = d.posts.get(c.post); if (p) tie(ownerOf(c), ownerOf(p)); } const bonds = d.edges.all().filter((e) => e.kind === 'amigo' && e.from < e.to && eligible.has(e.from) && eligible.has(e.to)), clubs = d.groups.all().map((g) => new Set(d.posts.by('group', g.id).filter((p) => p.at > month && p.status === 'publicado' && eligible.has(ownerOf(p))).map(ownerOf))), chatUsers = new Set([...talk.values()].flatMap(w=>[...w])), groupUsers = new Set(clubs.flatMap(w=>[...w])), bondUsers = new Set(bonds.flatMap(e=>[e.from,e.to]));
    return { back: [1, 7, 30].map((n) => ({ days: n, ...back(n) })), friend: part(all.filter((u) => u.at <= x.now - 7 * DAY && u.at > x.now - 180 * DAY), (u) => d.edges.by('from', `amigo:${u.id}`).length > 0), reply: part(all.filter((u) => { const p = first.get(u.id); return !!p && p.at <= x.now - 2 * DAY && p.at > x.now - 180 * DAY; }), (u) => d.comments.by('post', first.get(u.id)!.id).some((c) => ownerOf(c) !== u.id)),
      chats: aggregate(chatUsers,[...talk.values()].filter((w) => w.size > 1).length,talk.size), groups: aggregate(groupUsers,clubs.filter((w) => w.size > 2).length,clubs.filter(w=>w.size>0).length), bonds: aggregate(bondUsers,bonds.filter((e) => pairs.has(`${e.from}|${e.to}`)).length,bonds.length) };
  }),
  liftSuspension: write('mod', obj({ who: id, why: text(300, 5) }), (x, i) => {
    staff(x); const u = need(x.db.users.get(i.who)), r = liftableSuspension(x, u);
    if (!r) return ban('Esta suspensão exige revisão do caso de moderação.');
    x.db.users.patch(u.id, { status: 'ativa', until: undefined });
    for (const k of x.db.reports.by('target', r.target)) if (k.id === r.id || k.actionCase === r.id) {
      // Mantém a decisão original no histórico interno, sem expor notas de denunciantes.
      const log = [...k.log ?? [], { at: x.now, who: x.me, what: `Medida anterior: ${LABEL[k.decision as (typeof DO)[number]]}; ${decisionExplanation(k)}` }, { at: x.now, who: x.me, what: 'Suspensão levantada por revisão independente' }];
      x.db.reports.patch(k.id, { decision: 'nada', decisionWhy: i.why, log });
    }
    notify(as(x, 'sistema'), u.id, 'moderacao', { href: '/definicoes/casos', key: `volta:${r.id}`, text: 'A tua suspensão foi levantada. Consulta a decisão no historial.' });
    audit(x, `Suspensão levantada: ${i.why}`, r.id); tellStaff(x, u.id); changed(x, [x.me, u.id], 'people');
  }),

  getNotes: read('posts', obj({ post: id }), (x, i) => { const p = need(x.db.posts.get(i.post)); if (!seesPost(x, p)) ban('Esta publicação já não está cá, ou não a podes ver.'); return x.db.notes.by('post', p.id).filter(n=>noteVisible(x,n,p)).map((n) => ({ canVote:canVoteNote(x,n,p), id: n.id, text: n.text, source: n.source, at: n.at, mine: n.author === x.me, vote: x.db.votes.get(`${n.id}:${x.me}`)?.options[0], ...noteStatus(x, n) })); }),
  addNote: write('posts', obj({ post: id, text: text(400, 20), source: url }), (x, i) => { limit(x, 'nota', 5, HOUR); const p = need(x.db.posts.get(i.post)); if (!notePost(x,p) || !seesPost(x, p) || blocked(x, x.me, p.author)) ban('Só dá para juntar contexto a publicações públicas.'); if (x.now - x.db.users.get(x.me)!.at < 7 * DAY && x.env.limits) ban('Podes escrever notas quando a tua conta tiver uma semana.'); if (x.db.notes.by('post', p.id).some((n) => n.author === x.me)) ban('Já escreveste uma nota nesta publicação.'); x.db.notes.put({ id: newId('nt'), post: p.id, author: x.me, text: i.text, source: i.source, at: x.now }); changed(x, [x.me], 'posts'); }),
  deleteNote: write('posts', obj({ id }), (x, i) => { const n = need(x.db.notes.get(i.id)); if (n.author !== x.me && !staffAllowed(x,'communityWrite')) ban('Esta nota não é tua.'); if(n.author!==x.me)audit(x,'Nota de contexto retirada pela equipa',n.id); for (const v of x.db.votes.by('target', n.id)) x.db.votes.del(v.id); x.db.notes.del(n.id); changed(x, [x.me], 'posts'); }),
  /** Notas de outras publicações que ainda precisam de opiniões. Nunca as dos próprios nem as já avaliadas. */
  getOpenNotes: read('posts', none, (x) => x.db.notes.all().filter((n) => { const p = x.db.posts.get(n.post); return canVoteNote(x,n,p) && !x.db.votes.has(`${n.id}:${x.me}`) && noteStatus(x, n).state === 'em avaliação'; }).sort((a, b) => b.at - a.at).slice(0, 20).map((n) => { const p = x.db.posts.get(n.post)!; return { id: n.id, text: n.text, source: n.source, post: { id: p.id, who: person(x, p.author), text: (p.text || p.words?.lines.join(' ') || 'Fotografia ou vídeo').slice(0, 160) } }; })),
  rateNote: write('posts', obj({ id, on: bool }), (x, i) => { const n=x.db.notes.get(i.id),p=n&&x.db.posts.get(n.post);if(!n||!canVoteNote(x,n,p))throw new Fault('Esta nota não está disponível para avaliação.','proibido');limit(x,'nota-voto',60,HOUR);const was=noteStatus(x,n).state; x.db.votes.put({ id: `${n.id}:${x.me}`, target: n.id, user: x.me, options: [i.on ? 'util' : 'nao'], at: x.now }); if (was !== 'visivel' && noteStatus(x, n).state === 'visivel' && p) notify(as(x, 'sistema'), p.author, 'nota', { href: `/p/${p.id}`, key: p.id }); changed(x, [x.me, n.author], 'posts'); }),
  purgePost: write('mod', obj({ id, days: opt(int(0, 1)) }), (x, i) => { staff(x); if (x.db.posts.get(i.id)?.status !== 'removido') ban('Só dá para apagar de vez o que já foi removido.'); erasePost(x, i.id); audit(x, 'Apagado de vez', i.id); changed(x, [x.me], 'mod'); }),
};
