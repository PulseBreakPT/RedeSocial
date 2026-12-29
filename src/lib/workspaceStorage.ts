import {REVIEW_PREFIX_BUILD} from '../api/reviewScope';
const REVIEW_KEY='lusorae-review:';
export const workspaceKey=(key:string,review=REVIEW_PREFIX_BUILD)=>review?REVIEW_KEY+key:key;
/** Namespacing prevents accidental cross-workspace reads/deletes, not hostile same-origin scripts. */
export function workspaceStorage(native:Storage,review=REVIEW_PREFIX_BUILD):Storage {
 if(!review)return native;
 const keys=()=>{const out:string[]=[];for(let i=0;i<native.length;i++){const key=native.key(i);if(key?.startsWith(REVIEW_KEY))out.push(key.slice(REVIEW_KEY.length));}return out;};
 return {
  get length(){return keys().length;},
  key:index=>keys()[index]??null,
  getItem:key=>native.getItem(workspaceKey(key,true)),
  setItem:(key,value)=>native.setItem(workspaceKey(key,true),value),
  removeItem:key=>native.removeItem(workspaceKey(key,true)),
  clear:()=>{for(const key of keys())native.removeItem(workspaceKey(key,true));},
 };
}
export const localState=REVIEW_PREFIX_BUILD?()=>workspaceStorage(localStorage,true):()=>localStorage;
export const sessionState=REVIEW_PREFIX_BUILD?()=>workspaceStorage(sessionStorage,true):()=>sessionStorage;
