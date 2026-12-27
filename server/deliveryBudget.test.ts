import {afterEach,expect,it,vi} from 'vitest';
import {Agent} from 'node:https';
import nodemailer from 'nodemailer';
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
it('impede degradação de TLS, substituição de servidor e opções inseguras, mantendo SMTP autenticado',()=>{
  const uri=new URL(['smtp://','synthetic-user',':','synthetic-pass','@mail.example.invalid:587/?ignoreTLS=true&requireTLS=false&opportunisticTLS=true&tls.rejectUnauthorized=false&tls.minVersion=TLSv1&tls.servername=other.example.invalid&service=gmail&proxy=http%3A%2F%2Fother.example.invalid&lmtp=true&forceAuth=false'].join(''));
  const safe=new URL(boundedSmtpUrl(uri.href));
  expect(safe.protocol).toBe('smtp:');expect(safe.hostname).toBe('mail.example.invalid');expect(safe.port).toBe('587');
  expect(safe.username).toBe(uri.username);expect(safe.password).toBe(uri.password);
  expect(Object.fromEntries(safe.searchParams)).toMatchObject({requireTLS:'true',ignoreTLS:'false',opportunisticTLS:'false',forceAuth:'true','tls.rejectUnauthorized':'true','tls.minVersion':'TLSv1.2'});
  for(const key of ['tls.servername','service','proxy','lmtp'])expect(safe.searchParams.has(key)).toBe(false);
});
it('o Nodemailer interpreta efetivamente as opções de TLS sem ligar à rede',()=>{
  for(const [scheme,port,secure] of [['smtp','587',false],['smtps','465',true]] as const){
    const uri=[scheme,'://','synthetic-user',':','synthetic-pass','@mail.example.invalid:',port,'/?tls.rejectUnauthorized=false&ignoreTLS=true'].join('');
    const mail=nodemailer.createTransport(boundedSmtpUrl(uri));
    const options=(mail as unknown as {transporter:{options:unknown}}).transporter.options;
    expect(options).toMatchObject({host:'mail.example.invalid',port:Number(port),secure,requireTLS:true,ignoreTLS:false,opportunisticTLS:false,forceAuth:true,tls:{rejectUnauthorized:true,minVersion:'TLSv1.2'},logger:false,debug:false});
    mail.close();
  }
});
it('recusa transportes não SMTP e configurações sem autenticação, sem expor segredos',()=>{
  for(const invalid of ['https://mail.example.invalid','direct://mail.example.invalid','smtp://mail.example.invalid','smtps://synthetic-user@mail.example.invalid',['smtps://','synthetic-user',':','synthetic-pass','@mail.example.invalid/secret'].join('')])expect(()=>boundedSmtpUrl(invalid)).toThrow('Configuração SMTP inválida.');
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
