import {describe,it,expect} from 'vitest';
import {privacyResponseTarget} from './privacyDeadlines';
describe('meta operacional de resposta RGPD',()=>{
 it('trunca em fevereiro comum e bissexto',()=>{expect(privacyResponseTarget(Date.UTC(2027,0,31,15))).toBe(Date.UTC(2027,1,28));expect(privacyResponseTarget(Date.UTC(2028,0,31,15))).toBe(Date.UTC(2028,1,29));});
 it('interpreta a data de Lisboa em verão e não conta fixamente 30 dias',()=>{expect(privacyResponseTarget(Date.UTC(2027,7,31,23,30))).toBe(Date.UTC(2027,8,30,23,30));expect(privacyResponseTarget(Date.UTC(2027,2,31,18))).toBe(Date.UTC(2027,3,30));});
});
