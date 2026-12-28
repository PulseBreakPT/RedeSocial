// Mensagens, jogos, chamadas e salas: o que se junta à conversa de todos os dias.
import { describe, expect, it } from 'vitest';
import { landing, lettersOf, maskOf, missesOf } from './board';
import { call, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser } from './people';
import { createDb } from './store';
import { daily, tick } from './tick';
import type { Live } from './types';

const T0 = Date.UTC(2026, 5, 10, 12), H = 36e5, D = 24 * H;
function world(people = ['ana', 'rui', 'eva', 'gil']) {
  const db = createDb(), pushed:string[]=[], sent: { to: string[]; e: Live }[] = []; let now = T0;
  const env: Env = { online: () => false, emit: (to, e) => void sent.push({ to, e }), push: (to) => void pushed.push(to), dropMedia: () => {}, limits: false, after: () => {} };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => call(ctx(me), name, input) as Promise<Out<K>>;
  people.forEach((h) => createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h }));
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const file = (owner: string, kind: 'foto' | 'video' | 'audio' = 'foto') => { const id = `ficheiro${db.media.size}`; db.media.put({ id, owner, kind, mime: '', name: 'x', size: 9, at: now }); return { id, kind }; };
  const say = async (who: string, chat: string, text: string, more: Partial<In<'sendMessage'>> = {}) => { now += 1000; return (await as(who, 'sendMessage', { chat, text, ...more })).id; };
  const read = async (who: string, chat: string) => (await as(who, 'getMessages', { chat })).items;
  return { db, as, befriend, file, say, read, sent, pushed, daily:()=>daily(ctx('')), now: () => now, pass: (ms: number) => { now += ms; tick(ctx('')); } };
}
const pair = async () => { const w = world(); await w.befriend('ana', 'rui'); return { w, id: (await w.as('ana', 'openChat', { who: 'rui' })).id }; };

