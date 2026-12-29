import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { MediaUse, Post } from '../../core/types';
import { Slide } from './Videos';

const { returned, account } = vi.hoisted(() => ({ account: {current:'eu'}, returned: { current: null as {id:string; at:number; left:number}|null } }));
vi.mock('react-router',()=>({useNavigate:()=>vi.fn(),useSearchParams:()=>[new URLSearchParams(),vi.fn()]}));
vi.mock('../api/backend',()=>({rpc:vi.fn()}));
vi.mock('../api/queries',()=>({useMe:()=>({id:account.current,settings:{autoplay:false,legendas:false}}),useGetIf:vi.fn(),usePages:vi.fn(),keepPost:vi.fn(),reactTo:vi.fn()}));
vi.mock('../features/Comments',()=>({Comments:()=>null,openComments:vi.fn()}));
vi.mock('../features/Duo',()=>({Duo:()=>null}));
vi.mock('../features/people',()=>({FollowButton:()=>null,With:()=>null}));
vi.mock('../features/pick',()=>({pickPeople:vi.fn()}));
vi.mock('../features/PostCard',()=>({ReactButton:()=>null,RepostMenu:()=>null,SoundLink:()=>null,usePostMenu:()=>()=>[],Verified:()=>null}));
vi.mock('../features/PostList',()=>({Failed:()=>null,useMore:vi.fn()}));
vi.mock('../features/ShareDialog',()=>({openShare:vi.fn()}));
vi.mock('../features/Words',()=>({Words:()=>null}));
vi.mock('../lib/audio',()=>({setMuted:vi.fn(),useMuted:()=>true,useTrack:vi.fn()}));
vi.mock('../lib/mini',()=>({borrowed:()=>undefined,caught:(x:{at:number})=>x.at,mini:{set:vi.fn()},phrase:()=>0,resume:{get:()=>returned.current,set:vi.fn()},shrink:vi.fn(),still:()=>undefined}));
vi.mock('../lib/prefs',()=>({saving:()=>false,usePrefs:()=>({})}));
vi.mock('../lib/seen',()=>({useSeen:vi.fn()}));
vi.mock('../lib/view',()=>({useHabit:()=>['',vi.fn()]}));
vi.mock('../layout/composer-state',()=>({openComposer:vi.fn()}));
vi.mock('../ui/controls',()=>({Avatar:()=>null,Button:()=>null,Empty:()=>null,Go:()=>null,Icon:()=>null,IconButton:()=>null,reach:{}}));
vi.mock('../ui/kit',()=>({Menu:()=>null,Sr:()=>null,Tag:()=>null}));
vi.mock('../ui/Rich',()=>({Rich:()=>null}));
vi.mock('../ui/media',()=>({Follow:()=>null,Video:({m,start=0}:{m:MediaUse;start?:number})=>
  <video data-start={start} aria-label="Vídeo sintético" onLoadedMetadata={e=>{e.currentTarget.currentTime=(m.from??0)+start;}}/>}));
