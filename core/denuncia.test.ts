// Denunciar sem conta: o que entra, quem o vê, o que se responde e quando se esquece.
import { describe, expect, it } from 'vitest';
import { authCall, createVault, type AuthEnv, type AuthIn, type AuthName, type AuthOut } from './auth';
import type { Ctx, Env } from './ctx';
import { call, type In, type OpName, type Out } from './index';
import { forgetReports } from './mod';
import { createUser } from './people';
import { createDb } from './store';
import { TERMS } from './terms';

const DAY = 864e5, SITE = 'https://largo.test';
function world() {
  const emitted:string[][]=[],db = createDb(), vault = createVault(), mails: { to: string; subject: string; body: string }[] = []; let now = Date.UTC(2026, 5, 10, 12), tokens: string[] = [];
  const env: Env = { online: () => false, emit: (to) => {emitted.push(to);}, push: () => {}, dropMedia: () => {}, limits: false, after: () => {}, write: (to, subject, body) => { mails.push({ to, subject, body }); } };
  const ctx = (me = ''): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => call(ctx(me), name, input) as Promise<Out<K>>;
  const a = (): AuthEnv => ({ x: ctx(), vault, methods: { email: false } as never, tokens, set: (t) => { tokens = t; }, ua: '', ip: '1', origin: SITE, site: 'Largo', hash: async (p) => p, verify: async (p, h) => p === h, deliver: async () => {}, hit: () => {}, closed: () => {}, passkeys: () => { throw new Error('não'); } });
  const open = <K extends AuthName>(name: K, input: AuthIn<K>) => authCall(a(), name, input) as Promise<AuthOut<K>>;
  ['ana', 'rui'].forEach((h) => createUser(ctx(), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h })); db.users.patch('ana', { role: 'admin' });
  return { db, as, open, mails, emitted, ctx, pass: (d: number) => { now += d * DAY; } };
}
const GOOD = { reason: 'burla' as const, note: 'Pede dinheiro em nome de outra pessoa.', name: 'Eva Lopes', email: 'eva@mail.test', good: true };