describe('mensagens', () => {
  it('repetição de envio não devolve uma mensagem que foi ocultada ou cujo histórico foi limpo',async()=>{
    const {w,id}=await pair(),input={chat:id,text:'Texto sintético',key:'repeticao-sintetica-123'};
    const first=await w.as('ana','sendMessage',input);
    expect((await w.as('ana','sendMessage',input)).id).toBe(first.id);
    await w.as('ana','deleteMessage',{id:first.id,all:false});
    expect(await w.read('ana',id)).toEqual([]);
    await expect(w.as('ana','sendMessage',input)).rejects.toMatchObject({code:'nada'});
    await expect(w.as('ana','editMessage',{id:first.id,text:'Não editar'})).rejects.toThrow();
    expect((await w.read('rui',id))[0]?.text).toBe(input.text);
    await w.as('ana','manyMessages',{ids:[first.id],do:'repor'});
    expect((await w.as('ana','sendMessage',input)).id).toBe(first.id);
    await w.as('ana','setChat',{id,clear:true});
    await expect(w.as('ana','sendMessage',input)).rejects.toMatchObject({code:'nada'});
    expect(w.db.messages.by('chat',id).filter(m=>m.id===first.id)).toHaveLength(1);
  });
  it('não devolve texto de uma mensagem temporária expirada antes da limpeza periódica',async()=>{
    const {w,id}=await pair(),input={chat:id,text:'Mensagem sintética',key:'temporaria-sintetica-123'};
    const m=await w.as('ana','sendMessage',input);w.db.messages.patch(m.id,{until:w.now()});
    expect((await w.read('ana',id)).some(x=>x.id===m.id)).toBe(false);
    await expect(w.as('ana','sendMessage',input)).rejects.toMatchObject({code:'nada'});
    await expect(w.as('ana','editMessage',{id:m.id,text:'Não editar'})).rejects.toThrow();
  });
  it('não permite reagendar depois de a conversa revogar autorização',async()=>{
    const {w,id}=await pair(),m=await w.say('ana',id,'Agendada',{at:w.now()+H});
    await w.as('rui','updateSettings',{mensagens:'ninguem'});
    await expect(w.as('ana','moveScheduled',{id:m,at:w.now()+2*H})).rejects.toThrow();
    await expect(w.as('ana','moveScheduled',{id:m})).rejects.toThrow();
    expect(w.db.messages.get(m)?.due).toBe(w.now()-1000+H);
    expect((await w.read('rui',id)).some(x=>x.id===m)).toBe(false);
  });
  it('não permite reagendar por identificador depois de sair do grupo',async()=>{
    const w=world();await w.befriend('ana','rui');const {id}=await w.as('ana','createChat',{name:'Grupo de teste',people:['rui']});await w.as('rui','answerGroupChat',{id,on:true});
    const m=await w.say('ana',id,'Mensagem de teste',{at:w.now()+H});await w.as('ana','leaveChat',{id});
    await expect(w.as('ana','moveScheduled',{id:m,at:w.now()+2*H})).rejects.toThrow();
    await expect(w.as('ana','moveScheduled',{id:m})).rejects.toThrow();
    expect(await w.as('ana','getScheduled',undefined)).toEqual([]);
  });
  it('localização de conversa nunca é reenviada e expira ou é revogada',async()=>{const {w,id}=await pair();const loc={lat:37.0123,lng:-7.0123,live:1};const m=await w.say('ana',id,'',{place:loc});expect((await w.read('rui',id)).find(k=>k.id===m)?.place).toBeTruthy();await expect(w.as('rui','forward',{id:m,to:[id]})).rejects.toThrow();w.pass(60e3);expect((await w.read('rui',id)).find(k=>k.id===m)?.place).toBeUndefined();expect(w.db.messages.get(m)?.place).toBeUndefined();const n=await w.say('ana',id,'',{place:loc});await w.as('ana','movePlace',{id:n,lat:0,lng:0,stop:true});expect(w.db.messages.get(n)?.place).toBeUndefined();await expect(w.as('ana','movePlace',{id:n,lat:1,lng:1})).rejects.toThrow();const staticId=await w.say('ana',id,'',{place:{lat:1,lng:2}});await expect(w.as('rui','forward',{id:staticId,to:[id]})).rejects.toThrow();await expect(w.as('ana','sendMessage',{chat:id,text:'',place:loc,at:w.now()+H})).rejects.toThrow();await w.as('ana','movePlace',{id:staticId,stop:true});expect(w.db.messages.get(staticId)?.place).toBeUndefined();const stale=await w.say('ana',id,'',{place:{lat:1,lng:2}});w.db.users.patch('rui',{birth:'2012-01-01'});expect((await w.read('rui',id)).find(k=>k.id===stale)?.place).toBeUndefined();await expect(w.say('ana',id,'',{place:loc})).rejects.toThrow();w.pass(1);expect(w.db.messages.get(stale)?.place).toBeUndefined();});
  it('revogar mensagens diretas bloqueia a escrita, reenvio e entrega agendada sem apagar a conversa', async () => {
    const {w,id}=await pair();
    const seen=await w.say('ana',id,'Histórico');
    const due=await w.say('ana',id,'Agendada',{at:w.now()+H});
    await w.as('rui','updateSettings',{mensagens:'ninguem'});
    expect((await w.as('ana','getChat',{id})).canWrite).toBe(false);
    await expect(w.as('ana','sendMessage',{chat:id,text:'Não autorizada'})).rejects.toThrow();
    await w.as('ana','forward',{id:seen,to:[id]});
    w.pass(H+1);
    expect(w.db.messages.has(due)).toBe(false);
    expect((await w.read('rui',id)).map(m=>m.text)).toEqual(['Histórico']);
    await w.as('rui','updateSettings',{mensagens:'amigos'});
    await w.say('ana',id,'Autorizada');
    expect((await w.read('rui',id)).at(-1)?.text).toBe('Autorizada');
  });
  it('mensagens agendadas não contornam suspensão nem idade inválida e expiram após entrega', async () => {
    const {w,id}=await pair();
    await w.as('ana','updateChat',{id,vanish:1});
    const due=await w.say('ana',id,'Agendada',{at:w.now()+H});
    w.db.users.patch('ana',{birth:'2026-02-31'});
    w.pass(3*H);
    expect(w.db.messages.get(due)?.due).toBeTruthy();
    expect((await w.read('rui',id)).some(m=>m.id===due)).toBe(false);
    w.db.users.patch('ana',{birth:'1990-05-05',status:'suspensa',until:w.now()+H});
    w.pass(1000); expect(w.db.messages.get(due)?.due).toBeTruthy();
    w.db.users.patch('ana',{status:'ativa',until:undefined});
    w.pass(1000);
    expect(w.db.messages.get(due)?.due).toBeUndefined();
    expect(w.db.messages.get(due)?.until).toBe(w.now()+H);
    expect((await w.read('rui',id)).filter(m=>m.id===due)).toHaveLength(1);
    w.pass(H+1); expect(w.db.messages.has(due)).toBe(false);
  });
  it('reagendar conserva o prazo temporário mais curto mesmo após mudar a definição',async()=>{
    const {w,id}=await pair(); await w.as('ana','updateChat',{id,vanish:1});
    const due=await w.say('ana',id,'Temporária',{at:w.now()+H});
    await w.as('ana','updateChat',{id,vanish:0});
    const at=w.now()+3*H; await w.as('ana','moveScheduled',{id:due,at});
    expect(w.db.messages.get(due)?.until).toBe(at+H);
    w.pass(3*H); expect(w.db.messages.get(due)?.until).toBe(w.now()+H);
    w.pass(H+1); expect(w.db.messages.has(due)).toBe(false);
  });
  it('voz para ouvir uma vez: não leva a transcrição, e quem enviou sabe quando foi aberta', async () => {
    const { w, id } = await pair(), m = await w.say('ana', id, 'o que eu disse', { kind: 'voz', media: [w.file('ana', 'audio')], once: true });
    expect((await w.read('rui', id))[0]).toMatchObject({ once: 'fechada', onceKind: 'audio', text: '', media: [] }); expect((await w.as('rui', 'getChats', undefined))[0]!.last!.openedBy).toBeUndefined();
    expect((await w.as('rui', 'openOnce', { id: m })).kind).toBe('audio'); await expect(w.as('rui', 'openOnce', { id: m })).rejects.toThrow(/já foi ouvida/);
    expect((await w.read('ana', id))[0]!.openedBy).toMatchObject([{ who: { id: 'rui' }, at: w.now() }]);
  });
  it('corrigir guarda o que dizia antes, e apagar leva também as versões antigas', async () => {
    const { w, id } = await pair(), m = await w.say('ana', id, 'as 8'); await w.as('ana', 'editMessage', { id: m, text: 'às 8h' }); await w.as('ana', 'editMessage', { id: m, text: 'às 9h' });
    expect((await w.read('rui', id))[0]!.was!.map((k) => k.text)).toEqual(['as 8', 'às 8h']); await w.as('ana', 'deleteMessage', { id: m, all: true }); expect((await w.read('rui', id))[0]!.was).toBeUndefined(); expect(w.db.messages.get(m)!.was).toBeUndefined();
  });
  it('várias de uma vez: apagam-se só para mim, voltam atrás e ganham estrela', async () => {
    const { w, id } = await pair(), ids = [await w.say('ana', id, 'um'), await w.say('rui', id, 'dois')]; await w.as('ana', 'manyMessages', { ids, do: 'apagar' }); expect(await w.read('ana', id)).toEqual([]); expect(await w.read('rui', id)).toHaveLength(2);
    await w.as('ana', 'manyMessages', { ids, do: 'repor' }); expect(await w.read('ana', id)).toHaveLength(2); await w.as('ana', 'manyMessages', { ids, do: 'estrela' }); expect(await w.as('ana', 'getStarred', undefined)).toHaveLength(2); await w.as('ana', 'manyMessages', { ids, do: 'semEstrela' }); expect(await w.as('ana', 'getStarred', undefined)).toEqual([]);
    await expect(w.as('eva', 'manyMessages', { ids, do: 'estrela' })).rejects.toThrow();
  });
  it('não altera parte de uma seleção que contém mensagens sem acesso ou inexistentes',async()=>{
    const {w,id}=await pair(), visible=await w.say('ana',id,'Visível');
    await w.befriend('rui','eva');const other=(await w.as('rui','openChat',{who:'eva'})).id, foreign=await w.say('rui',other,'Reservada');
    for(const bad of [foreign,'inexistente']) {
      await expect(w.as('ana','manyMessages',{ids:[visible,bad],do:'estrela'})).rejects.toThrow('Uma mensagem já não está disponível.');
      expect(w.db.messages.get(visible)?.starred).toEqual([]);
      await expect(w.as('ana','manyMessages',{ids:[visible,bad],do:'apagar'})).rejects.toThrow('Uma mensagem já não está disponível.');
      expect(w.db.messages.get(visible)?.hiddenFor).toEqual([]);
    }
    await w.as('ana','manyMessages',{ids:[visible,visible],do:'estrela'});
    expect(w.db.messages.get(visible)?.starred).toEqual(['ana']);
    await w.as('ana','manyMessages',{ids:[visible],do:'apagar'});
    await expect(w.as('ana','manyMessages',{ids:[visible],do:'estrela'})).rejects.toThrow();
    await w.as('ana','manyMessages',{ids:[visible],do:'semEstrela'});
    expect(w.db.messages.get(visible)?.starred).toEqual([]);
    await w.as('ana','manyMessages',{ids:[visible],do:'repor'});
    expect(await w.read('ana',id)).toHaveLength(1);
    await w.as('ana','setChat',{id,clear:true});
    await expect(w.as('ana','manyMessages',{ids:[visible],do:'repor'})).rejects.toThrow();
    expect(await w.read('ana',id)).toEqual([]);
  });
  it('autoriza a fixação antes de alterar estrelas e sinaliza estrelas apenas ao próprio',async()=>{
    const w=world();await w.befriend('eva','ana');await w.befriend('eva','rui');
    const {id}=await w.as('eva','createChat',{name:'Grupo de teste',people:['ana','rui']});
    await w.as('ana','answerGroupChat',{id,on:true});await w.as('rui','answerGroupChat',{id,on:true});
    const message=await w.say('rui',id,'Sintético');w.db.chats.patch(id,{can:{...w.db.chats.get(id)?.can,fixar:false}});
    await expect(w.as('ana','setMessage',{id:message,starred:true,pinned:true})).rejects.toThrow();
    expect(w.db.messages.get(message)?.starred).toEqual([]);expect(w.db.chats.get(id)?.pinned).toEqual([]);
    w.sent.length=0;await w.as('ana','setMessage',{id:message,starred:true});
    expect(w.db.messages.get(message)?.starred).toEqual(['ana']);expect(w.sent.flatMap(e=>e.to)).not.toContain('rui');
    await w.as('ana','block',{who:'rui',on:true});
    await expect(w.as('ana','manyMessages',{ids:[message],do:'estrela'})).rejects.toThrow();
    await expect(w.as('ana','manyMessages',{ids:[message],do:'repor'})).rejects.toThrow();
    await w.as('ana','manyMessages',{ids:[message],do:'semEstrela'});expect(w.db.messages.get(message)?.starred).toEqual([]);
  });
  it('uma mensagem agendada muda de hora ou segue logo, e só quem a escreveu lhe mexe', async () => {
    const { w, id } = await pair(), a = await w.say('ana', id, 'bom dia', { at: T0 + D }), b = await w.say('ana', id, 'parabéns', { at: T0 + 2 * D }); expect((await w.as('ana', 'getScheduled', undefined)).map((k) => k.message.text)).toEqual(['bom dia', 'parabéns']); expect(await w.as('rui', 'getScheduled', undefined)).toEqual([]);
    await expect(w.as('rui', 'moveScheduled', { id: a })).rejects.toThrow(); await expect(w.as('ana', 'moveScheduled', { id: a, at: T0 })).rejects.toThrow(/já lá vai/); await w.as('ana', 'moveScheduled', { id: a, at: T0 + 3 * D });
    await w.as('ana', 'moveScheduled', { id: b }); expect((await w.read('rui', id)).map((m) => m.text)).toEqual(['parabéns']); w.pass(3 * D); expect((await w.read('rui', id)).map((m) => m.text)).toEqual(['parabéns', 'bom dia']);
  });
  it('quem quer começa todas as conversas com mensagens temporárias', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.as('ana', 'updateSettings', { temporarias: 24 }); const { id } = await w.as('ana', 'openChat', { who: 'rui' }); await w.say('ana', id, 'passa'); expect((await w.read('rui', id))[0]!.until).toBe(w.now() + D); w.pass(D + 1); expect(await w.read('rui', id)).toEqual([]);
  });
  it('listas minhas, reação da conversa e tudo lido', async () => {
    const { w, id } = await pair(); await w.as('ana', 'setChat', { id, lists: ['Família', 'Família'] }); await w.as('rui', 'updateChat', { id, quick: 'riso' }); await w.say('rui', id, 'olá'); const [mine] = await w.as('ana', 'getChats', undefined); expect(mine).toMatchObject({ lists: ['Família'], quick: 'riso', unread: 1 }); expect((await w.as('rui', 'getChats', undefined))[0]!.lists).toEqual([]);
    const other = (await w.as('eva', 'openChat', { who: 'ana' })).id; await w.say('eva', other, 'conheces-me?'); await w.as('ana', 'readAll', undefined); expect((await w.as('ana', 'getChat', { id })).unread).toBe(0); expect((await w.read('rui', id))[0]!.status).toBe('lida'); expect((await w.read('eva', other))[0]!.status).not.toBe('lida');
  });
  it('envio, agendamento e reenvio partilham o orçamento enquanto o pedido não é aceite', async()=>{
    const w=world();await w.befriend('eva','rui');
    const source=(await w.as('eva','openChat',{who:'rui'})).id, message=await w.say('eva',source,'Texto sintético para partilhar');
    const pending=(await w.as('eva','openChat',{who:'ana'})).id;
    await w.say('eva',pending,'Primeira mensagem');await w.say('eva',pending,'Agendada',{at:w.now()+H});
    await w.as('eva','forward',{id:message,to:[pending,pending]});
    expect(w.db.messages.by('chat',pending)).toHaveLength(3);
    await w.as('eva','forward',{id:message,to:['ana'],kind:'pessoa'});
    expect(w.db.messages.by('chat',pending)).toHaveLength(3);
    await expect(w.say('eva',pending,'Outra mensagem')).rejects.toMatchObject({code:'proibido'});
    await w.as('ana','answerRequest',{id:pending,on:true});
    await w.as('eva','forward',{id:message,to:[pending]});
    expect(w.db.messages.by('chat',pending)).toHaveLength(4);
  });
  it('recusar um pedido impede novas entregas e apenas o destinatário pode reabrir a conversa',async()=>{
    const w=world();await w.befriend('eva','rui');
    const source=(await w.as('eva','openChat',{who:'rui'})).id,message=await w.say('eva',source,'Texto sintético');
    const pending=(await w.as('eva','openChat',{who:'ana'})).id;
    await w.say('eva',pending,'Primeira mensagem');const scheduled=await w.say('eva',pending,'Agendada',{at:w.now()+H});
    await w.as('ana','answerRequest',{id:pending,on:false});
    expect(w.db.chatMembers.get(pending+':ana')?.state).toBe('saiu');
    expect((await w.as('eva','getChat',{id:pending})).canWrite).toBe(false);
    const received=w.sent.filter(e=>e.to.includes('ana')&&e.e.t==='mensagem').length;
    await expect(w.say('eva',pending,'Nova mensagem')).rejects.toMatchObject({code:'proibido'});
    await w.as('eva','forward',{id:message,to:['ana'],kind:'pessoa'});
    expect(w.db.messages.by('chat',pending)).toHaveLength(2);
    w.pass(H+1);
    expect(w.db.messages.has(scheduled)).toBe(false);
    expect(w.sent.filter(e=>e.to.includes('ana')&&e.e.t==='mensagem')).toHaveLength(received);
    expect((await w.as('ana','getChats',undefined)).some(c=>c.id===pending)).toBe(false);
    expect((await w.as('ana','openChat',{who:'eva'})).id).toBe(pending);
    await w.say('eva',pending,'Contacto retomado por escolha da destinatária');
    expect((await w.read('ana',pending)).map(m=>m.text)).toContain('Contacto retomado por escolha da destinatária');
  });
  it('um pedido mostra amigos e comunidades em comum', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('eva', 'rui'); const id = (await w.as('eva', 'openChat', { who: 'ana' })).id; await w.say('eva', id, 'olá'); const [r] = await w.as('ana', 'getChats', undefined); expect(r).toMatchObject({ request: true, meet: { mutual: 1, friends: [{ id: 'rui' }], groups: [], since: T0 } }); await w.as('ana', 'answerRequest', { id, on: true }); expect((await w.as('ana', 'getChat', { id })).meet).toBeUndefined();
  });
  it('uma nota pode durar menos e ficar só para os próximos', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); await w.as('ana', 'setLink', { who: 'rui', kind: 'proximo', on: true }); await w.as('ana', 'setNote', { text: 'café?', hours: 2, close: true }); const see = async (me: string) => (await w.as(me, 'getProfile', { who: 'ana' })).note?.text;
    expect([await see('ana'), await see('rui'), await see('eva')]).toEqual(['café?', 'café?', undefined]); w.pass(2 * H + 1); expect(await see('rui')).toBeUndefined();
  });
});

