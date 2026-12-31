import {QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, fireEvent, render, screen, within} from '@testing-library/react';
import {MemoryRouter} from 'react-router';
import {afterEach, expect, it, vi} from 'vitest';
import type {Chat, Me} from '../../core/types';
import {q, queryClient} from '../api/queries';
import type {Out} from '../api/backend';
const {rpc}=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock('../api/backend',async real=>({...await real<typeof import('../api/backend')>(),rpc}));
vi.mock('../ui/media',async real=>({...await real<typeof import('../ui/media')>(),Gallery:({media}:{media:{id:string}[]})=><div>{media.map(m=><span key={m.id}>{m.id}</span>)}</div>,Audio:({m}:{m:{id:string}})=><span>{m.id}</span>,FileRow:({m}:{m:{name:string}})=><span>{m.name}</span>}));
const me={id:'eu-teste',name:'Pessoa fictícia',settings:{}} as Me;
const chat:Chat={id:'chat-teste',name:'Conversa teste',kind:'conversa',isGroup:true,people:[],lists:[],tone:0,unread:0,mentioned:false,muted:false,pinned:false,archived:false,locked:false,request:false,vanish:0,secret:false,admin:false,canWrite:false,pins:[],nicks:{},members:2,closed:false,own:false,can:{},ask:false,canAll:false};
const shared:Out<'getShared'>={media:[{kind:'foto',id:'foto-ficticia'}],audio:[{media:{kind:'audio',id:'audio-ficticio'},from:me,at:Date.now(),id:'msg-audio'}],files:Array.from({length:6},(_,i)=>({kind:'ficheiro',id:`file-${i}`,name:`Ficheiro fictício ${i}`})),links:Array.from({length:6},(_,i)=>`https://example.test/partilha-${i}`)};
const empty={media:[],audio:[],files:[],links:[]};
function later<T>(){let resolve!:(v:T)=>void;const promise=new Promise<T>(yes=>{resolve=yes;});return {promise,resolve};}
const slow={timeout:10000};
const tabs=['Imagens e vídeos','Áudio','Ficheiros','Ligações'];
const select=(name:string)=>fireEvent.click(within(screen.getByRole('group',{name:'Partilhado'})).getByRole('button',{name}));
const calls=()=>rpc.mock.calls.filter(([op])=>op==='getShared');
async function draw(get:()=>Promise<unknown>,conversation=chat,account=me){
 vi.stubGlobal('matchMedia',()=>({matches:false,addEventListener(){},removeEventListener(){}}));vi.stubGlobal('ResizeObserver',class{observe(){} disconnect(){}});
 queryClient.setQueryData(q('getMe').queryKey,account);rpc.mockImplementation(op=>op==='getChat'?Promise.resolve(conversation):op==='getShared'?get():Promise.resolve([]));
 const {default:ChatDetails}=await import('./conversa/Detalhes');render(<QueryClientProvider client={queryClient}><MemoryRouter><ChatDetails id={conversation.id} onClose={()=>{}}/></MemoryRouter></QueryClientProvider>);await screen.findByText('Conversa teste',{},slow);
}
afterEach(()=>{cleanup();queryClient.clear();vi.clearAllMocks();vi.unstubAllGlobals();});
it('todos os separadores distinguem o carregamento de vazio confirmado, sem pedidos adicionais',async()=>{
 const pending=later<typeof empty>();await draw(()=>pending.promise);
 for(const name of tabs){select(name);expect(screen.getByRole('status').textContent).toContain('A carregar conteúdos partilhados');expect(screen.queryByText('Ainda não há nada.')).toBeNull();}
 expect(calls()).toHaveLength(1);await act(async()=>pending.resolve(empty));
 for(const name of tabs){select(name);await screen.findByText('Ainda não há nada.',{},slow);expect(screen.queryByRole('alert')).toBeNull();}
 expect(calls()).toHaveLength(1);
},45000);
it('falha de atualização retira conteúdo e pesquisa em cache de TODOS os separadores',async()=>{
 const response=vi.fn().mockResolvedValueOnce(shared).mockRejectedValueOnce(new Error('Rede indisponível')).mockResolvedValueOnce(empty);
 await draw(response);await screen.findByText('foto-ficticia',{},slow);
 select('Áudio');expect(screen.getByText('audio-ficticio')).toBeTruthy();select('Ficheiros');expect(screen.getByText('Ficheiro fictício 0')).toBeTruthy();expect(screen.getByRole('searchbox')).toBeTruthy();select('Ligações');expect(screen.getByRole('link',{name:shared.links[0]})).toBeTruthy();
 await act(async()=>{await queryClient.refetchQueries({queryKey:q('getShared',{id:chat.id}).queryKey});});
 for(const name of tabs){select(name);await screen.findByRole('alert',{},slow);expect(screen.queryByText('foto-ficticia')).toBeNull();expect(screen.queryByText('audio-ficticio')).toBeNull();expect(screen.queryByText('Ficheiro fictício 0')).toBeNull();expect(screen.queryByRole('link',{name:shared.links[0]})).toBeNull();expect(screen.queryByRole('searchbox')).toBeNull();expect(screen.queryByText('Ainda não há nada.')).toBeNull();}
 await act(async()=>{await queryClient.refetchQueries({queryKey:q('getShared',{id:chat.id}).queryKey});});
 expect(await screen.findByText('Ainda não há nada.',{},slow)).toBeTruthy();expect(calls()).toHaveLength(3);
},45000);
it('a conversa secreta não monta separadores nem pede conteúdos partilhados, mesmo com cache anterior',async()=>{
 queryClient.setQueryData(q('getShared',{id:chat.id}).queryKey,shared,{updatedAt:1});
 await draw(async()=>shared,{...chat,secret:true});expect(screen.queryByRole('group',{name:'Partilhado'})).toBeNull();expect(screen.queryByText('foto-ficticia')).toBeNull();expect(calls()).toHaveLength(0);
},45000);
it('na nova montagem de conta com cache descartada não surge conteúdo da conta anterior',async()=>{
 await draw(async()=>shared);await screen.findByText('foto-ficticia',{},slow);cleanup();queryClient.clear();
 const pending=later<typeof empty>();await draw(()=>pending.promise,chat,{...me,id:'segunda-conta-ficticia'});expect(screen.queryByText('foto-ficticia')).toBeNull();expect(screen.getByRole('status').textContent).toContain('A carregar');await act(async()=>pending.resolve(empty));await screen.findByText('Ainda não há nada.',{},slow);
},45000);
it('uma conversa calada volta a tocar: pede para ouvir, e não para calar para sempre',async()=>{
 await draw(async()=>empty,{...chat,muted:true});fireEvent.click(screen.getByRole('button',{name:'Calada'}));
 expect(rpc.mock.calls.filter(([op])=>op==='setChat').map(([,i])=>i)).toEqual([{id:chat.id,muted:-1}]);
},45000);
