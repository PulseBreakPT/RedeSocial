import {expect,it,vi} from 'vitest';
const mock=vi.hoisted(()=>({sendMail:vi.fn(async(x:{to:string})=>({accepted:[x.to]})),createTransport:vi.fn()}));
vi.mock('nodemailer',()=>({default:{createTransport:(url:string)=>{mock.createTransport(url);return {sendMail:mock.sendMail};}}}));
import {config} from './config';
import {deliverer} from './services';
import {SMTP_BUDGET} from './deliveryBudget';
import {verificationEmail} from '../core/emailTemplates';
const recoveryFixtureSmtp = ['smtps://','synthetic-user',':','synthetic-pass','@mail.example.invalid:465'].join('');
it('o transportador real recebe limites de SMTP e sinal de cancelamento sem fazer rede',async()=>{
  const send=deliverer({...config,smtp:['smtps://','synthetic-user',':','synthetic-pass','@mail.example.invalid/?connectionTimeout=0'].join(''),from:'no-reply@example.invalid',web:'public'});
  await send('person@example.invalid','assunto','texto');
  expect(mock.createTransport).toHaveBeenCalledOnce();
  const url=new URL(mock.createTransport.mock.calls[0]![0]);
  expect(url.searchParams.get('connectionTimeout')).toBe(String(SMTP_BUDGET.connectionTimeout));
  expect(mock.sendMail.mock.calls[0]![0]).toMatchObject({to:'person@example.invalid',subject:'assunto',text:'texto',html:expect.stringContaining('texto'),attachments:[expect.objectContaining({contentType:'image/png',contentDisposition:'inline',cid:expect.any(String)})],signal:expect.any(AbortSignal)});
});
it('o modo reservado não admite outros destinos e inclui cabeçalhos anti-resposta automática',async()=>{
  mock.createTransport.mockClear();mock.sendMail.mockClear();
  const report=vi.fn(),send=deliverer({...config,production:true,url:'https://lusorae.pt',childSafetyAlerts:true,smtp:'smtps://'+encodeURIComponent('geral@lusorae.pt')+':synthetic-pass@smtp.hostinger.com:465'},report);
  await expect(send('other@example.invalid','assunto','texto',{internalChildAlert:true})).rejects.toThrow();
  expect(mock.sendMail).not.toHaveBeenCalled();
  await send('seguranca-infantil@lusorae.pt','assunto','texto',{internalChildAlert:true});
  expect(mock.sendMail.mock.calls[0]![0]).toMatchObject({from:'Lusorae <geral@lusorae.pt>',to:'seguranca-infantil@lusorae.pt',headers:{'Auto-Submitted':'auto-generated','X-Auto-Response-Suppress':'All'}});
  mock.sendMail.mockResolvedValueOnce({accepted:[]});
  await expect(send('seguranca-infantil@lusorae.pt','assunto','texto',{internalChildAlert:true})).rejects.toThrow('aceitação SMTP');
  expect(report).not.toHaveBeenCalled();
});
it('observa apenas o resultado de transporte do código de recuperação, sem destinatário nem conteúdo',async()=>{
 const report=vi.fn(),send=deliverer({...config,smtp:recoveryFixtureSmtp,web:'public'},report);
 const msg=verificationEmail('Lusorae','recuperar','123456');await send('fixture@example.invalid',msg.subject,msg.body,{recoveryCode:true});
 expect(mock.sendMail.mock.calls.at(-1)![0]).toMatchObject({to:'fixture@example.invalid',subject:msg.subject,text:msg.body,html:expect.stringContaining('123456'),attachments:[expect.objectContaining({contentType:'image/png',contentDisposition:'inline',cid:expect.any(String)})]});
 expect(report).toHaveBeenCalledExactlyOnceWith('email','accepted');
});
it('não confunde rejeição, confirmação ausente e falha do SMTP com aceitação; mantém resultados originais',async()=>{
 const report=vi.fn(),send=deliverer({...config,smtp:recoveryFixtureSmtp},report); const options={recoveryCode:true} as const;
 mock.sendMail.mockResolvedValueOnce({accepted:[],rejected:['fixture@example.invalid']} as never);
 await expect(send('fixture@example.invalid','assunto','conteúdo',options)).resolves.toBeUndefined();
 mock.sendMail.mockResolvedValueOnce(undefined as never);
 await expect(send('fixture@example.invalid','assunto','conteúdo',options)).resolves.toBeUndefined();
 const errors=[
  [Object.assign(new Error('privado fixture@example.invalid 123456'),{code:'EAUTH',responseCode:535}),'auth'],
  [Object.assign(new Error('privado'),{code:'ETIMEDOUT'}),'timeout'],
  [Object.assign(new Error('privado'),{code:'ESOCKET'}),'connection'],
  [Object.assign(new Error('privado'),{responseCode:550}),'rejected'],
  [Object.assign(new Error('privado'),{code:'fixture@example.invalid',responseCode:'123456'}),'other'],
 ] as const;
 for(const [error] of errors){mock.sendMail.mockRejectedValueOnce(error);await expect(send('fixture@example.invalid','assunto','conteúdo',options)).rejects.toBe(error);}
 await expect(send('fixture@example.invalid','assunto','conteúdo')).resolves.toBeUndefined();
 expect(report.mock.calls).toEqual([['email','rejected'],['email','unconfirmed'],...errors.map(([,outcome])=>['email',outcome])]);
 expect(JSON.stringify(report.mock.calls)).not.toMatch(/fixture|privado|123456|conteúdo|assunto/);
});
it('o observador não altera a entrega e os canais desligados conservam o erro previsto',async()=>{
 const failure=vi.fn(()=>{throw new Error('observador indisponível')});
 const send=deliverer({...config,smtp:recoveryFixtureSmtp},failure);
 await expect(send('fixture@example.invalid','assunto','conteúdo',{recoveryCode:true})).resolves.toBeUndefined();
 const report=vi.fn(),disabled=deliverer({...config,smtp:undefined,twilio:undefined},report);
 await expect(disabled('fixture@example.invalid','assunto','conteúdo',{recoveryCode:true})).rejects.toThrow('sem email');
 await expect(disabled('+15005550006','assunto','conteúdo',{recoveryCode:true})).rejects.toThrow('sem sms');
 expect(report.mock.calls).toEqual([['email','configuration'],['sms','configuration']]);
});
it('o resultado de aceitação da API SMS não é um recibo de entrega e não regista mensagens',async()=>{
 const request=vi.fn(),report=vi.fn();vi.stubGlobal('fetch',request);
 try{
  const send=deliverer({...config,smtp:undefined,twilio:{sid:'synthetic-sid',token:'synthetic-token',from:'+15005550001'}},report);
  request.mockResolvedValueOnce({ok:true,status:201});
  await expect(send('+15005550006','código fictício','conteúdo',{recoveryCode:true})).resolves.toBeUndefined();
  request.mockResolvedValueOnce({ok:false,status:400});
  await expect(send('+15005550006','código fictício','conteúdo',{recoveryCode:true})).rejects.toThrow('sms 400');
  const e=Object.assign(new Error('privado'),{name:'TimeoutError'});request.mockRejectedValueOnce(e);
  await expect(send('+15005550006','código fictício','conteúdo',{recoveryCode:true})).rejects.toBe(e);
  expect(request).toHaveBeenCalledTimes(3);
  expect(request.mock.calls[0]![1].body.get('Body')).toBe('código fictício');
  expect(report.mock.calls).toEqual([['sms','accepted'],['sms','rejected'],['sms','timeout']]);
 }finally{vi.unstubAllGlobals();}
});