describe('jogos', () => {
  it('forca: só quem escolheu vê a palavra, os acentos não contam e o resultado soma', async () => {
    expect([maskOf('Pão de ló', 'ao'), missesOf('Pão', 'xa'), lettersOf('Coração')]).toEqual(['_ão __ _ó', 'x', ['c', 'o', 'r', 'a']]); expect(landing('galo', '.........', 20)).toBe(-1);
    const { w, id } = await pair(); await expect(w.as('ana', 'startGame', { chat: id, kind: 'forca', word: 'oo1' })).rejects.toThrow(/palavra/); const g = (await w.as('ana', 'startGame', { chat: id, kind: 'forca', word: 'Café' })).id, say = (l: string) => w.as('rui', 'playGame', { id: g, move: 'abcdefghijklmnopqrstuvwxyz'.indexOf(l) });
    expect((await w.read('rui', id))[0]!.game).toMatchObject({ word: '____', mine: true }); expect((await w.read('ana', id))[0]!.game).toMatchObject({ word: 'Café', mine: false }); await expect(w.as('ana', 'playGame', { id: g, move: 0 })).rejects.toThrow(/adivinha/);
    await say('a'); await say('x'); await expect(say('x')).rejects.toThrow(/já foi dita/); expect((await say('e')).game).toMatchObject({ word: '_a_é', missed: 'x', over: false }); await say('c'); expect((await say('f')).game).toMatchObject({ over: true, winner: 1, word: 'Café', score: [0, 1] });
    const h = (await w.as('rui', 'startGame', { chat: id, kind: 'forca', word: 'Sol' })).id; for (const k of [0, 1, 2, 3, 4, 5]) await w.as('ana', 'playGame', { id: h, move: k }); expect((await w.read('ana', id)).find((m) => m.id === h)!.game).toMatchObject({ winner: 0, word: 'Sol', score: [2, 0] });
  });
});

