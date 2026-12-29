import { describe, expect, it } from 'vitest';
import type { Ctx, Env } from './ctx';
import { call, type In, type OpName, type Out } from './index';
import { createUser, eraseUser } from './people';
import { halt } from './site';
import { createDb } from './store';
import { tick } from './tick';

const D = 864e5, T0 = Date.UTC(2026, 11, 10, 12), nil = undefined as never;
function world() {
  const db = createDb(); let now = T0, closed: string[] = [];
  const env: Env = { online: (u) => u === 'rui', emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: () => {}, signOut: (u) => { closed.push(u); return 2; }, access: () => ({ sessions: 2, two: false }), status: () => ({ kind: 'servidor', since: T0, store: 'SQLite', services: [] }) };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => { now += 1000; return call(ctx(me), name, input) as Promise<Out<K>>; };
  for (const h of ['ana', 'rui', 'eva', 'gil', 'zex']) createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h });
  db.users.patch('ana', { role: 'admin' }); db.users.patch('eva', { role: 'moderador' });
  return { db, as, ctx, closed, pass: (ms: number) => { now += ms; }, tick: () => tick(ctx('sistema')), now: () => now };
}
const post = { text: 'Bom dia', audience: 'publico' as const, media: [] }, GROUP = { name: 'Caminhadas', about: '', topic: '', privacy: 'publico' as const, rules: [], askJoin: false, askPost: false, tone: 0 };
const list = { q: '', show: 'todas' as const, sort: 'novas' as const, take: 50 };

describe('quem entra no painel', () => {
  it('quem não é da equipa não lê nem mexe em nada', async () => {
    const w = world(), asks: [OpName, unknown][] = [['getPanel', { days: 7 }], ['getAccounts', list], ['getAccount', { who: 'gil' }], ['getClubs', { q: '', show: 'todas', take: 9 }], ['getTeam', nil], ['getLog', { q: '', take: 9 }], ['getSite', nil], ['getSystem', nil], ['suspendAccount', { who: 'gil', days: '7', reason: 'spam', why: 'Porque sim' }], ['staffNote', { who: 'gil', text: 'Uma nota' }], ['endSessions', { who: 'gil' }], ['setNotice', { text: 'Olá a todos' }], ['setBrake', { id: 'publicar', on: true, why: 'Porque sim' }], ['setRole', { who: 'gil', role: 'admin' }]];
    for (const [op, i] of asks) await expect(w.as('rui', op as 'getPanel', i as never), op).rejects.toMatchObject({ code: 'proibido' }); expect(w.db.audit.size).toBe(0); expect(w.db.site.size).toBe(0);
  });
  it('quem modera vê a rede, mas não mexe na equipa, na máquina nem no que é de todos', async () => {
    const w = world(); expect((await w.as('eva', 'getPanel', { days: 7 })).people).toBe(5); expect((await w.as('eva', 'getAccount', { who: 'gil' })).access).toBeUndefined(); expect((await w.as('ana', 'getAccount', { who: 'gil' })).access).toEqual({ sessions: 2, two: false });
    for (const go of [w.as('eva', 'getSystem', nil), w.as('eva', 'setBrake', { id: 'contas', on: true, why: 'Muitos robôs' }), w.as('eva', 'setNotice', { text: 'Olá a todos' }), w.as('eva', 'endSessions', { who: 'gil' }), w.as('eva', 'setRole', { who: 'gil', role: 'moderador' }), w.as('eva', 'suspendAccount', { who: 'ana', days: '7', reason: 'spam', why: 'Tentativa' }), w.as('ana', 'suspendAccount', { who: 'ana', days: '7', reason: 'spam', why: 'Tentativa' })]) await expect(go).rejects.toMatchObject({ code: 'proibido' });
  });
});

