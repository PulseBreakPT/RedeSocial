import { REVIEW_BASE, REVIEW_RESERVED } from './reviewPrefix';
// Segurança: denúncias, deteção automática, decisões humanas, recursos e contexto da comunidade.
import { staffAllowed, requireStaffCapability, currentCaseAssignee, caseParty } from './staffAccess';
import { deadlineFor } from './adminConfig';
import { ownerOf, active, ban, blocked, changed, friends, isStaff, memberOf, minor, need, notify, as, seesPost, seesStory, type Ctx } from './ctx';
import { seesEvent } from './events';
import { seat, gist, chatBlockSince } from './chats';
import { canEnter } from './rooms';
import { showComment } from './posts';
import { Fault } from './schema';
import { jaVedada, naDuvida, veda } from './porteiro';
import { flags, HURTS } from './palavras';
import { reader } from './stories';
import { DAY, fold, HOUR, links, newId } from './text';
import type * as T from './types';
export const REASONS = ['spam', 'burla', 'odio', 'assedio', 'violencia', 'nudez', 'menores', 'autolesao', 'desinformacao', 'identidade', 'direitos', 'moderacao', 'outro'] as const;
const WEIGHT: Record<string, number> = { menores: 100, autolesao: 80, violencia: 60, burla: 40, odio: 40, assedio: 40, nudez: 30, identidade: 25, direitos: 20, moderacao: 30, desinformacao: 15, spam: 10, outro: 10 };
type What = T.ReportRow['what'];
export function find(x: Ctx, what: What, target: string): { owner: string; proof: string } | undefined {
  const d = x.db; if (what === 'publicacao') { const p = d.posts.get(target); return p && { owner: ownerOf(p), proof: p.text || p.words?.lines.join(' / ') || (p.media.length ? 'Fotografia ou vídeo' : '') }; } if (what === 'comentario') { const c = d.comments.get(target); return c && { owner: ownerOf(c), proof: c.text }; } if (what === 'pessoa') { const u = d.users.get(target); return u && { owner: u.id, proof: `@${u.handle}: ${u.name}. ${u.bio}` }; }
  if (what === 'mensagem') { const m = d.messages.get(target); return m && { owner: m.from, proof: m.kind === 'cifrada' || m.once ? 'Mensagem protegida — só o relato de quem denunciou' : gist(m) }; } if (what === 'historia') { const s = d.stories.get(target); return s && { owner: s.author, proof: s.text || 'Fotografia ou vídeo' }; } if (what === 'grupo') { const g = d.groups.get(target); return g && { owner: d.members.by('group', `membro:${g.id}`).find((m) => m.role === 'dono')?.user ?? '', proof: `${g.name}. ${g.about}` }; } if (what === 'canal') { const c = d.chats.get(target); return c?.group ? { owner: d.members.by('group', `membro:${c.group}`).find((m) => m.role === 'dono')?.user ?? '', proof: `#${c.name} em ${d.groups.get(c.group)?.name}. ${c.about ?? ''}` } : undefined; } if (what === 'evento') { const e = d.events.get(target); return e && { owner: e.host, proof: `${e.name}. ${e.about}` }; }
  if (what === 'sala') { const r = d.rooms.get(target); return r && { owner: r.host, proof: r.title }; }
  return undefined;
}
/** Um identificador não autoriza acesso a conteúdo privado ou a uma conversa alheia. */
export function reportable(x: Ctx, what: What, target: string): boolean {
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
export const WHATS = ['publicacao', 'comentario', 'pessoa', 'mensagem', 'historia', 'grupo', 'evento', 'canal', 'sala'] as const;
export const PHASES = ['triagem', 'investigacao', 'informacao', 'revisao'] as const;
const dueFor = (at: number, weight: number) => at + (weight >= 80 ? HOUR : weight >= 40 ? 6 * HOUR : DAY);
export const casePhase = (r: T.ReportRow) => r.state === 'fechada' ? 'resolvido' : r.phase ?? (r.again ? 'revisao' : r.on ? 'investigacao' : 'triagem');
export const caseDue = (r: T.ReportRow) => r.due ?? dueFor(r.at, r.level === 3 ? 80 : r.weight);

/** Vozes diferentes: amigos que denunciam a mesma coisa na mesma hora contam como uma só. Juntar gente não faz uma denúncia mais certa. */
const voices = (x: Ctx, l: { by: string; at: number }[]) => { const out: { by: string; at: number }[][] = []; for (const r of [...l].sort((a, b) => a.at - b.at)) { const same = out.find((g) => g.some((k) => Math.abs(k.at - r.at) < HOUR && friends(x, k.by, r.by))); if (same) same.push(r); else out.push([r]); } return out.length; };
// Uma decisão sem medida não prova má-fé. Não penalizar a próxima denúncia
// nem usar volume de denúncias como prova de fraude ou culpa.
const urgentCase=(r:T.ReportRow)=>r.level===3||['menores','autolesao','violencia'].includes(r.reason);
const queueWeight=(r:T.ReportRow)=>Math.max(WEIGHT[r.reason]??10, Math.min(r.weight,(WEIGHT[r.reason]??10)+45));
export const compareOpen=(x:Ctx,a:T.ReportRow,b:T.ReportRow)=>Number(urgentCase(b))-Number(urgentCase(a))
  ||Number(!!x.env.trustedReporters?.has(b.by))-Number(!!x.env.trustedReporters?.has(a.by))
  ||caseDue(a)-caseDue(b)||queueWeight(b)-queueWeight(a)||a.at-b.at;
export const file = (x: Ctx, r: Omit<T.ReportRow, 'id' | 'at' | 'state' | 'weight'>) => { const open = x.db.reports.by('target', r.target).filter((k) => k.state === 'aberta' && k.what === r.what && k.reason === r.reason); if (r.auto && open.some((k) => k.auto && k.reason === r.reason)) return; x.db.reports.put({ ...r, id: newId('rp'), at: x.now, state: 'aberta', phase: 'triagem', due: x.now + deadlineFor(x, WEIGHT[r.reason] ?? 10), weight: (x.env.trustedReporters?.has(r.by)?1000:0) + (WEIGHT[r.reason] ?? 10) + Math.min(45, (voices(x, [...open, { by: r.by, at: x.now }]) - 1) * 15) }); for (const u of x.db.users.all()) if (u.role !== 'pessoa') changed(x, [u.id], 'mod'); };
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
export const filesOf = (x: Ctx, r: T.ReportRow) => (r.what === 'publicacao' ? x.db.posts.get(r.target)?.media.map((m) => m.id) : r.what === 'comentario' ? [x.db.comments.get(r.target)?.media?.id] : r.what === 'historia' ? [x.db.stories.get(r.target)?.media?.id] : [])?.filter((k): k is string => !!k) ?? [];
export const VEDA = ['nudez', 'menores'];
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
export function appendReporterContext(x:Ctx,r:T.ReportRow,said:string){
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
export const lifted = (r: T.ReportRow) => r.decision === 'nada' && !!r.log?.some(k => k.what === 'Suspensão levantada por revisão independente');
export const reversed = (r: T.ReportRow) => r.decision === 'nada' && !!r.log?.some(k => k.what === 'Decisão anterior anulada' || k.what.startsWith('Restaurou: ') || k.what.startsWith('Recurso aceite: '));
const LEGACY_REVERSAL = 'A medida anterior foi anulada. Consulta o historial e as vias de apoio e recurso disponíveis.';

export const decisionExplanation = (r: T.ReportRow) => {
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

export const staff = (x: Ctx) => { if (!isStaff(x) || !active(x, x.db.users.get(x.me))) ban('Só a equipa de moderação vê isto.'); };
export const boss = (x: Ctx) => x.db.users.get(x.me)?.role === 'admin';
export const independent = (x: Ctx, r: T.ReportRow, reviewer?: string) => {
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
export function suspensionReview(x: Ctx, r: T.ReportRow, allowAppeal = false) {
  if (!suspensionDecision(r)) return;
  const root = r.actionCase ? need(x.db.reports.get(r.actionCase), 'A decisão original já não existe.') : r;
  if (!suspensionDecision(root) || root.owner !== r.owner || root.actionCase || !root.mod || root.mod === x.me || r.mod === x.me || !canReadCase(x, root)) ban('A suspensão exige revisão independente do caso original.');
  independent(x, root, root.mod);
  if (!allowAppeal && x.db.reports.by('target',root.target).some(k => (k.id === root.id || k.actionCase === root.id) && x.db.appeals.by('report', k.id).some(a => a.state === 'aberto'))) ban('Existe recurso pendente.');
}
export const assigned = (x: Ctx, r: T.ReportRow) => { if (currentCaseAssignee(x,r) && r.on !== x.me && !boss(x)) ban('O caso pertence a outra pessoa da equipa.'); };
export const addLog = (x: Ctx, r: T.ReportRow, what: string) => [...r.log ?? [], { at: x.now, who: x.me, what }];


// Uma nota de contexto não altera a audiência da publicação nem os bloqueios.
export function notePost(x:Ctx,p:T.PostRow|undefined):p is T.PostRow{
  if(!p||p.status!=='publicado'||p.at>x.now||p.audience!=='publico')return false;
  const a=x.db.users.get(p.author);return active(x,a)&&!a.memorial&&!minor(x,a)&&!a.settings.privado&&(!p.group||x.db.groups.get(p.group)?.privacy==='publico');
}
export function noteVisible(x:Ctx,n:T.NoteRow,p:T.PostRow|undefined):p is T.PostRow{
  const a=x.db.users.get(n.author);return notePost(x,p)&&seesPost(x,p)&&active(x,a)&&!a.memorial&&!blocked(x,x.me,n.author);
}
export const canVoteNote=(x:Ctx,n:T.NoteRow,p:T.PostRow|undefined)=>noteVisible(x,n,p)&&n.author!==x.me&&p.author!==x.me&&!p.co.includes(x.me);
/** Uma nota só aparece quando pessoas sem ligação entre si a acham útil, para nenhum grupo decidir sozinho. */
export function noteStatus(x: Ctx, n: T.NoteRow): { state: 'visivel' | 'em avaliação' | 'recusada'; useful: number; total: number } {
  const p=x.db.posts.get(n.post),author=x.db.users.get(n.author);
  if(!notePost(x,p)||!active(x,author)||author.memorial)return {state:'em avaliação',useful:0,total:0};
  const v=[...new Map(x.db.votes.by('target', n.id).filter(r=>{const u=x.db.users.get(r.user);return active(x,u)&&!u.memorial&&r.user!==n.author&&r.user!==p.author&&!p.co.includes(r.user)&&r.options.length===1&&['util','nao'].includes(r.options[0]!);}).map(r=>[r.user,r])).values()],yes=v.filter(r=>r.options[0]==='util').map(r=>r.user),apart:string[]=[];
  for(const u of yes)if(!friends(x,u,n.author)&&apart.every(a=>!friends(x,a,u)))apart.push(u);
  return { useful: yes.length, total: v.length, state: v.length >= 5 && yes.length / v.length >= 0.7 && apart.length >= 3 ? 'visivel' : v.length >= 8 && yes.length / v.length < 0.4 ? 'recusada' : 'em avaliação' };
}
export const liveNote = (x: Ctx, post: string) => {const p=x.db.posts.get(post);if(!notePost(x,p))return;const n=x.db.notes.by('post',post).find(k=>noteVisible(x,k,p)&&noteStatus(x,k).state==='visivel');return n&&{id:n.id,text:n.text,source:n.source};};

export const tellStaff = (x: Ctx, ...more: string[]) => changed(x, [...x.db.users.all().filter((u) => u.role !== 'pessoa').map((u) => u.id), ...more], 'mod', 'posts', 'me');
/** Põe as coisas como estavam antes da decisão. O que foi apagado numa conversa já não existe e não volta. */
export function undo(x: Ctx, r: T.ReportRow) {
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
export const DO = ['nada', 'avisar', 'sensivel', 'remover', 'suspender7', 'suspender30', 'encerrar'] as const;
export const LABEL: Record<(typeof DO)[number], string> = { nada: 'Sem problema', avisar: 'Aviso', sensivel: 'Marcado como sensível', remover: 'Conteúdo removido', suspender7: 'Conta suspensa 7 dias', suspender30: 'Conta suspensa 30 dias', encerrar: 'Conta encerrada' };

// Uma medida agrupada tem uma só origem. A revisão não pode envolver pessoas impedidas em qualquer caso do grupo.
export const reversalCases = (x: Ctx, source: T.ReportRow) => {
  const root = source.actionCase ? need(x.db.reports.get(source.actionCase), 'A decisão original já não existe.') : source;
  if (root.actionCase || root.state !== 'fechada' || root.owner !== source.owner || root.target !== source.target || root.decision !== source.decision) return ban('A decisão original precisa de revisão.');
  const group = x.db.reports.by('target',root.target).filter(k => (k.id === root.id || k.actionCase === root.id) && k.state === 'fechada' && k.decision === root.decision);
  if (!group.length || group.some(k => k.owner !== root.owner || k.what !== root.what || k.reason !== root.reason || !canReadCase(x,k) || k.up && !boss(x) || k.mod === x.me)) return ban('É necessária revisão independente dos casos associados.');
  return group;
};
export const recordReversal = (x: Ctx, group: T.ReportRow[], why: string) => {
  for (const k of group) {
    const log = [...k.log ?? [], {at:x.now,who:x.me,what:`Medida anterior: ${LABEL[k.decision as (typeof DO)[number]]}; ${decisionExplanation(k)}`}, {at:x.now,who:x.me,what:'Decisão anterior anulada'}];
    x.db.reports.patch(k.id,{decision:'nada', decisionWhy:why, log});
    if (!k.auto && k.by !== 'sistema' && k.by !== 'fora') notify(as(x,'sistema'),k.by,'moderacao',{href:'/definicoes/casos',key:`revisao:${k.id}`,text:'A decisão sobre a tua denúncia foi revista. Consulta o historial.'});
  }
};
// A autorização é aplicada também a metadados de casos relacionados: a triagem não é uma via lateral para casos de menores.
export const canReadCase = (x: Ctx, r: T.ReportRow) => !caseParty(x, r, x.me) && (r.reason !== 'menores' || staffAllowed(x, 'minors'));