describe('chamadas e salas', () => {
  it('uma chamada de todas as semanas volta a marcar-se sozinha até ser desmarcada', async () => {
    const { w, id } = await pair(), at = T0 + H, m = (await w.as('ana', 'planCall', { chat: id, at, video: true, title: 'Avós', every: 'semana' })).id; await w.as('rui', 'answerPlan', { id: m, on: false }); expect((await w.as('ana', 'getPlans', undefined))[0]!.plan).toMatchObject({ every: 'semana', cant: [{ id: 'rui' }] });
    w.pass(H); w.pass(H + 1); const [next] = await w.as('ana', 'getPlans', undefined); expect(next!.plan).toMatchObject({ title: 'Avós', every: 'semana', cant: [] }); expect(new Date(next!.plan.at).getDate()).toBe(new Date(at + 7 * D).getDate());
    await w.as('ana', 'cancelPlan', { id: next!.id }); w.pass(8 * D); expect(await w.as('ana', 'getPlans', undefined)).toEqual([]);
  });
  it('uma autorização revogada interrompe lembretes, respostas e repetição sem apagar o histórico',async()=>{
    const {w,id}=await pair(),m=await w.as('ana','planCall',{chat:id,at:T0+H,video:false,title:'Conversa reservada',every:'semana'});
    await w.as('rui','answerPlan',{id:m.id,on:true});w.pass(H-9*60e3);
    expect((await w.as('rui','getNotices',undefined)).some(n=>n.kind==='chamadaMarcada')).toBe(true);
    await w.as('rui','block',{who:'ana',on:true});
    expect((await w.as('rui','getPlans',undefined)).some(p=>p.id===m.id)).toBe(false);expect((await w.as('rui','getNotices',undefined)).some(n=>n.kind==='chamadaMarcada')).toBe(false);
    await expect(w.as('rui','answerPlan',{id:m.id,on:false})).rejects.toThrow();expect((await w.read('rui',id)).find(k=>k.id===m.id)?.plan).toMatchObject({cancelled:true,going:[],cant:[]});
    w.pass(2*H);expect(w.db.messages.get(m.id)?.plan?.cancelled).toBe(true);expect(w.db.messages.by('chat',id).filter(k=>k.plan)).toHaveLength(1);
  });
  it('um lugar novo ou histórico limpo não revela uma chamada antiga nem aceita operação por ID',async()=>{
    const w=world();await w.befriend('ana','rui');const {id}=await w.as('ana','createChat',{name:'Grupo',people:['rui']});await w.as('rui','answerGroupChat',{id,on:true});
    const m=await w.as('ana','planCall',{chat:id,at:T0+H,video:false,title:'Título não autorizado'});await w.as('rui','answerPlan',{id:m.id,on:true});
    const row=w.db.messages.get(m.id)!;w.db.chatMembers.put({id:id+':eva',chat:id,user:'eva',state:'ativa',at:T0,cleared:row.at,read:0,got:0});
    expect(await w.as('eva','getPlans',undefined)).toEqual([]);await expect(w.as('eva','answerPlan',{id:m.id,on:true})).rejects.toThrow();
    w.db.chatMembers.patch(id+':rui',{cleared:row.at});expect(await w.as('rui','getPlans',undefined)).toEqual([]);w.pass(H-9*60e3);expect(w.db.notices.by('user','rui').some(n=>n.kind==='chamadaMarcada')).toBe(false);
    expect((await w.as('ana','getPlans',undefined))[0]?.plan.going.map(u=>u.id)).toEqual(['ana']);
  });
  it('uma ligação para chamadas pode acabar e pode fechar a porta', async () => {
    const w = world(), { code } = await w.as('ana', 'makeCallLink', { title: 'Primos', video: false, hours: 2 }); await w.as('ana', 'enterCallLink', { code, peer: 'pa' }); const r = await w.as('rui', 'enterCallLink', { code, peer: 'pr' }); await expect(w.as('rui', 'lockCallLink', { code, on: true })).rejects.toThrow(); await w.as('ana', 'lockCallLink', { code, on: true });
    expect(await w.as('eva', 'getCallLink', { code })).toMatchObject({locked:true,people:[]}); await expect(w.as('eva', 'enterCallLink', { code, peer: 'pe' })).rejects.toThrow(/porta/); await expect(w.as('eva', 'joinRoom', { id: r.id, peer: 'pe' })).rejects.toThrow(); expect((await w.as('rui', 'enterCallLink', { code, peer: 'p2' })).locked).toBe(true);
    await w.as('ana', 'lockCallLink', { code, on: false }); expect((await w.as('eva', 'enterCallLink', { code, peer: 'pe' })).members).toHaveLength(3); w.pass(3 * H); await expect(w.as('gil', 'getCallLink', { code })).rejects.toThrow(/já não funciona/); expect(await w.as('ana', 'getCallLinks', undefined)).toEqual([]);
  });
  it('a fila de vídeos avança uma vez, mesmo que dois aparelhos peçam', async () => {
    const { w, id } = await pair(), video = async (n: string) => (await w.as('ana', 'publish', { text: n, media: [], audience: 'amigos', words: { style: 'eco', tone: 1, lines: [n] } })).id, [a, b, c] = [await video('um'), await video('dois'), await video('tres')], r = (await w.as('ana', 'startRoom', { kind: 'chamada', chat: id, video: false, peer: 'pa' })).id; await w.as('rui', 'joinRoom', { id: r, peer: 'pr' });
    await expect(w.as('ana', 'queueTogether', { id: r, do: 'juntar', post: b })).rejects.toThrow(/primeiro/); await w.as('ana', 'watchTogether', { id: r, post: a, playing: true, pos: 0 }); await w.as('ana', 'queueTogether', { id: r, do: 'juntar', post: b }); await w.as('rui', 'queueTogether', { id: r, do: 'juntar', post: c }); expect((await w.as('rui', 'getRoom', { id: r })).watch!.next.map((p) => p.id)).toEqual([b, c]);
    await w.as('ana', 'queueTogether', { id: r, do: 'seguir', post: a }); const now = await w.as('rui', 'queueTogether', { id: r, do: 'seguir', post: a }); expect(now.watch).toMatchObject({ post: { id: b }, playing: true }); expect(now.watch!.next.map((p) => p.id)).toEqual([c]); expect((await w.as('rui', 'queueTogether', { id: r, do: 'tirar', post: c })).watch!.next).toEqual([]);
  });
  it('numa sala: a mão tem lugar na fila, a frase fixa e as perguntas são de quem abriu', async () => {
    const w = world(); for (const k of ['rui', 'eva', 'gil']) await w.befriend('ana', k); const r = (await w.as('ana', 'startRoom', { kind: 'sala', title: 'Serão', video: false, peer: 'pa' })).id; for (const k of ['rui', 'eva', 'gil']) await w.as(k, 'joinRoom', { id: r, peer: k });
    await w.as('eva', 'setMyRoom', { id: r, hand: true }); w.pass(1000); await w.as('rui', 'setMyRoom', { id: r, hand: true }); const at = async () => Object.fromEntries((await w.as('ana', 'getRoom', { id: r })).members.filter((m) => m.turn).map((m) => [m.person.id, m.turn])); expect(await at()).toEqual({ eva: 1, rui: 2 }); await w.as('ana', 'setRoomRole', { id: r, who: 'eva', do: 'orador' }); expect(await at()).toEqual({ rui: 1 });
    await w.as('gil', 'sayInRoom', { id: r, text: 'E o fado?', ask: true }); const q = (await w.as('ana', 'getRoom', { id: r })).lines[0]!; expect(q).toMatchObject({ ask: true, done: false }); await expect(w.as('gil', 'pinLine', { id: r, line: q.id })).rejects.toThrow(); await w.as('ana', 'pinLine', { id: r, line: q.id }); await w.as('ana', 'answerLine', { id: r, line: q.id, on: true }); await w.as('ana', 'renameRoom', { id: r, title: 'Fado' });
    expect(await w.as('rui', 'getRoom', { id: r })).toMatchObject({ title: 'Fado', pin: { text: 'E o fado?' }, lines: [{ done: true }] }); await w.as('ana', 'pinLine', { id: r }); expect((await w.as('rui', 'getRoom', { id: r })).pin).toBeUndefined();
    w.sent.length = 0; await w.as('rui', 'reactRoom', { id: r, emoji: '👏' }); expect(w.sent.map((k) => ({ ...k, to: k.to.sort() }))).toEqual([{ to: ['ana', 'eva', 'gil', 'rui'], e: { t: 'sala', room: r, emoji: { who: 'rui', e: '👏' } } }]);
  });
});

