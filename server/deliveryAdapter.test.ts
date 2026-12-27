import {expect,it,vi} from 'vitest';
const mock=vi.hoisted(()=>({sendMail:vi.fn(async(_x:unknown)=>({})),createTransport:vi.fn()}));
vi.mock('nodemailer',()=>({default:{createTransport:(url:string)=>{mock.createTransport(url);return {sendMail:mock.sendMail};}}}));
import {config} from './config';
import {deliverer} from './services';
import {SMTP_BUDGET} from './deliveryBudget';
it('o transportador real recebe limites de SMTP e sinal de cancelamento sem fazer rede',async()=>{
  const send=deliverer({...config,smtp:['smtps://','synthetic-user',':','synthetic-pass','@mail.example.invalid/?connectionTimeout=0'].join(''),from:'no-reply@example.invalid'});
  await send('person@example.invalid','assunto','texto');
  expect(mock.createTransport).toHaveBeenCalledOnce();
  const url=new URL(mock.createTransport.mock.calls[0]![0]);
  expect(url.searchParams.get('connectionTimeout')).toBe(String(SMTP_BUDGET.connectionTimeout));
  expect(mock.sendMail.mock.calls[0]![0]).toMatchObject({to:'person@example.invalid',subject:'assunto',text:'texto',signal:expect.any(AbortSignal)});
});
