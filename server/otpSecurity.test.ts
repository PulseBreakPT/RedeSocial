// @vitest-environment node
import {describe,expect,it} from 'vitest';
import {randomBytes} from 'node:crypto';
import {otpDigest} from './otpSecurity';
import {digest} from '../core/auth';

describe('MAC de códigos temporários',()=>{
 it('sobrevive a reinícios quando configurado com a mesma chave dedicada',async()=>{
   const key=randomBytes(32).toString('hex'),value='recuperar:teste@example.invalid:123456',a=otpDigest(key),b=otpDigest(key);
   const mac=await a(value);
   expect(mac).toMatch(/^[a-f0-9]{64}$/);
   expect(await b(value)).toBe(mac);
   expect(mac).not.toBe(await digest(value));
   expect(await a(value.replace('recuperar:','entrar:'))).not.toBe(mac);
   expect(await a(value.replace('123456','654321'))).not.toBe(mac);
   expect(await otpDigest(randomBytes(32).toString('hex'))(value)).not.toBe(mac);
 });
 it('a ausência de chave produz fallback efémero, e uma configuração inválida recusa arranque sem incluir o valor',async()=>{
   const value='entrar:teste@example.invalid:123456';
   expect(await otpDigest()(value)).not.toBe(await otpDigest()(value));
   for(const invalid of ['','curta','a'.repeat(63), 'z'.repeat(64), ' '+randomBytes(32).toString('hex')]){
     expect(()=>otpDigest(invalid)).toThrow(/^LARGO_OTP_KEY tem de conter exatamente 32 bytes em hexadecimal\.$/);
   }
 });
});