it('revoga também a sala e sinalização quando o lugar na conversa de encontro deixa de ser válido',async()=>{
 const w=world(), group={name:'Grupo de teste',about:'',topic:'teste',privacy:'publico' as const,rules:[],askJoin:false,askPost:false,tone:1};
 const g=await w.as('ana','createGroup',group);for(const who of ['rui','eva'])await w.as(who,'joinGroup',{id:g.id});
 const {id}=await w.as('ana','saveEvent',{name:'Encontro teste',about:'',at:T0+2*D,place:'Local de teste',audience:'grupo',group:g.id,tone:0});
 for(const who of ['rui','eva'])await w.as(who,'rsvp',{id,state:'vou'});
 const c=await w.as('ana','eventChat',{id});for(const who of ['rui','eva'])await w.as(who,'eventChat',{id});
 await expect(w.as('gil','startRoom',{kind:'sala',chat:c.id,video:false,peer:'pg'})).rejects.toThrow();
 const room=await w.as('rui','startRoom',{kind:'chamada',chat:c.id,video:false,peer:'prui'});
 await w.as('ana','joinRoom',{id:room.id,peer:'pa'});await w.as('eva','joinRoom',{id:room.id,peer:'peva'});
 const plan=await w.as('ana','planCall',{chat:c.id,at:T0+11*60e3,title:'Chamada teste',video:false});await w.as('rui','answerPlan',{id:plan.id,on:true});
 await w.as('rui','signal',{id:room.id,to:'pa',data:{test:true}});expect(w.sent.some(s=>s.e.t==='sinal'&&s.to.includes('ana'))).toBe(true);
 await w.as('ana','setMember',{id:g.id,who:'rui',do:'banir',reason:'Teste sintético'});
 await expect(w.as('rui','getRoom',{id:room.id})).rejects.toThrow();await expect(w.as('rui','sayInRoom',{id:room.id,text:'Não autorizado'})).rejects.toThrow();
 const count=w.sent.length;await w.as('rui','signal',{id:room.id,to:'pa',data:{test:true}});await w.as('ana','signal',{id:room.id,to:'prui',data:{test:true}});expect(w.sent.slice(count).some(s=>s.e.t==='sinal')).toBe(false);
 expect((await w.as('eva','getRoom',{id:room.id})).members.map(m=>m.person.id)).not.toContain('rui');
 expect((await w.as('rui','getPlans',undefined)).some(p=>p.id===plan.id)).toBe(false);
 w.pass(61_000);expect(w.db.notices.by('user','rui').some(n=>n.kind==='chamadaMarcada'&&n.key?.includes(plan.id))).toBe(false);expect(w.db.roomMembers.has(room.id+':rui')).toBe(false);expect(w.sent.some(s=>s.e.t==='parou'&&s.to.includes('rui'))).toBe(true);
 expect((await w.as('eva','getRoom',{id:room.id})).members.map(m=>m.person.id)).toEqual(expect.arrayContaining(['ana','eva']));
});

