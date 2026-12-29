import {expect,it,vi} from 'vitest';
const mock=vi.hoisted(()=>({sendMail:vi.fn(async(x:{to:string})=>({accepted:[x.to]})),createTransport:vi.fn()}));
vi.mock('nodemailer',()=>({default:{createTransport:(url:string)=>{mock.createTransport(url);return {sendMail:mock.sendMail};}}}));
import {config} from './config';
import {deliverer} from './services';
import {SMTP_BUDGET} from './deliveryBudget';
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
  const send=deliverer({...config,production:true,url:'https://lusorae.pt',childSafetyAlerts:true,smtp:'smtps://'+encodeURIComponent('geral@lusorae.pt')+':synthetic-pass@smtp.hostinger.com:465'});
  await expect(send('other@example.invalid','assunto','texto',{internalChildAlert:true})).rejects.toThrow();
  expect(mock.sendMail).not.toHaveBeenCalled();
  await send('seguranca-infantil@lusorae.pt','assunto','texto',{internalChildAlert:true});
  expect(mock.sendMail.mock.calls[0]![0]).toMatchObject({from:'Lusorae <geral@lusorae.pt>',to:'seguranca-infantil@lusorae.pt',headers:{'Auto-Submitted':'auto-generated','X-Auto-Response-Suppress':'All'}});
  mock.sendMail.mockResolvedValueOnce({accepted:[]});
  await expect(send('seguranca-infantil@lusorae.pt','assunto','texto',{internalChildAlert:true})).rejects.toThrow('aceitação SMTP');
});
