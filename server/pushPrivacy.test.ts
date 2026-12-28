import {expect,it,vi} from 'vitest';
const mock=vi.hoisted(()=>({sendNotification:vi.fn(async(..._args:unknown[])=>({statusCode:201}))}));
vi.mock('web-push',()=>({generateVAPIDKeys:()=>({publicKey:'publica-sintetica',privateKey:'privada-sintetica'}),sendNotification:mock.sendNotification}));
import {createVault} from '../core/auth';
import {pusher} from './services';
import {config} from './config';

const notice={title:'Pessoa sintética',text:'Mensagem privada de ensaio',href:'/mensagens/chat-sintetico',tag:'chat-sintetico'};
const sub=(suffix:string)=>JSON.stringify({endpoint:'https://fcm.googleapis.com/fcm/send/'+suffix,keys:{auth:Buffer.alloc(16,1).toString('base64url'),p256dh:Buffer.alloc(65,4).toString('base64url')}});

it('envia apenas um aviso neutro e não envia conteúdo a sessões expiradas ou de outra conta',async()=>{
 const v=createVault(),now=Date.now();
 for(const [id,user,at] of [['valid','ana',now],['expired','ana',now-91*86400000],['wrong','bia',now]] as const)v.sessions.put({id,user,at,seen:now,ua:'Teste',ip:'127.0.0.1'});
 for(const session of ['valid','expired','wrong','missing'])v.push.put({id:session,user:'ana',session,sub:sub(session)});
 await pusher(config,v).send('ana',notice);
 expect(mock.sendNotification).toHaveBeenCalledTimes(1);
 expect(mock.sendNotification.mock.calls[0]?.[0]).toMatchObject({endpoint:'https://fcm.googleapis.com/fcm/send/valid'});
 expect(JSON.parse(mock.sendNotification.mock.calls[0]?.[1] as string)).toEqual({title:'Lusorae',text:'Tens atividade nova. Abre o Lusorae para ver.',tag:'lusorae-activity',href:'/'});
 expect(v.push.all().map(s=>s.id)).toEqual(['valid']);
});

it('se a sessão for revogada antes do transporte, descarta a notificação',async()=>{
 mock.sendNotification.mockClear();
 const v=createVault(),now=Date.now();
 v.sessions.put({id:'s',user:'ana',at:now,seen:now,ua:'Teste',ip:'127.0.0.1'});
 v.push.put({id:'s',user:'ana',session:'s',sub:sub('s')});
 const send=pusher(config,v).send('ana',notice);
 v.sessions.del('s');
 await send;
 expect(mock.sendNotification).not.toHaveBeenCalled();
 expect(v.push.all()).toEqual([]);
});

it('um erro de entrega antigo não remove uma subscrição substituída entretanto',async()=>{
 mock.sendNotification.mockClear();
 const v=createVault(),now=Date.now();
 for(const id of ['s','novo'])v.sessions.put({id,user:'ana',at:now,seen:now,ua:'Teste',ip:'127.0.0.1'});
 v.push.put({id:'sub',user:'ana',session:'s',sub:sub('s')});
 let reject!:(e:unknown)=>void;
 mock.sendNotification.mockImplementationOnce(()=>new Promise((_resolve,no)=>{reject=no;}));
 const send=pusher(config,v).send('ana',notice);await Promise.resolve();
 expect(mock.sendNotification).toHaveBeenCalledOnce();
 v.push.patch('sub',{session:'novo',sub:sub('novo')});
 reject({statusCode:410});await send;
 expect(v.push.get('sub')?.session).toBe('novo');
});