it('revalida convites pendentes para conversas quando mudam contacto, preferência ou idade',async()=>{
 const w=world();await w.befriend('ana','rui');await w.befriend('ana','eva');
 const {id}=await w.as('ana','createChat',{name:'Grupo teste',people:['rui','eva']});
 expect((await w.as('rui','chatInvites',undefined)).some(c=>c.id===id)).toBe(true);
 w.db.users.patch('rui',{settings:{...w.db.users.get('rui')!.settings,convites:'ninguem'}});
 expect((await w.as('rui','chatInvites',undefined)).some(c=>c.id===id)).toBe(false);await expect(w.as('rui','answerGroupChat',{id,on:true})).rejects.toThrow();
 w.db.users.patch('rui',{settings:{...w.db.users.get('rui')!.settings,convites:'amigos'}});
 await w.as('rui','answerGroupChat',{id,on:true});
 w.db.users.patch('eva',{birth:'2012-06-01'});w.db.guards.put({id:'eva:gil',child:'eva',parent:'gil',state:'ativa',limit:0,at:T0});
 await w.as('eva','setFriend',{who:'ana',on:false});
 expect((await w.as('eva','chatInvites',undefined)).some(c=>c.id===id)).toBe(false);await expect(w.as('eva','answerGroupChat',{id,on:true})).rejects.toThrow();
 await w.as('eva','answerGroupChat',{id,on:false});expect(w.db.chats.get(id)?.invited).not.toContain('eva');
});
it('ligações de convite não admitem menores desconhecidos nem pedidos antigos após rotação ou expiração',async()=>{
 const w=world();await w.befriend('ana','rui');const {id}=await w.as('ana','createChat',{name:'Grupo teste',people:['rui']});await w.as('rui','answerGroupChat',{id,on:true});
 w.db.users.patch('eva',{birth:'2012-06-01'});w.db.guards.put({id:'eva:gil',child:'eva',parent:'gil',state:'ativa',limit:0,at:T0});
 const first=(await w.as('ana','inviteLink',{id,on:true,days:1})).invite!;await w.as('ana','updateChat',{id,ask:true});
 await expect(w.as('eva','joinInvite',{invite:first})).rejects.toThrow();expect((await w.as('gil','joinInvite',{invite:first})).waiting).toBe(true);
 const second=(await w.as('ana','inviteLink',{id,on:true,days:1})).invite!;
 await w.as('ana','answerJoin',{id,who:['gil'],on:true});expect(w.db.chatMembers.has(id+':gil')).toBe(false);
 expect((await w.as('gil','joinInvite',{invite:second})).waiting).toBe(true);
 w.pass(2*D);await w.as('ana','answerJoin',{id,who:['gil'],on:true});expect(w.db.chatMembers.has(id+':gil')).toBe(false);
});

it('a sala comunitária revoga lugares, avisos e sinalização de quem foi afastado',async()=>{
 const w=world();const g=await w.as('ana','createGroup',{name:'Grupo sala',about:'',topic:'teste',privacy:'publico',rules:[],askJoin:false,askPost:false,tone:1});
 for(const who of ['rui','eva'])await w.as(who,'joinGroup',{id:g.id});
 const room=await w.as('ana','startRoom',{kind:'sala',group:g.id,title:'Sala reservada',video:false,peer:'pa'});
 for(const [who,peer] of [['rui','pr'],['eva','pe']] as const)await w.as(who,'joinRoom',{id:room.id,peer});
 await w.as('ana','signal',{id:room.id,to:'pr',data:{test:true}});expect(w.sent.some(s=>s.e.t==='sinal'&&s.to.includes('rui'))).toBe(true);
 await w.as('ana','setMember',{id:g.id,who:'rui',do:'banir',reason:'Teste sintético'});
 await expect(w.as('rui','getRoom',{id:room.id})).rejects.toThrow();
 await expect(w.as('rui','sayInRoom',{id:room.id,text:'Não autorizado'})).rejects.toThrow();
 await expect(w.as('ana','setRoomRole',{id:room.id,who:'rui',do:'orador'})).rejects.toThrow();
 const n=w.sent.length;await w.as('ana','signal',{id:room.id,to:'pr',data:{test:true}});await w.as('rui','signal',{id:room.id,to:'pa',data:{test:true}});expect(w.sent.slice(n).some(s=>s.e.t==='sinal')).toBe(false);
 expect((await w.as('eva','getRoom',{id:room.id})).members.map(m=>m.person.id)).not.toContain('rui');
 expect((await w.as('rui','getNotices',undefined)).some(n=>n.kind==='direto')).toBe(false);
 w.pass(1000);expect(w.db.roomMembers.has(room.id+':rui')).toBe(false);expect(w.sent.some(s=>s.e.t==='parou'&&s.to.includes('rui'))).toBe(true);
 // Simula remoção da pertença do anfitrião; não pode preservar poderes de anfitrião.
 w.db.members.del(g.id+':ana');await expect(w.as('ana','getRoom',{id:room.id})).rejects.toThrow();await expect(w.as('eva','getRoom',{id:room.id})).rejects.toThrow();
 w.pass(1000);expect(w.db.rooms.get(room.id)?.ended).toBeTruthy();expect(w.sent.some(s=>s.e.t==='parou'&&s.to.includes('eva'))).toBe(true);
});

it('a ligação da chamada não pode ser substituída pelo identificador da sala e a revogação fecha-a',async()=>{
 const w=world(),{code}=await w.as('ana','makeCallLink',{title:'Chamada reservada',video:false,hours:2});
 const room=await w.as('ana','enterCallLink',{code,peer:'pa'});
 await expect(w.as('rui','getRoom',{id:room.id})).rejects.toThrow();await expect(w.as('rui','joinRoom',{id:room.id,peer:'pr'})).rejects.toThrow();
 await w.as('rui','enterCallLink',{code,peer:'pr'});expect((await w.as('rui','getRoom',{id:room.id})).members).toHaveLength(2);
 await w.as('ana','dropCallLink',{code});expect(w.db.rooms.get(room.id)?.ended).toBeTruthy();await expect(w.as('rui','getRoom',{id:room.id})).rejects.toThrow();await expect(w.as('ana','getRoom',{id:room.id})).rejects.toThrow();
 expect(w.sent.some(s=>s.e.t==='parou'&&s.to.includes('rui'))).toBe(true);
});
it('ligações expiradas e relações revogadas não autorizam sinalização',async()=>{
 const w=world();await w.befriend('ana','rui');
 const {code}=await w.as('ana','makeCallLink',{title:'Chamada',video:false,hours:1});const r=await w.as('ana','enterCallLink',{code,peer:'pa'});await w.as('rui','enterCallLink',{code,peer:'pr'});
 w.db.users.patch('rui',{birth:'2012-01-01'});w.db.guards.put({id:'rui:eva',child:'rui',parent:'eva',state:'ativa',limit:0,at:T0});
 await w.as('rui','setFriend',{who:'ana',on:false});
 await expect(w.as('rui','getCallLink',{code})).rejects.toThrow();await expect(w.as('rui','getRoom',{id:r.id})).rejects.toThrow();
 const n=w.sent.length;await w.as('ana','signal',{id:r.id,to:'pr',data:{test:true}});expect(w.sent.slice(n).some(s=>s.e.t==='sinal')).toBe(false);
 w.pass(H+1);expect(w.db.rooms.get(r.id)?.ended).toBeTruthy();await expect(w.as('ana','getRoom',{id:r.id})).rejects.toThrow();
});

