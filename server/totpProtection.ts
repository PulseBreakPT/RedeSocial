import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import type {TotpProtection} from '../core/auth';

const legacy=/^[A-Z2-7]{16,128}$/;
const format=/^totp-v1\$([a-f0-9]{24})\$((?:[a-f0-9]{2}){16,128})\$([a-f0-9]{32})$/;
const aad=(context:string)=>Buffer.from('lusorae-totp-v1\0'+context,'utf8');

/** A chave só existe no processo do servidor; o formato autenticado não altera o esquema. */
export function protectTotp(configured?:string,otherKeys:readonly(string|undefined)[]=[]):TotpProtection {
 if(configured!==undefined&&(!/^[a-f0-9]{64}$/i.test(configured)||otherKeys.some(key=>key?.toLowerCase()===configured.toLowerCase())))throw new Error('LARGO_TOTP_KEY exige 32 bytes em hexadecimal, independentes das chaves de OTP e backup.');
 const key=configured===undefined?undefined:Buffer.from(configured,'hex');
 return {
  seal(value,context){
   if(!legacy.test(value))throw new Error('Segredo TOTP inválido.');
   if(!key)return value;
   const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv,{authTagLength:16});
   cipher.setAAD(aad(context));
   const encrypted=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);
   return `totp-v1$${iv.toString('hex')}$${encrypted.toString('hex')}$${cipher.getAuthTag().toString('hex')}`;
  },
  open(value,context){
   // O legado continua utilizável; a ausência ou erro de chave nunca transforma cifra em texto simples.
   if(legacy.test(value))return value;
   const match=format.exec(value);
   if(!key||!match)return;
   try{
    const decipher=createDecipheriv('aes-256-gcm',key,Buffer.from(match[1]!,'hex'),{authTagLength:16});
    decipher.setAAD(aad(context));decipher.setAuthTag(Buffer.from(match[3]!,'hex'));
    const raw=Buffer.concat([decipher.update(Buffer.from(match[2]!,'hex')),decipher.final()]).toString('utf8');
    return legacy.test(raw)?raw:undefined;
   }catch{return;}
  },
 };
}
