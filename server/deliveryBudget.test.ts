import {afterEach,expect,it,vi} from 'vitest';
import {Agent} from 'node:https';
import {boundedPush,boundedSmtpUrl,SMTP_BUDGET,MAIL_DEADLINE,PUSH_DEADLINE,PUSH_IDLE} from './deliveryBudget';

afterEach(()=>vi.useRealTimers());
it('impõe limites SMTP, mesmo a parâmetros antigos ou repetidos; mantém credenciais codificadas e não imprime o URL',()=>{
  const src=new URL(['smtps://','synthetic-user',':','synthetic%40value','@mail.example.invalid:465/?socketTimeout=0&socketTimeout=999999&logger=true&debug=true&requireTLS=true'].join(''));
  const url=new URL(boundedSmtpUrl(src.href));
  expect(url.protocol).toBe(src.protocol);expect(url.username).toBe(src.username);expect(url.password).toBe(src.password);
  expect(url.hostname).toBe(src.hostname);expect(url.searchParams.get('requireTLS')).toBe('true');
  for(const [name,value] of Object.entries(SMTP_BUDGET))expect(url.searchParams.getAll(name)).toEqual([String(value)]);
  expect(url.searchParams.get('logger')).toBe('false');expect(url.searchParams.get('debug')).toBe('false');
  expect(()=>boundedSmtpUrl('not a url private-example')).toThrow('Configuração SMTP inválida.');
  expect(MAIL_DEADLINE).toBeLessThan(30_000);
});
it('cancela envio pendente por prazo absoluto, com agente exclusivo e limpeza, sem ligações de rede',async()=>{
  vi.useFakeTimers();let agent:Agent|undefined;
  const promise=boundedPush(o=>{agent=o.agent;expect(o.timeout).toBe(10);return new Promise(()=>{});},20,10);
  const settle=expect(promise).rejects.toThrow('Prazo de notificação excedido.');
  await vi.advanceTimersByTimeAsync(0);const destroy=vi.spyOn(agent!,'destroy');
  await vi.advanceTimersByTimeAsync(20);await settle;expect(destroy).toHaveBeenCalledOnce();expect(vi.getTimerCount()).toBe(0);
});
it('permite envios bem sucedidos e destrói apenas o agente desse envio',async()=>{
  vi.useFakeTimers();let a:Agent|undefined,b:Agent|undefined;
  const p=boundedPush(o=>{a=o.agent;expect(o.timeout).toBe(PUSH_IDLE);return Promise.resolve('ok');});
  const q=boundedPush(o=>{b=o.agent;return new Promise(()=>{});});const settle=expect(q).rejects.toThrow();
  await vi.advanceTimersByTimeAsync(0);expect(await p).toBe('ok');expect(a).not.toBe(b);const destroy=vi.spyOn(b!,'destroy');expect(destroy).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(PUSH_DEADLINE);await settle;expect(destroy).toHaveBeenCalledOnce();expect(vi.getTimerCount()).toBe(0);
});