it('salas sem comunidade revalidam audiência, bloqueios e operações em tempo real',async()=>{
 const w=world();await w.befriend('ana','rui');await w.befriend('ana','eva');
 const r=await w.as('ana','startRoom',{kind:'sala',audience:'amigos',title:'Sala de amigos',video:false,peer:'pa'});
 await w.as('rui','joinRoom',{id:r.id,peer:'pr'});await w.as('eva','joinRoom',{id:r.id,peer:'pe'});
 await w.as('ana','signal',{id:r.id,to:'pr',data:{test:true}});expect(w.sent.some(s=>s.e.t==='sinal'&&s.to.includes('rui'))).toBe(true);
 await w.as('rui','setFriend',{who:'ana',on:false});
 await expect(w.as('rui','getRoom',{id:r.id})).rejects.toThrow();await expect(w.as('rui','sayInRoom',{id:r.id,text:'Não autorizado'})).rejects.toThrow();
 const n=w.sent.length;await w.as('ana','signal',{id:r.id,to:'pr',data:{test:true}});await w.as('rui','signal',{id:r.id,to:'pa',data:{test:true}});expect(w.sent.slice(n).some(s=>s.e.t==='sinal')).toBe(false);
 expect((await w.as('eva','getRoom',{id:r.id})).members.map(m=>m.person.id)).not.toContain('rui');
 w.pass(1000);expect(w.db.roomMembers.has(r.id+':rui')).toBe(false);expect(w.sent.some(s=>s.e.t==='parou'&&s.to.includes('rui'))).toBe(true);
});
it('diretos em beta e lembretes planeados não ignoram idade ou pertença atual',async()=>{
 const w=world();const g=await w.as('ana','createGroup',{name:'Grupo direto',about:'',topic:'teste',privacy:'publico',rules:[],askJoin:false,askPost:false,tone:1});
 await w.as('rui','joinGroup',{id:g.id});const l=await w.as('ana','planLive',{title:'Direto reservado',group:g.id,audience:'amigos',at:T0+H});await w.as('rui','mark',{kind:'direto',target:l.id,on:true});
 await w.as('ana','setMember',{id:g.id,who:'rui',do:'banir',reason:'Teste sintético'});expect(await w.as('rui','getLives',undefined)).toEqual([]);w.db.members.del(g.id+':ana');expect(await w.as('ana','getLives',undefined)).toEqual([]);w.pass(H+1);expect(w.db.notices.by('user','rui').some(n=>n.name==='Direto reservado')).toBe(false);
 const publicRoom=await w.as('ana','startRoom',{kind:'direto',audience:'publico',video:false,peer:'pa'});w.db.users.patch('eva',{birth:'2012-01-01'});expect((await w.as('eva','getRooms',undefined)).some(r=>r.id===publicRoom.id)).toBe(false);
});
it('um identificador de ligação audiovisual pertence a um único lugar da sala',async()=>{
 const w=world(),r=await w.as('ana','startRoom',{kind:'sala',audience:'publico',video:false,peer:'pa'});
 await expect(w.as('rui','joinRoom',{id:r.id,peer:'pa'})).rejects.toThrow(/ocupada/);
 await w.as('rui','joinRoom',{id:r.id,peer:'pr'});await w.as('rui','joinRoom',{id:r.id,peer:'pr'});
 await expect(w.as('rui','joinRoom',{id:r.id,peer:'pa'})).rejects.toThrow();
 // Dados legados ambíguos não podem atribuir sinalização a um destinatário arbitrário.
 w.db.roomMembers.patch(r.id+':rui',{peer:'pa'});const n=w.sent.length;
 await w.as('ana','signal',{id:r.id,to:'pa',data:{test:true}});expect(w.sent.slice(n).some(s=>s.e.t==='sinal')).toBe(false);
 expect((await w.as('ana','getRoom',{id:r.id})).members).toEqual([]);
 await w.as('rui','joinRoom',{id:r.id,peer:'pr'});await w.as('ana','signal',{id:r.id,to:'pr',data:{test:true}});expect(w.sent.some(s=>s.e.t==='sinal'&&s.to.includes('rui'))).toBe(true);
 const {code}=await w.as('ana','makeCallLink',{title:'Teste',video:false});await w.as('ana','enterCallLink',{code,peer:'pa'});
 await expect(w.as('rui','enterCallLink',{code,peer:'pa'})).rejects.toThrow(/ocupada/);
});

// A conversa de grupo não equivale a consentimento para chamadas individuais.
it('revalida lugares ativos e bloqueios entre todos os participantes de uma chamada de grupo',async()=>{
 const w=world();await w.befriend('ana','rui');await w.befriend('ana','eva');
 const {id}=await w.as('ana','createChat',{name:'Grupo',people:['rui','eva']});await w.as('rui','answerGroupChat',{id,on:true});await w.as('eva','answerGroupChat',{id,on:true});
 w.db.chatMembers.patch(id+':eva',{state:'pedido'});await expect(w.as('eva','startRoom',{kind:'chamada',chat:id,video:false,peer:'pe'})).rejects.toThrow();
 const mark=w.sent.length,r=await w.as('ana','startRoom',{kind:'chamada',chat:id,video:false,peer:'pa'});expect(w.sent.slice(mark).filter(s=>s.e.t==='toca').flatMap(s=>s.to)).not.toContain('eva');
 await expect(w.as('eva','joinRoom',{id:r.id,peer:'pe'})).rejects.toThrow();w.db.chatMembers.patch(id+':eva',{state:'ativa'});
 await w.as('rui','joinRoom',{id:r.id,peer:'pr'});await w.as('eva','joinRoom',{id:r.id,peer:'pe'});
 await w.as('rui','sayInRoom',{id:r.id,text:'Antes do bloqueio'});await w.as('rui','block',{who:'eva',on:true});
 const v=await w.as('eva','getRoom',{id:r.id});expect(v.members.map(m=>m.person.id)).toEqual(expect.arrayContaining(['ana','eva']));expect(v.members.map(m=>m.person.id)).not.toContain('rui');expect(v.lines.map(l=>l.who.id)).not.toContain('rui');
 const before=w.sent.length;await w.as('rui','signal',{id:r.id,to:'pe',data:{test:true}});await w.as('rui','reactRoom',{id:r.id,emoji:'👍'});expect(w.sent.slice(before).some(s=>s.to.includes('eva')&&(s.e.t==='sinal'||s.e.t==='sala'))).toBe(false);
});
it('uma chamada privada requer permissões atuais nos dois sentidos',async()=>{
 const {w,id}=await pair();const r=await w.as('ana','startRoom',{kind:'chamada',chat:id,video:false,peer:'pa'});await w.as('rui','joinRoom',{id:r.id,peer:'pr'});
 await w.as('rui','updateSettings',{mensagens:'ninguem'});await expect(w.as('ana','getRoom',{id:r.id})).rejects.toThrow();
 const before=w.sent.length;await w.as('ana','signal',{id:r.id,to:'pr',data:{test:true}});expect(w.sent.slice(before).some(s=>s.e.t==='sinal')).toBe(false);
 await expect(w.as('ana','startRoom',{kind:'chamada',chat:id,video:false,peer:'pa'})).rejects.toThrow();w.pass(1000);expect(w.db.rooms.get(r.id)?.ended).toBeTruthy();
});

