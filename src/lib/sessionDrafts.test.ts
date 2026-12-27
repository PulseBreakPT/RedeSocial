// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {clearDraftSession,messageDrafts,postDraft,readLegacyChatDrafts,saveMessageDraft,sessionDraftEpoch,unlocked,unlockForSession} from './sessionDrafts';

beforeEach(()=>{localStorage.clear();clearDraftSession(false);});
afterEach(()=>{localStorage.clear();clearDraftSession(false);});
describe('Privacidade dos rascunhos e desbloqueio local',()=>{
 it('não lê nem reimporta mensagens privadas legadas na aplicação real',()=>{
   const getItem=vi.fn(()=>JSON.stringify({'ana:conversa':'texto privado'})),removeItem=vi.fn();
   expect(readLegacyChatDrafts(false,()=>({getItem,removeItem}))).toEqual({});
   expect(getItem).not.toHaveBeenCalled();expect(removeItem).toHaveBeenCalledWith('largo:rascunhos');
 });
 it('limpa rascunhos de mensagens normais e secretas, publicações e desbloqueio no limite de sessão',()=>{
   const e=sessionDraftEpoch();saveMessageDraft(e,'ana:conversa','texto');saveMessageDraft(e,'secreta:ana:conversa','texto secreto');
   postDraft.write(e,'ana',{text:'post',parts:['parte']});expect(unlockForSession(e)).toBe(true);
   clearDraftSession(false);
   expect(messageDrafts.get()).toEqual({});expect(postDraft.read('ana')).toEqual({text:''});expect(unlocked.get()).toBe(0);
   expect(localStorage.getItem('largo:rascunhos')).toBeNull();
 });
 it('ignora cleanup, escrita ou confirmação atrasada da sessão anterior',()=>{
   const old=sessionDraftEpoch();clearDraftSession(false);const current=sessionDraftEpoch();
   saveMessageDraft(current,'ana:conversa','novo');postDraft.write(current,'ana',{text:'novo'});
   saveMessageDraft(old,'ana:conversa','antigo');postDraft.write(old,'ana',{text:'antigo'});expect(unlockForSession(old)).toBe(false);
   expect(messageDrafts.get()).toEqual({'ana:conversa':'novo'});expect(postDraft.read('ana')).toEqual({text:'novo'});expect(unlocked.get()).toBe(0);
 });
 it('a demonstração só recupera mensagens ordinárias válidas',()=>{
   expect(readLegacyChatDrafts(true,()=>({getItem:()=>JSON.stringify({'ana:c':'demo','secreta:ana:c':'segredo','invalid':3}),removeItem:vi.fn()}))).toEqual({'ana:c':'demo'});
 });
});