describe('denunciar sem conta', () => {
  it('chega à equipa, com quem denunciou, e a pessoa denunciada não fica a saber quem foi', async () => {
    const w = world(), { id } = (await w.as('rui', 'publish', { text: 'Manda-me um código', audience: 'publico', media: [] })) as { id: string };
    const { code } = await w.open('denounce', { ...GOOD, link: `${SITE}/p/${id}` }); expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/); expect(w.mails[0]).toMatchObject({ to: 'eva@mail.test' }); expect(w.mails[0]!.body).toContain(code);
    expect(JSON.stringify([...w.db.reports.all()])).not.toContain(code); const [r] = await w.as('ana', 'getReports', { state: 'aberta' }); expect(r).toMatchObject({ what: 'publicacao', href: `/p/${id}`, outside: { name: 'Eva Lopes', email: 'eva@mail.test' } }); expect(r!.by).toBeUndefined(); expect(r!.outside).not.toHaveProperty('code');
    expect(await w.open('denounced', { code })).toMatchObject({ state: 'aberta', acted: false }); await w.as('ana', 'decide', { id: r!.id, do: 'remover', why: 'É uma burla.' });
    expect(await w.open('denounced', { code: code.toLowerCase().replaceAll('-', ' ') })).toMatchObject({ state: 'fechada', acted: true }); expect(w.mails[1]).toMatchObject({ to: 'eva@mail.test' }); expect(w.mails[1]!.body).toContain('tomámos medidas');
    expect(JSON.stringify([await w.as('rui', 'getMyCases', undefined as never), await w.as('rui', 'getNotices', {} as never), await w.as('rui', 'exportData', {})])).not.toMatch(/eva@mail|Eva Lopes/);
  });
  it('aceita perfis e encontros, com ou sem o endereço completo, e retira um encontro', async () => {
    const w = world(); await w.open('denounce', { ...GOOD, link: 'largo.test/perfil/RUI?x=1' }); await w.open('denounce', { ...GOOD, link: '/RedeSocial/perfil/rui' }); w.db.events.put({ id: 'ev1', name: 'Festa', about: 'falsa', at: 9e15, place: 'Braga', host: 'rui', audience: 'publico', made: 0, tone: 0 }); await w.open('denounce', { ...GOOD, link: `${SITE}/eventos/ev1` });
    const rows = await w.as('ana', 'getReports', { state: 'aberta' }); expect(rows.map((r) => r.what).sort()).toEqual(['evento', 'pessoa', 'pessoa']); await w.as('ana', 'decide', { id: rows.find((r) => r.what === 'evento')!.id, do: 'remover', why: 'Não existe.' }); expect(w.db.events.get('ev1')!.cancelled).toBe(true);
  });
  it('ligações de revisão não se confundem com o alvo normal, nem saem do prefixo da fixture',async()=>{
    const normal=world(),review=world();review.ctx().env.reviewPrefix=true;
    const valid=SITE+'/__lusorae_review/app/perfil/rui?fixture=1';
    for(const link of [valid,SITE+'/%5f_lusorae_review/app/perfil/rui'])await expect(normal.open('denounce',{...GOOD,link})).rejects.toThrow(/ligação/);
    expect(normal.db.reports.size).toBe(0);
    for(const link of [SITE+'/perfil/rui',SITE+'/__lusorae_review/perfil/rui',SITE+'/__lusorae_review/app/extra/perfil/rui','https://other.invalid/__lusorae_review/app/perfil/rui','http://largo.test/__lusorae_review/app/perfil/rui'])await expect(review.open('denounce',{...GOOD,link})).rejects.toThrow(/ligação/);
    expect(review.db.reports.size).toBe(0);
    await review.open('denounce',{...GOOD,link:valid});expect(review.db.reports.by('owner','rui')).toHaveLength(1);
    await normal.open('denounce',{...GOOD,link:SITE+'/perfil/rui'});expect(normal.db.reports.by('owner','rui')).toHaveLength(1);
  });
  it('recusa ligações de fora ou para o que não existe, e quem não se identifica, menos em abuso de menores', async () => {
    const w = world(); for (const link of ['https://outro.test/perfil/rui', `${SITE}/p/nada`, `${SITE}/perfil/ninguem`, `${SITE}/mensagens/x`, 'javascript:alert(1)', 'olá mundo']) await expect(w.open('denounce', { ...GOOD, link })).rejects.toThrow(/ligação/);
    const link = `${SITE}/perfil/rui`, { name: _n, email: _e, ...anon } = GOOD; await expect(w.open('denounce', { ...anon, link })).rejects.toThrow(/email/); await expect(w.open('denounce', { ...GOOD, link, good: false })).rejects.toThrow(/verdade/); await expect(w.open('denounce', { ...GOOD, link, email: 'errado' })).rejects.toThrow(/email/); expect(w.db.reports.size).toBe(0);
    await w.open('denounce', { ...anon, link, reason: 'menores' }); expect(w.db.reports.size).toBe(1); await expect(w.open('denounced', { code: 'AAAA-AAAA-AAAA' })).rejects.toThrow(/código/);
  });
  it('deixa juntar informação com o código, enquanto o caso está aberto', async () => {
    const w = world(), { code } = await w.open('denounce', { ...GOOD, link: '/perfil/rui' }), more = { code: code.toLowerCase(), text: 'Voltou a pedir dinheiro ontem.' }; await w.open('denounceMore', more);
    const [r] = await w.as('ana', 'getReports', { state: 'aberta' }); expect(JSON.stringify(r)).toContain(more.text); await expect(w.open('denounceMore', { ...more, code: 'AAAA-AAAA-AAAA' })).rejects.toThrow('código');
    await w.as('ana', 'decide', { id: r!.id, do: 'nada', why: 'Sem evidência suficiente após análise' }); await expect(w.open('denounceMore', more)).rejects.toThrow('decidida');
  });
  it('juntar informação anónima de proteção infantil atualiza só fila autorizada sem duplicar, revelar código ou enviar email',async()=>{
    const w=world();createUser(w.ctx(),{name:'Eva',handle:'eva',birth:'1990-01-01',id:'eva'});w.db.users.patch('eva',{role:'moderador'});
    const {code}=await w.open('denounce',{reason:'menores',note:'Relato sintético inicial de proteção infantil',good:true,link:'/perfil/rui'});
    const initial=w.db.reports.by('by','fora')[0]!;w.emitted.length=0;
    const info={code,text:'Informação sintética adicional sem contacto pessoal'};
    await w.open('denounceMore',info);await w.open('denounceMore',info);
    expect(w.emitted).toEqual([['ana']]);expect(w.mails).toEqual([]);
    expect(w.db.reports.by('by','fora')).toHaveLength(1);expect(w.db.reports.get(initial.id)).toMatchObject({due:initial.due,weight:initial.weight,talk:[{by:'pessoa',text:info.text}]});
    expect(await w.as('eva','getReports',{state:'aberta'})).toEqual([]);
    expect(JSON.stringify(await w.open('denounced',{code}))).not.toContain(info.text);
  });
  it('permite um recurso sem conta só pelo código, preserva a confidencialidade e reabre sem sanção', async () => {
    const w=world(); createUser(w.ctx(),{id:'sol',handle:'sol',birth:'1990-01-01',name:'Sol'}); w.db.users.patch('sol',{role:'admin'});
    const {id:post}=await w.as('rui','publish',{text:'Texto sintético',audience:'publico',media:[]});
    const {code}=await w.open('denounce',{...GOOD,link:`/p/${post}`});
    const id=w.db.reports.by('by','fora')[0]!.id, text='Existe contexto que falta analisar.';
    await expect(w.open('denounceAppeal',{code,text})).rejects.toThrow();
    await w.as('ana','decide',{id,do:'nada',why:'Não identificámos infração'});
    await expect(w.open('denounceAppeal',{code:'AAAA-AAAA-AAAA',text})).rejects.toThrow(/código/);
    expect(await w.open('denounceAppeal',{code,text})).toMatchObject({why:'Não identificámos infração',appeal:{state:'aberto'}});
    await expect(w.open('denounceAppeal',{code,text})).rejects.toThrow(/Já recorreste/);
    const [a]=await w.as('sol','getAppeals',undefined as never); expect(a).toMatchObject({reporter:true,external:true,report:id});
    await expect(w.as('ana','answerAppeal',{id:a!.id,on:true,answer:'Rever novamente'})).rejects.toThrow();
    await w.as('sol','answerAppeal',{id:a!.id,on:true,answer:'Rever novamente'});
    const state=await w.open('denounced',{code}); expect(state).toMatchObject({state:'aberta',acted:false,appeal:{state:'aceite'}});
    expect(JSON.stringify(state)).not.toMatch(/Eva Lopes|eva@mail|Text[oO] sintético/);
    expect(w.db.posts.get(post)?.status).toBe('publicado'); expect((await w.as('rui','getMyCases',undefined as never)).received).toEqual([]);
  });
  it('preserva decisão e código enquanto recurso estiver pendente e após resposta tardia',async()=>{
    const w=world();createUser(w.ctx(),{name:'Sol',handle:'sol',birth:'1990-01-01',id:'sol'});w.db.users.patch('sol',{role:'admin'});
    const {code}=await w.open('denounce',{...GOOD,link:'/perfil/rui'}),r=w.db.reports.all()[Symbol.iterator]().next().value!;
    await w.as('ana','decide',{id:r.id,do:'nada',why:'Sem evidência suficiente após análise'});
    w.pass(729);await w.open('denounceAppeal',{code,text:'Peço nova análise fundamentada'});w.pass(3);forgetReports(w.ctx());
    expect(await w.open('denounced',{code})).toMatchObject({state:'fechada',appeal:{state:'aberto'}});expect(w.db.reports.get(r.id)?.outside?.email).toBeUndefined();
    const appeal=w.db.appeals.by('report',r.id)[0]!;await w.as('sol','answerAppeal',{id:appeal.id,on:false,answer:'Mantida após análise independente'});
    w.pass(1);forgetReports(w.ctx());expect(await w.open('denounced',{code})).toMatchObject({appeal:{state:'recusado'}});
    w.pass(730);forgetReports(w.ctx());expect(w.db.reports.has(r.id)).toBe(false);expect(w.db.appeals.has(appeal.id)).toBe(false);
  });
  it('esquece o contacto seis meses depois da decisão e a denúncia ao fim de dois anos', async () => {
    const w = world(), { code } = await w.open('denounce', { ...GOOD, link: '/perfil/rui' }), id = w.db.reports.all()[Symbol.iterator]().next().value!.id; w.pass(400); forgetReports(w.ctx()); expect(w.db.reports.get(id)!.outside!.email).toBe('eva@mail.test');
    await w.as('ana', 'decide', { id, do: 'nada', why: 'Sem evidência suficiente após análise' }); w.pass(183); forgetReports(w.ctx()); expect(Object.keys(w.db.reports.get(id)!.outside!)).toEqual(['code']); expect(await w.open('denounced', { code })).toMatchObject({ state: 'fechada', acted: false }); w.pass(548); forgetReports(w.ctx()); expect(w.db.reports.size).toBe(0);
  });
});

