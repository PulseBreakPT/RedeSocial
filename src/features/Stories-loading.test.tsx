import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({show:vi.fn(),toast:vi.fn(),studio:vi.fn(),camera:vi.fn()}));
vi.mock('../api/backend',()=>({rpc:vi.fn()}));
vi.mock('../ui/modal',()=>({show:mocks.show}));
vi.mock('../ui/toast',()=>({toast:mocks.toast}));
beforeEach(()=>{vi.resetModules();vi.clearAllMocks();});
afterEach(()=>{vi.doUnmock('./story/Studio');vi.doUnmock('./story/Camera');});

it('o percurso de nova história só abre quando o Studio e a Câmara necessários estão prontos',async()=>{
  let resolve!:()=>void;
  const waiting=new Promise<void>(r=>{resolve=r;});
  vi.doMock('./story/Camera',async()=>{mocks.camera();await waiting;return {default:()=>null};});
  vi.doMock('./story/Studio',()=>{mocks.studio();return {Studio:()=>null};});
  const {openStoryMaker}=await import('./Stories');
  openStoryMaker();
  try{
    await vi.waitFor(()=>{expect(mocks.camera).toHaveBeenCalledOnce();expect(mocks.studio).toHaveBeenCalledOnce();});
    await new Promise(r=>setTimeout(r,20));
    expect(mocks.show).not.toHaveBeenCalled();
  }finally{resolve();await vi.dynamicImportSettled();}
  await vi.waitFor(()=>expect(mocks.show).toHaveBeenCalledOnce());
});
it('historias de ligação abrem só o Studio, sem carregar a Câmara',async()=>{
  vi.doMock('./story/Camera',()=>{mocks.camera();return {default:()=>null};});
  vi.doMock('./story/Studio',()=>{mocks.studio();return {Studio:()=>null};});
  const {openStoryMaker}=await import('./Stories');
  openStoryMaker({link:'https://synthetic.invalid'});
  await vi.waitFor(()=>expect(mocks.show).toHaveBeenCalledOnce());
  expect(mocks.camera).not.toHaveBeenCalled();
  const close=vi.fn();
  expect(mocks.show.mock.calls[0]![0](close).props).toMatchObject({link:'https://synthetic.invalid',onClose:close});
});
it('a falha da Câmara não abre um editor inutilizável e apresenta erro recuperável',async()=>{
  vi.doMock('./story/Camera',()=>{mocks.camera();throw new Error('falha sintética de módulo');});
  vi.doMock('./story/Studio',()=>{mocks.studio();return {Studio:()=>null};});
  const {openStoryMaker}=await import('./Stories');
  openStoryMaker();
  await vi.waitFor(()=>expect(mocks.toast).toHaveBeenCalledWith('Não deu para abrir. Vê se tens rede e tenta outra vez.'));
  await vi.dynamicImportSettled();
  expect(mocks.show).not.toHaveBeenCalled();expect(mocks.toast).toHaveBeenCalledOnce();
});
it('a falha de Studio também não abre o editor, mesmo que a Câmara chegue depois',async()=>{
  let resolve!:()=>void;
  const waiting=new Promise<void>(r=>{resolve=r;});
  vi.doMock('./story/Camera',async()=>{mocks.camera();await waiting;return {default:()=>null};});
  vi.doMock('./story/Studio',()=>{mocks.studio();throw new Error('falha sintética de Studio');});
  const {openStoryMaker}=await import('./Stories');
  openStoryMaker();
  try{
    await vi.waitFor(()=>expect(mocks.toast).toHaveBeenCalledOnce());
    expect(mocks.show).not.toHaveBeenCalled();
  }finally{resolve();await vi.dynamicImportSettled();}
  expect(mocks.show).not.toHaveBeenCalled();expect(mocks.toast).toHaveBeenCalledOnce();
});