describe('independência de casos equivalentes', () => {
  it('uma denúncia equivalente impede consultar, atribuir e decidir a medida como membro da equipa', async () => {
    const w=world(), {id}=await w.as('rui','publish',post);
    const input={what:'publicacao' as const,target:id,reason:'spam' as const,note:'Relato sintético'};
    await w.as('gil','report',input);
    const original=w.db.reports.by('by','gil')[0]!;
    await w.as('eva','setCase',{id:original.id,take:true});
    expect(w.db.reports.get(original.id)?.on).toBe('eva');
    await w.as('eva','report',input);
    const own=w.db.reports.by('by','eva')[0]!;
    expect((await w.as('eva','getReports',{state:'aberta'})).map(r=>r.id)).not.toContain(original.id);
    expect((await w.as('eva','getMyCases',nil)).sent.map(r=>r.id)).toContain(own.id);
    const listed=(await w.as('ana','getReports',{state:'aberta'})).find(r=>r.id===original.id)!;
    expect(listed.on).toBeUndefined();
    await expect(w.as('ana','setCase',{id:original.id,to:'eva'})).rejects.toMatchObject({code:'proibido'});
    await expect(w.as('eva','setCase',{id:original.id,take:true})).rejects.toMatchObject({code:'proibido'});
    await expect(w.as('eva','decide',{id:original.id,do:'nada',why:'Fundamentação de teste'})).rejects.toMatchObject({code:'proibido'});
    expect(w.db.reports.get(original.id)?.state).toBe('aberta');
    expect(w.db.reports.get(own.id)?.state).toBe('aberta');
    await w.as('ana','decide',{id:original.id,do:'nada',why:'Revisão por pessoa independente'});
    expect(w.db.reports.get(original.id)).toMatchObject({state:'fechada',mod:'ana'});
    expect(w.db.reports.get(own.id)).toMatchObject({state:'fechada',mod:'ana',actionCase:original.id});
    await w.as('gil','appeal',{report:original.id,text:'Peço revisão desta decisão.'});
    const appeal=w.db.appeals.by('report',original.id)[0]!;
    expect((await w.as('eva','getAppeals',nil)).map(a=>a.id)).not.toContain(appeal.id);
    await expect(w.as('eva','answerAppeal',{id:appeal.id,on:false,answer:'Fundamentação de teste'})).rejects.toMatchObject({code:'proibido'});
    expect(w.db.appeals.get(appeal.id)?.state).toBe('aberto');
  });
});