describe('termos', () => {
  it('aceitação explícita e aviso de alteração são registos diferentes', async () => {
    const w = world(), told = async (h: string) => w.db.notices.by('user', h).filter((n) => n.kind === 'termos').length, { user } = await w.open('register', { name: 'Gil', handle: 'gil', birth: '1990-01-01', contact: 'gil@mail.test', password: 'segredo-gil', termsVersion:TERMS }) as { user: string };
    expect(w.db.users.get(user)!.termsAccepted!.v).toBe(TERMS); await w.open('state', undefined as never); expect(await told(user)).toBe(0);
    const old={v:'antiga',at:0}; w.db.users.patch(user,{termsAccepted:old,terms:{v:TERMS,at:0},settings:{...w.db.users.get(user)!.settings,avisos:{...w.db.users.get(user)!.settings.avisos,sistema:false}}});
    await w.open('state', undefined as never); await w.open('state', undefined as never);
    expect(await told(user)).toBe(1); expect(w.db.notices.by('user',user).find(n=>n.kind==='termos')?.href).toBe('/termos?desde=antiga#alteracoes'); expect(w.db.users.get(user)!.termsAccepted).toEqual(old); expect(w.db.users.get(user)!.termsNotice?.v).toBe(TERMS);
    w.db.users.patch(user,{termsAccepted:undefined,termsNotice:undefined});
    await w.open('state', undefined as never); expect(w.db.users.get(user)!.termsAccepted).toBeUndefined();
  });
});
