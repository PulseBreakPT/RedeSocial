import { describe, expect, it } from 'vitest';
import { clearStoryDrafts, dropStoryDraft, pruneStoryDrafts, readStoryDraft, saveStoryDraft, storyDraftGeneration } from './storyDrafts';
const DAY = 864e5, now = 10 * DAY;
function browser() {
  const values = new Map<string,string>();
  const s = { get length() { return values.size; }, key: (n:number) => [...values.keys()][n] ?? null, getItem: (k:string) => values.get(k) ?? null, setItem: (k:string,v:string) => {values.set(k,v);}, removeItem: (k:string) => {values.delete(k);} };
  return { values, s, source: () => s };
}
describe('retenção de rascunhos de histórias', () => {
  it('elimina fisicamente o rascunho ao atingir os sete dias', () => {
    const {values,source}=browser();saveStoryDraft('ana',{text:'sintético'},false,now-7*DAY,source);
    expect(readStoryDraft('ana',now,source)).toBeUndefined();expect(values.size).toBe(0);
  });
  it('mantém o rascunho válido mais recente', () => {
    const {values,source}=browser();saveStoryDraft('ana',{text:'manual'},false,now-2*DAY,source);saveStoryDraft('ana',{text:'automático'},true,now-DAY,source);
    expect(readStoryDraft('ana',now,source)).toEqual({text:'automático'});expect(values.size).toBe(2);
  });
  it('limpa expirados de várias contas mas preserva os válidos e estados alheios', () => {
    const {values,source}=browser();
    saveStoryDraft('ana',{},false,now-7*DAY,source);saveStoryDraft('ana',{},true,now-8*DAY,source);saveStoryDraft('rui',{text:'válido'},false,now-DAY,source);values.set('largo:preferencias','{}');
    pruneStoryDrafts(now,source);expect([...values.keys()].sort()).toEqual(['largo:historia:rui','largo:preferencias']);
  });
  it('apaga apenas os rascunhos da conta eliminada', () => {
    const {values,source}=browser();saveStoryDraft('ana',{},false,now,source);saveStoryDraft('ana',{},true,now,source);saveStoryDraft('rui',{},false,now,source);
    clearStoryDrafts('ana',source);expect([...values.keys()]).toEqual(['largo:historia:rui']);
  });
  it('não recupera conteúdo inválido nem destrói o outro rascunho válido', () => {
    const {values,source}=browser();values.set('largo:historia:ana','{');saveStoryDraft('ana',{text:'válido'},true,now,source);
    expect(readStoryDraft('ana',now,source)).toEqual({text:'válido'});expect(values.has('largo:historia:ana')).toBe(false);
  });
  it('não prolonga indefinidamente a retenção com data futura', () => {
    const {values,source}=browser();saveStoryDraft('ana',{},false,now+DAY,source);pruneStoryDrafts(now,source);expect(values.size).toBe(0);
  });
  it('fechar edição automática não apaga o rascunho explícito', () => {
    const {values,source}=browser();saveStoryDraft('ana',{},true,now,source);saveStoryDraft('ana',{},false,now,source);dropStoryDraft('ana',true,source);
    expect([...values.keys()]).toEqual(['largo:historia:ana']);
  });
  it('não impede a eliminação da conta se o navegador bloquear localStorage', () => {
    const blocked=()=>{throw new Error('bloqueado');};expect(()=>clearStoryDrafts('ana',blocked)).not.toThrow();expect(()=>pruneStoryDrafts(now,blocked)).not.toThrow();expect(readStoryDraft('ana',now,blocked)).toBeUndefined();
  });
});


describe('geração das escritas assíncronas de histórias', () => {
  it('uma escrita antiga não volta a ser válida após fechar e reabrir', async () => {
    const {values,source}=browser(), g=storyDraftGeneration();g.open();const old=g.ticket();
    let complete!: (w:object)=>void;
    const saveLater=new Promise<object>(done=>{complete=done;}).then(w=>{if(old())saveStoryDraft('ana',w,false,now,source);});
    g.close();clearStoryDrafts('ana',source);g.open();complete({text:'antigo'});await saveLater;
    expect(values.size).toBe(0);expect(g.ticket()()).toBe(true);
  });
  it('mudança de editor/conta não concede validade à geração anterior', () => {
    const a=storyDraftGeneration(), b=storyDraftGeneration();a.open();const old=a.ticket();a.close();b.open();
    expect(old()).toBe(false);expect(b.ticket()()).toBe(true);
  });
  it('descartar ou publicar invalida autosave e gravação manual anteriores', () => {
    const g=storyDraftGeneration();g.open();const manual=g.ticket(), auto=g.ticket();g.invalidate();
    expect(manual()).toBe(false);expect(auto()).toBe(false);expect(g.ticket()()).toBe(true);
  });
  it('tickets obtidos depois de fechar não ganham validade ao reabrir', () => {
    const g=storyDraftGeneration();g.open();g.close();const closed=g.ticket();g.open();expect(closed()).toBe(false);
  });
});