describe('contas', () => {
  it('uma suspensão direta avisa, fecha a porta, dá direito a recurso e fica no registo', async () => {
    const w = world(); await w.as('eva', 'suspendAccount', { who: 'gil', days: '7', reason: 'assedio', why: 'Insultou várias pessoas.' }); await expect(w.as('gil', 'publish', post)).rejects.toThrow(/suspensa até/); await expect(w.as('eva', 'suspendAccount', { who: 'gil', days: '30', reason: 'assedio', why: 'Outra vez aqui.' })).rejects.toMatchObject({ code: 'conflito' });
    const [c] = (await w.as('gil', 'getMyCases', nil)).received; expect(c!.why).toBe('Insultou várias pessoas.'); expect(w.db.reports.get(c!.id)?.decisionWhy).toBe(c!.why); w.db.reports.patch(c!.id,{decisionWhy:undefined}); expect((await w.as('gil','getMyCases',nil)).received[0]?.why).toBe(c!.why); await w.as('gil', 'appeal', { report: c!.id, text: 'Não fui eu que escrevi aquilo.' }); const [a] = await w.as('ana', 'getAppeals', nil); await w.as('ana', 'answerAppeal', { id: a!.id, on: true, answer: 'Tens razão.' }); await w.as('gil', 'publish', post);
    expect((await w.as('ana', 'getLog', { q: 'suspensa', who: 'eva', take: 9 })).items[0]!.on).toMatchObject({ who: 'gil' });
  });
  it('acabado o prazo, a conta volta a contar como ativa', async () => { const w = world(); await w.as('eva', 'suspendAccount', { who: 'gil', days: '7', reason: 'spam', why: 'Publicidade repetida.' }); expect((await w.as('eva', 'getAccounts', { ...list, show: 'suspensas' })).total).toBe(1); w.pass(8 * D); expect((await w.as('eva', 'getAccounts', { ...list, show: 'suspensas' })).total).toBe(0); expect((await w.as('eva', 'getAccount', { who: 'gil' })).status).toBe('ativa'); });
  it('levantar a suspensão não acorda uma conta que a pessoa desativou', async () => { const w = world(); w.db.users.patch('gil', { status: 'desativada' }); await expect(w.as('ana', 'liftSuspension', { who: 'gil', why: 'Revisão do caso' })).rejects.toMatchObject({ code: 'proibido' }); expect(w.db.users.get('gil')!.status).toBe('desativada'); });
  it('atalho exige decisão ativa inequívoca, justificação e outra pessoa com ambas as permissões', async () => {
    const w = world(), lift = { who: 'gil', why: 'Erro confirmado na revisão.' };
    await w.as('eva','suspendAccount',{who:'gil',days:'7',reason:'assedio',why:'Decisão original'});
    const r = w.db.reports.by('owner','gil')[0]!;
    expect(r.appliedUntil).toBe(w.db.users.get('gil')!.until);
    expect((await w.as('eva','getAccount',{who:'gil'})).canLiftSuspension).toBe(false);
    await expect(w.as('eva','liftSuspension',lift)).rejects.toMatchObject({code:'proibido'});
    w.db.users.patch('zex',{role:'moderador',staffRoles:['preset-seg']});
    await expect(w.as('zex','liftSuspension',lift)).rejects.toMatchObject({code:'proibido'});
    await expect(w.as('ana','liftSuspension',{...lift,why:'  '})).rejects.toMatchObject({code:'invalido'});
    expect((await w.as('ana','getAccount',{who:'gil'})).canLiftSuspension).toBe(true);
    await w.as('ana','liftSuspension',lift); expect(w.db.users.get('gil')!.status).toBe('ativa');
    expect(w.db.reports.get(r.id)?.log?.map(k=>k.what).join(' ')).toContain('Decisão original');
    expect((await w.as('gil','getMyCases',nil)).received[0]).toMatchObject({decision:'Suspensão levantada',restored:true,why:lift.why});
    await expect(w.as('ana','liftSuspension',lift)).rejects.toMatchObject({code:'proibido'});
  });
  it('atalho recusa encerramento, ausência de origem, ambiguidades, escalamento e recursos pendentes', async () => {
    const w = world(), lift = { who:'gil', why:'Revisão independente' };
    w.db.users.patch('gil',{status:'suspensa',until:undefined});
    await expect(w.as('ana','liftSuspension',lift)).rejects.toMatchObject({code:'proibido'});
    w.db.users.patch('gil',{status:'suspensa',until:w.now()+7*D});
    await expect(w.as('ana','liftSuspension',lift)).rejects.toMatchObject({code:'proibido'});
    w.db.users.patch('gil',{status:'ativa',until:undefined});
    await w.as('eva','suspendAccount',{who:'gil',days:'7',reason:'spam',why:'Decisão original'});
    const r=w.db.reports.by('owner','gil')[0]!;
    w.db.reports.put({...r,id:'ambigua'});
    await expect(w.as('ana','liftSuspension',lift)).rejects.toMatchObject({code:'proibido'});
    w.db.reports.del('ambigua');
    w.db.reports.patch(r.id,{up:true});
    w.db.users.patch('zex',{role:'moderador',staffRoles:['preset-senior']});
    await expect(w.as('zex','liftSuspension',lift)).rejects.toMatchObject({code:'proibido'});
    w.db.reports.patch(r.id,{up:false,appliedUntil:undefined}); // Caso direto legado, reconstrução inequívoca.
    expect((await w.as('ana','getAccount',{who:'gil'})).canLiftSuspension).toBe(true);
    await w.as('gil','appeal',{report:r.id,text:'Peço que esta decisão seja revista.'});
    await expect(w.as('ana','liftSuspension',lift)).rejects.toMatchObject({code:'proibido'});
    expect(w.db.users.get('gil')!.status).toBe('suspensa');
  });
  it('o atalho não revela nem levanta decisões de proteção de menores sem capacidade específica', async () => {
    const w=world(), lift={who:'gil',why:'Fundamentação de teste'};
    await w.as('ana','suspendAccount',{who:'gil',days:'7',reason:'menores',why:'Motivo de teste'});
    w.db.users.patch('eva',{staffRoles:['preset-senior']});
    expect((await w.as('eva','getAccount',{who:'gil'})).canLiftSuspension).toBe(false);
    await expect(w.as('eva','liftSuspension',lift)).rejects.toMatchObject({code:'proibido'});
    w.db.users.patch('eva',{staffRoles:['preset-menores']});
    await w.as('eva','liftSuspension',lift); expect(w.db.users.get('gil')!.status).toBe('ativa');
  });
  it('revisão formal não permite auto-revisão mesmo sem outro moderador nem levanta uma medida diferente', async () => {
    const w=world();
    await w.as('eva','suspendAccount',{who:'gil',days:'7',reason:'spam',why:'Decisão original'});
    const r=w.db.reports.by('owner','gil')[0]!;
    w.db.users.patch('ana',{role:'pessoa'});
    await expect(w.as('eva','restoreCase',{id:r.id,why:'Revisão própria'})).rejects.toMatchObject({code:'proibido'});
    await expect(w.as('eva','reviewCase',{id:r.id,why:'Revisão própria'})).rejects.toMatchObject({code:'proibido'});
    w.db.users.patch('ana',{role:'admin'});
    const until=w.db.users.get('gil')!.until!+D;
    w.db.users.patch('gil',{until});
    await w.as('ana','restoreCase',{id:r.id,why:'Decisão anterior corrigida'});
    expect(w.db.users.get('gil')).toMatchObject({status:'suspensa',until});
  });
  it('procura por nome ou @, e as notas internas saem com a conta', async () => {
    const w = world(); expect((await w.as('eva', 'getAccounts', { ...list, q: '@GIL' })).items.map((u) => u.person.id)).toEqual(['gil']); await w.as('eva', 'staffNote', { who: 'gil', text: 'Pediu ajuda com a conta.' }); const [n] = (await w.as('ana', 'getAccount', { who: 'gil' })).notes; expect(n!.text).toBe('Pediu ajuda com a conta.'); eraseUser(w.ctx('gil'), 'gil'); expect(w.db.staffNotes.size).toBe(0); expect((await w.as('ana', 'getLog', { q: '', take: 9 })).items).toHaveLength(1);
  });
  it('termina sessões e muda cargos, e os casos de quem sai ficam livres', async () => {
    const w = world(); expect(await w.as('ana', 'endSessions', { who: 'gil' })).toEqual({ n: 2 }); expect(w.closed).toEqual(['gil']); const { id } = await w.as('rui', 'publish', post); await w.as('gil', 'report', { what: 'publicacao', target: id, reason: 'spam', note: '' }); const [r] = await w.as('eva', 'getReports', { state: 'aberta' }); await w.as('eva', 'setCase', { id: r!.id, take: true }); expect((await w.as('ana', 'getTeam', nil)).find((k) => k.person.id === 'eva')!.open).toBe(1);
    await w.as('ana', 'setRole', { who: 'eva', role: 'pessoa' }); expect(w.db.reports.get(r!.id)!.on).toBeUndefined(); w.db.users.patch('zex', { birth: '2010-01-01' }); await expect(w.as('ana', 'setRole', { who: 'zex', role: 'moderador' })).rejects.toThrow(/18/); expect((await w.as('ana', 'getLog', { q: 'equipa', take: 9 })).total).toBe(1);
  });
});