describe('bloqueio em conversas partilhadas', () => {
  it('não conta mensagens bloqueadas no resumo diário nem faz push ao destinatário', async()=>{
    const w=world();await w.befriend('eva','ana');await w.befriend('eva','rui');
    const {id}=await w.as('eva','createChat',{name:'Grupo resumo',people:['ana','rui']});
    await w.as('ana','answerGroupChat',{id,on:true});await w.as('rui','answerGroupChat',{id,on:true});
    await w.as('ana','readAll',undefined);
    await w.as('ana','updateSettings',{resumo:true});
    await w.as('ana','block',{who:'rui',on:true});
    w.pushed.length=0; await w.say('rui',id,'Só mensagem bloqueada');
    expect(w.pushed).not.toContain('ana'); expect(w.pushed).toContain('eva');
    w.daily();
    expect(w.db.notices.by('user','ana').filter(n=>n.kind==='resumo')).toEqual([]);
  });
  it('isola a entrega, pesquisa, histórico e interações em ambos os sentidos, sem impedir terceiros nem denúncias legítimas', async () => {
    const w=world(); await w.befriend('eva','ana'); await w.befriend('eva','rui'); await w.befriend('ana','rui');
    const {id}=await w.as('eva','createChat',{name:'Grupo de teste',people:['ana','rui']});
    await w.as('ana','answerGroupChat',{id,on:true}); await w.as('rui','answerGroupChat',{id,on:true});
    const old=await w.say('rui',id,'Histórico sintético');
    const reportId=await w.say('rui',id,'Denúncia anterior sintética');
    await w.as('ana','report',{what:'mensagem',target:reportId,reason:'assedio',note:'Teste sintético'});
    const direct=(await w.as('ana','openChat',{who:'rui'})).id;
    const oldDirect=await w.say('rui',direct,'Prova privada antiga');
    w.pass(1000); await w.as('ana','block',{who:'rui',on:true});
    const before=(await w.as('ana','getChat',{id})).unread;
    w.sent.length=0; w.pushed.length=0;
    const hidden=await w.say('rui',id,'Mensagem invisível @ana @todos');
    expect(w.sent.filter(v=>v.e.t==='mensagem').flatMap(v=>v.to)).toEqual(['eva']);
    expect(w.pushed).not.toContain('ana');
    expect((await w.read('ana',id)).map(m=>m.id)).not.toContain(hidden);
    expect((await w.read('ana',id)).map(m=>m.id)).not.toContain(old);
    expect((await w.read('eva',id)).map(m=>m.id)).toContain(hidden);
    expect((await w.as('ana','getChat',{id})).unread).toBe(before);
    expect(await w.as('ana','searchMessages',{q:'invisível',chat:id})).toEqual([]);
    await expect(w.as('ana','reactMessage',{id:hidden,kind:'gosto'})).rejects.toThrow();
    await expect(w.as('ana','sendMessage',{chat:id,text:'Resposta',reply:hidden})).rejects.toThrow();
    await expect(w.as('ana','report',{what:'mensagem',target:hidden,reason:'assedio',note:'Identificador adivinhado'})).rejects.toThrow();
    expect((await w.as('ana','getMessages',{chat:id,before:hidden})).items).toEqual([]);
    await w.as('ana','block',{who:'rui',on:true});
    await expect(w.as('ana','report',{what:'mensagem',target:hidden,reason:'assedio',note:'Continua vedado'})).rejects.toThrow();
    await w.as('ana','report',{what:'mensagem',target:old,reason:'assedio',note:'Já conhecida antes do bloqueio'});
    expect((await w.as('ana','getMyCases',undefined)).sent.length).toBe(2);
    expect((await w.read('ana',direct)).map(m=>m.id)).toContain(oldDirect);
    await expect(w.as('rui','editMessage',{id:oldDirect,text:'Edição depois do bloqueio'})).rejects.toThrow();
    await expect(w.as('ana','reactMessage',{id:oldDirect,kind:'gosto'})).rejects.toThrow();
    w.sent.length=0; const reverse=await w.say('ana',id,'Sentido inverso');
    expect(w.sent.filter(v=>v.e.t==='mensagem').flatMap(v=>v.to)).toEqual(['eva']);
    expect((await w.read('rui',id)).map(m=>m.id)).not.toContain(reverse);
    const neutral=await w.say('eva',id,'Terceira pessoa');
    expect((await w.read('rui',id)).map(m=>m.id)).toContain(neutral);
    expect((await w.read('ana',id)).map(m=>m.id)).toContain(neutral);
    await w.as('ana','reactMessage',{id:neutral,kind:'gosto'});
    expect((await w.read('rui',id)).find(m=>m.id===neutral)?.reactions).toEqual([]);
    expect((await w.read('eva',id)).find(m=>m.id===neutral)?.reactions).toMatchObject([{n:1}]);
    const poll=await w.say('eva',id,'Pergunta sintética',{poll:{options:['A','B']}});
    const options=(await w.read('ana',id)).find(m=>m.id===poll)!.poll!.options;
    await w.as('ana','vote',{id:poll,options:[options[0]!.id]});
    expect((await w.read('rui',id)).find(m=>m.id===poll)?.poll?.total).toBe(0);
    expect((await w.read('eva',id)).find(m=>m.id===poll)?.poll?.total).toBe(1);
  });
});

it('permite denunciar uma mensagem cifrada sem revelar texto cifrado, decifrado ou anexos e sem acesso de terceiros', async () => {
  const w = world(); await w.befriend('ana', 'rui'); w.db.users.patch('eva', { role:'moderador' });
  const {id} = await w.as('ana', 'openChat', {who:'rui', secret:true});
  const cipher = 'AAABBBCCCDDDEEE';
  const m = await w.say('ana', id, '', {cipher});
  const input = {what:'mensagem',target:m,reason:'assedio',note:'Relato voluntário sintético'} as const;
  await expect(w.as('gil','report',input)).rejects.toThrow();
  await expect(w.as('ana','report',input)).rejects.toThrow();
  await w.as('rui','report',input); await w.as('rui','report',input);
  expect(w.db.reports.by('target',m)).toHaveLength(1);
  const [r] = await w.as('eva','getReports',{state:'aberta'});
  expect(r).toMatchObject({what:'mensagem',target:m,note:input.note,proof:'Mensagem protegida — só o relato de quem denunciou'});
  expect(JSON.stringify(r)).not.toContain(cipher);
  await expect(w.as('eva','getMessages',{chat:id})).rejects.toThrow();
  await w.as('rui','block',{who:'ana',on:true});
  expect((await w.as('rui','getMyCases',undefined)).sent).toHaveLength(1);
});