afterEach(()=>{cleanup();returned.current=null;account.current='eu';vi.clearAllMocks();});
const author={id:'autor',name:'Pessoa sintética',handle:'synthetic',friendship:'amigo',following:true} as Post['author'];
const media={id:'clip-a',kind:'video',from:10,to:30,dur:40} as MediaUse;
const post={id:'post-sintetico',author,media:[media],text:'',friendsWho:[],why:[],mine:false,commentCount:0,reposts:0,likes:0} as unknown as Post;
function show(initial=post){
  const props={post:initial,on:true,near:true,start:true,pair:false,talk:()=>{},talking:false};
  const ui=render(<Slide {...props}/>);
  const video=()=>ui.container.querySelector('video')!;
  return {video,change:(patch:Partial<typeof props>)=>ui.rerender(<Slide {...props} {...patch}/>),unmount:ui.unmount};
}
const position=(v:HTMLVideoElement,at:number)=>{v.currentTime=at;fireEvent.timeUpdate(v);};
const start=(v:HTMLVideoElement)=>Number(v.dataset.start);
it('mantém a posição relativa ao trocar de vídeo ativo e regressar ao mesmo vídeo',()=>{
  const ui=show(),first=ui.video();fireEvent.loadedMetadata(first);
  position(first,16.25);
  ui.change({on:false});const off=ui.video();expect(off).not.toBe(first);expect(start(off)).toBeCloseTo(6.25);
  ui.change({on:true});const back=ui.video();expect(back).not.toBe(off);fireEvent.loadedMetadata(back);
  expect(back.currentTime).toBeCloseTo(16.25);
});
it('mantém posição mesmo quando o vídeo sai da janela de montagem e depois volta',()=>{
  const ui=show();position(ui.video(),21.5);
  ui.change({on:false,near:false});expect(ui.video()).toBeNull();
  ui.change({on:true,near:true});expect(start(ui.video())).toBeCloseTo(11.5);
});
it('retoma a janela pequena uma vez, depois conserva a posição realmente observada',()=>{
  returned.current={id:post.id,at:8,left:0};
  const ui=show();expect(start(ui.video())).toBe(8);position(ui.video(),21);
  ui.change({on:false});ui.change({on:true});expect(start(ui.video())).toBe(11);
});
it('não transfere tempo para um ficheiro ou intervalo de corte diferente e esquece ao sair da página',()=>{
  const ui=show();position(ui.video(),19);
  ui.change({post:{...post,media:[{...media,id:'clip-b'}]}});expect(start(ui.video())).toBe(0);
  ui.change({post:{...post,media:[{...media,from:12}]}});expect(start(ui.video())).toBe(0);
  ui.unmount();const fresh=show();expect(start(fresh.video())).toBe(0);
});
it('não passa do fim declarado nem aceita valores fora do intervalo',()=>{
  const ui=show();position(ui.video(),17);position(ui.video(),5);
  ui.change({on:false});ui.change({on:true});expect(start(ui.video())).toBe(7);
  position(ui.video(),30);ui.change({on:false});ui.change({on:true});expect(start(ui.video())).toBe(0);
});
it('guarda a posição do último seek ou pausa, mesmo antes do próximo timeupdate',()=>{
  const ui=show();ui.video().currentTime=15;fireEvent.seeked(ui.video());
  ui.change({near:false,on:false});ui.change({near:true,on:true});expect(start(ui.video())).toBe(5);
  ui.video().currentTime=18;fireEvent.pause(ui.video());
  ui.change({near:false,on:false});ui.change({near:true,on:true});expect(start(ui.video())).toBe(8);
});
it('mudança da conta no mesmo Slide remonta o player e não recupera posição nem janela pequena antigas',()=>{
  returned.current={id:post.id,at:8,left:0};
  const ui=show(),first=ui.video();position(first,22);
  account.current='outra';ui.change({});
  expect(ui.video()).not.toBe(first);expect(start(ui.video())).toBe(0);
  position(ui.video(),15);
  account.current='eu';ui.change({});expect(start(ui.video())).toBe(0);
});
it('rerender normal não remonta nem procura outro instante; trocar ficheiro/corte também não recupera posição anterior ao voltar',()=>{
  const ui=show(),v=ui.video();position(v,16);
  ui.change({talking:true});expect(ui.video()).toBe(v);expect(v.currentTime).toBe(16);
  ui.change({post:{...post,media:[{...media,id:'clip-b'}]}});
  expect(ui.video()).not.toBe(v);fireEvent.loadedMetadata(ui.video());expect(ui.video().currentTime).toBe(10);
  ui.change({post});expect(start(ui.video())).toBe(0);
  ui.change({post:{...post,media:[{...media,from:12}]}});
  fireEvent.loadedMetadata(ui.video());expect(ui.video().currentTime).toBe(12);
  ui.change({post});expect(start(ui.video())).toBe(0);
});