describe('o que é de todos', () => {
  it('em pausa, ninguém publica a não ser a equipa, e acaba sozinha', async () => {
    const w = world(); await w.as('ana', 'setBrake', { id: 'publicar', on: true, why: 'Estamos a arrumar a casa.', hours: 1 }); const { id } = await w.as('ana', 'publish', post); for (const go of [w.as('rui', 'publish', post), w.as('rui', 'comment', { post: id, text: 'Olá' })]) await expect(go).rejects.toThrow(/arrumar a casa/); await w.as('rui', 'publish', { ...post, draft: true }); await w.as('rui', 'react', { id, kind: 'gosto' } as never);
    expect((await w.as('rui', 'getMe', nil)).site).toEqual([{ id: 'publicar', text: expect.stringContaining('arrumar a casa'), fixed: true }]); w.pass(2 * 36e5); await w.as('rui', 'publish', post); expect((await w.as('rui', 'getMe', nil)).site).toBeUndefined();
  });
  it('o que estava marcado espera pelo fim da pausa', async () => { const w = world(), { id } = await w.as('rui', 'publish', { ...post, at: w.now() + D }); await w.as('ana', 'setBrake', { id: 'publicar', on: true, why: 'Estamos a arrumar a casa.' }); w.pass(2 * D); w.tick(); expect(w.db.posts.get(id)!.status).toBe('agendado'); await w.as('ana', 'setBrake', { id: 'publicar', on: false, why: '' }); w.tick(); expect(w.db.posts.get(id)!.status).toBe('publicado'); });
  it('sem contas novas nem ficheiros quando estão em pausa', async () => { const w = world(); await w.as('ana', 'setBrake', { id: 'contas', on: true, why: 'Voltamos já.' }); await w.as('ana', 'setBrake', { id: 'ficheiros', on: true, why: 'Voltamos já.' }); expect(() => halt(w.ctx(''), 'contas')).toThrow(/Voltamos já/); expect(() => halt(w.ctx('rui'), 'ficheiros')).toThrow(); expect(() => halt(w.ctx('ana'), 'ficheiros')).not.toThrow(); expect((await w.as('rui', 'getMe', nil)).site!.map((k) => k.id)).toEqual(['ficheiros']); });
  it('o aviso chega a toda a gente, só leva a páginas do Largo e sai quando se apaga', async () => { const w = world(); for (const href of ['https://mau.pt', '//mau.pt', 'javascript:x']) await expect(w.as('ana', 'setNotice', { text: 'Olá a todos', href })).rejects.toThrow(/Lusorae/); await w.as('ana', 'setNotice', { text: 'Hoje há festa.', href: '/eventos' }); expect((await w.as('gil', 'getMe', nil)).site![0]).toMatchObject({ text: 'Hoje há festa.', href: '/eventos' }); await w.as('ana', 'setNotice', { text: '' }); expect((await w.as('gil', 'getMe', nil)).site).toBeUndefined(); });
  it('uma comunidade em pausa lê-se, não se escreve, e volta ao que era', async () => {
    const w = world(), { id } = await w.as('rui', 'createGroup', GROUP as In<'createGroup'>), p = await w.as('rui', 'publish', { ...post, group: id }); await w.as('eva', 'freezeGroup', { id, on: true, why: 'Muitas discussões seguidas.' });
    for (const go of [w.as('rui', 'publish', { ...post, group: id }), w.as('gil', 'comment', { post: p.id, text: 'Olá' }), w.as('gil', 'joinGroup', { id })]) await expect(go).rejects.toThrow(/discussões/); expect((await w.as('rui', 'getPost', { id: p.id })).text).toBe('Bom dia'); expect((await w.as('rui', 'getGroup', { id })).frozen).toMatch(/discussões/); expect((await w.as('eva', 'getClubs', { q: '', show: 'pausa', take: 9 })).items[0]!.name).toBe('Caminhadas'); await w.as('eva', 'freezeGroup', { id, on: false, why: '' }); await w.as('gil', 'joinGroup', { id });
  });
});

