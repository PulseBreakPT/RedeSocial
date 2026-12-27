import { describe, expect, it } from 'vitest';
import type { Ctx } from './ctx';
import { call, type In, type OpName, type Out } from './index';
import { createUser, eraseUser } from './people';
import { createDb } from './store';
const now = Date.UTC(2026, 11, 25, 12), nil = undefined as never;
function world() {
  const db = createDb(); let time = now;
  const ctx = (me: string): Ctx => ({ db, env: { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: () => {} }, me, now: time++ });
  for (const id of ['ana', 'eva', 'rui', 'gil', 'sec', 'cri']) createUser(ctx(''), { name: id, handle: id, id, birth: id === 'cri' ? '2012-01-01' : '1992-01-01' });
  db.users.patch('ana', { role: 'admin' }); db.users.patch('eva', { role: 'moderador' }); db.users.patch('sec', { role: 'moderador', staffRoles: ['preset-seg'] });
  const as = <K extends OpName>(me: string, name: K, i: In<K>) => call(ctx(me), name, i) as Promise<Out<K>>;
  return { db, ctx, as };
}
const queue = { section: 'verificacoes', q: '', state: 'todos', take: 20 } as const;
const my = { kind: 'recuperacao', note: 'Preciso de ajuda de segurança.' } as const;
const note = 'Confirma que te recordas das opções de recuperação, sem enviar códigos.';
describe('ajuda à conta e investigações', () => {
  it('um pedido próprio tem fila especializada, deduplicação e resposta sem alterar credenciais', async () => {
    const w = world(); const a = await w.as('rui', 'requestAccountReview', my); expect(await w.as('rui', 'requestAccountReview', my)).toEqual({ id: a.id, created: false });
    await expect(w.as('rui', 'getAccountReviews', queue)).rejects.toMatchObject({ code: 'proibido' }); await expect(w.as('eva', 'getAccountReviews', queue)).rejects.toMatchObject({ code: 'proibido' });
    const got = await w.as('sec', 'getAccountReviews', queue); expect(got.items[0]?.account.id).toBe('rui');
    await w.as('sec', 'editAccountReview', { id: a.id, version: 1, action: 'assumir', note: 'Vou acompanhar.' }); await w.as('sec', 'editAccountReview', { id: a.id, version: 2, action: 'nota', note: 'nota-interna-privada' });
    await w.as('sec', 'editAccountReview', { id: a.id, version: 3, action: 'perguntar', note }); expect((await w.as('rui', 'getMyAccountReviews', nil))[0]).toMatchObject({ state: 'aguarda', conversation: [{ text: note }] });
    expect(JSON.stringify(await w.as('rui', 'getMyAccountReviews', nil))).not.toContain('nota-interna-privada'); await expect(w.as('gil', 'replyAccountReview', { id: a.id, text: 'Não é meu.' })).rejects.toMatchObject({ code: 'proibido' });
    await w.as('rui', 'replyAccountReview', { id: a.id, text: 'Tenho acesso ao meu contacto.' }); await expect(w.as('sec', 'editAccountReview', { id: a.id, version: 4, action: 'concluir', note })).rejects.toMatchObject({ code: 'conflito' });
    await w.as('sec', 'editAccountReview', { id: a.id, version: 5, action: 'concluir', note: 'Usa a recuperação normal, por favor.' }); expect(w.db.users.get('rui')?.verified).toBe(false); expect(w.db.users.get('rui')?.status).toBe('ativa'); expect((await w.as('rui', 'getMyAccountReviews', nil))[0]?.state).toBe('concluido');
  });
  it('investigação interna não se revela na conta e só permite casos próprios da atribuição', async () => {
    const w = world(), a = await w.as('eva', 'openAccountReview', { who: 'rui', kind: 'abuso', note: 'Indicadores a investigar.' });
    await expect(w.as('eva', 'openAccountReview', { who: 'eva', kind: 'abuso', note: 'Indicadores a investigar.' })).rejects.toMatchObject({ code: 'proibido' }); await expect(w.as('eva', 'openAccountReview', { who: 'ana', kind: 'abuso', note: 'Indicadores a investigar.' })).rejects.toMatchObject({ code: 'proibido' });
    expect(await w.as('rui', 'getMyAccountReviews', nil)).toEqual([]); await expect(w.as('eva', 'editAccountReview', { id: a.id, version: 1, action: 'perguntar', note })).rejects.toMatchObject({ code: 'proibido' });
    await w.as('eva', 'editAccountReview', { id: a.id, version: 1, action: 'assumir', note }); await expect(w.as('sec', 'editAccountReview', { id: a.id, version: 2, action: 'concluir', note })).rejects.toMatchObject({ code: 'proibido' });
    await w.as('eva', 'editAccountReview', { id: a.id, version: 2, action: 'falso-positivo', note: 'Os sinais não são infração.' }); expect(w.db.users.get('rui')?.status).toBe('ativa');
    eraseUser(w.ctx('rui'), 'rui'); expect(w.db.accountReviews.get(a.id)).toBeUndefined();
  });
  it('só especialistas veem a fila de menores e não é uma lista de crianças', async () => {
    const w = world(), input = { section: 'menores', q: '', take: 20 } as const;
    await expect(w.as('eva', 'getAccountSignals', input)).rejects.toMatchObject({ code: 'proibido' }); expect((await w.as('ana', 'getAccountSignals', input)).items).toEqual([]);
    await w.as('rui', 'report', { what: 'pessoa', target: 'gil', reason: 'menores', note: 'Questão de proteção.' });
    const r = (await w.as('ana', 'getAccountSignals', input)).items[0]!; expect(r.account.id).toBe('gil'); expect(r.evidence).toHaveLength(1); expect(JSON.stringify(r)).not.toContain('Questão de proteção.');
    await expect(w.as('ana', 'openAccountReview', { who: 'cri', kind: 'menores', note: 'Referência incompatível.', evidence: r.evidence[0]!.id })).rejects.toMatchObject({ code: 'proibido' });
    await expect(w.as('eva', 'getAccounts', { q: '', show: 'menores', sort: 'novas', take: 20 })).rejects.toMatchObject({ code: 'proibido' }); const ficha = await w.as('eva', 'getAccount', { who: 'cri' }); expect(ficha.minor).toBe(false); expect(ficha).not.toHaveProperty('age');
  });
  it('aplica a autorização de casos também às fichas, contagens e operações diretas de menores', async () => {
    const w=world(), i={who:'gil',reason:'menores',why:'Situação de proteção sob avaliação.'} as const;
    await w.as('rui','report',{what:'pessoa',target:'gil',reason:'menores',note:'Nota reservada.'});
    const child=w.db.reports.by('owner','gil')[0]!;
    expect((await w.as('eva','getAccount',{who:'gil'})).cases).toEqual([]);
    expect((await w.as('eva','getAccount',{who:'rui'})).made.n).toBe(0);
    expect((await w.as('sec','getAccount',{who:'gil'})).cases).toEqual([]);
    const filter={q:'',show:'denunciadas',sort:'novas',take:20} as const;
    expect((await w.as('eva','getAccounts',filter)).total).toBe(0);
    expect((await w.as('ana','getAccounts',filter)).items[0]?.open).toBe(1);
    expect((await w.as('ana','getAccount',{who:'gil'})).cases[0]?.id).toBe(child.id);
    for(const actor of ['eva','sec']){
      await expect(w.as(actor,'createAccountCase',i)).rejects.toMatchObject({code:'proibido'});
      await expect(w.as(actor,'warnAccount',i)).rejects.toMatchObject({code:'proibido'});
      await expect(w.as(actor,'suspendAccount',{...i,days:'7'})).rejects.toMatchObject({code:'proibido'});
    }
    expect(w.db.reports.size).toBe(1);expect(w.db.users.get('gil')?.status).toBe('ativa');
    expect(await w.as('ana','createAccountCase',i)).toEqual({id:child.id,created:false});
    await w.as('ana','suspendAccount',{...i,days:'7'});
    expect(w.db.users.get('gil')?.status).toBe('suspensa');
  });
  it('advertências têm motivo, direito a recurso e idempotência; encerramento exige revisão', async () => {
    const w = world(), i = { who: 'rui', reason: 'spam', why: 'Evita mensagens repetidas.' } as const;
    const a = await w.as('eva', 'warnAccount', i); expect(await w.as('eva', 'warnAccount', i)).toEqual({ id: a.id, created: false }); expect((await w.as('rui', 'getMyCases', nil)).received[0]).toMatchObject({ id: a.id, why: i.why });
    await expect(w.as('eva', 'suspendAccount', { ...i, days: 'sempre' })).rejects.toMatchObject({ code: 'proibido' }); const c = await w.as('eva', 'createAccountCase', i); expect(w.db.reports.get(c.id)?.state).toBe('aberta'); expect(w.db.users.get('rui')?.status).toBe('ativa');
  });
  it('associa investigações, recupera atribuições de staff revogado e exporta apenas metadados autorizados', async () => {
    const w = world(), a = await w.as('eva', 'openAccountReview', { who: 'rui', kind: 'abuso', note: 'Indicador para investigar.' }), b = await w.as('eva', 'openAccountReview', { who: 'gil', kind: 'abuso', note: 'Outro indicador semelhante.' });
    await w.as('eva', 'editAccountReview', { id: a.id, version: 1, action: 'assumir', note }); await w.as('eva', 'editAccountReview', { id: a.id, version: 2, action: 'relacionar', to: b.id, note });
    expect(w.db.accountReviews.get(a.id)?.related).toEqual([b.id]); expect(w.db.accountReviews.get(b.id)?.related).toEqual([a.id]);
    w.db.users.patch('eva', { role: 'pessoa' }); const rows = await w.as('sec', 'getAccountReviews', { ...queue, section: 'contas-suspeitas' }); expect(rows.items.find((r) => r.id === a.id)?.on).toBeUndefined();
    await w.as('sec', 'editAccountReview', { id: a.id, version: 3, action: 'assumir', note });
    const reason = { who: 'rui', why: 'Auditoria do caso.' }; await expect(w.as('sec', 'exportAccountSummary', reason)).rejects.toMatchObject({ code: 'proibido' });
    const exported = await w.as('ana', 'exportAccountSummary', reason); expect(exported.account.id).toBe('rui'); expect(exported.investigations[0]?.id).toBe(a.id); expect(JSON.stringify(exported)).not.toContain('Indicador para investigar.'); expect(w.db.audit.all().at(-1)?.what).toContain('Auditoria do caso.');
  });

});