describe('números', () => {
  it('somam o período certo e comparam com o anterior', async () => {
    const w = world(); await w.as('rui', 'publish', post); w.pass(10 * D); await w.as('rui', 'publish', post); await w.as('gil', 'publish', post); const p = await w.as('eva', 'getPanel', { days: 7 }), m = p.metrics.find((k) => k.id === 'publicacoes')!; expect([m.total, m.before]).toEqual([2, 1]); expect(m.now).toHaveLength(7); expect(m.now.at(-1)).toBe(2); expect(p.days).toHaveLength(7); expect(p.online).toBe(1); expect(p.week.flat().reduce((a, b) => a + b)).toBe(2);
  });
  it('medem o tempo de resposta da equipa e nunca levam conversas nem contactos', async () => {
    const w = world(), { id } = await w.as('rui', 'publish', { ...post, text: 'segredo-do-rui' }); await w.as('gil', 'report', { what: 'publicacao', target: id, reason: 'spam', note: '' }); expect((await w.as('eva', 'getPanel', { days: 7 })).queue).toMatchObject({ open: 1, free: 1 }); w.pass(2 * 36e5); const [r] = await w.as('eva', 'getReports', { state: 'aberta' }); await w.as('eva', 'decide', { id: r!.id, do: 'nada', why: 'Sem evidência suficiente após análise' }); const p = await w.as('eva', 'getPanel', { days: 7 }); expect(p.care).toMatchObject({ decided: 1, day: 100 }); expect(Math.round(p.care.median! / 36e5)).toBe(2); expect(p.queue.open).toBe(0); expect(JSON.stringify([p, await w.as('ana', 'getSystem', nil)])).not.toContain('segredo-do-rui');
  });
});

it('fecho imposto pelo arranque é visível no painel e não permite retirar a pausa administrativa',async()=>{const w=world();w.ctx('ana').env.registrationClosedByConfig=true;const get=()=>w.as('ana','getSite',nil);expect((await get()).brakes.find(b=>b.id==='contas')).toMatchObject({forced:true});expect((await w.as('ana','getPanel',{days:7})).brakes).toContainEqual({id:'contas',name:'Criar contas novas',until:undefined});await w.as('ana','setBrake',{id:'contas',on:true,why:'Pausa adicional de ensaio.'});const original=w.db.site.get('contas'),audit=w.db.audit.size;await expect(w.as('ana','setBrake',{id:'contas',on:false,why:''})).rejects.toMatchObject({code:'proibido'});expect(w.db.site.get('contas')).toEqual(original);expect(w.db.audit.size).toBe(audit);w.ctx('ana').env.registrationClosedByConfig=false;await w.as('ana','setBrake',{id:'contas',on:false,why:''});expect(w.db.site.has('contas')).toBe(false);});
