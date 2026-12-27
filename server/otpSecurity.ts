import { createHmac, randomBytes } from 'node:crypto';

/**
 * Códigos têm apenas seis dígitos. Uma chave dedicada fora da base impede
 * enumeração offline a partir de uma cópia da base. Sem configuração, o
 * processo usa uma chave efémera (reiniciar invalida os códigos pendentes).
 * Uma configuração explícita inválida não pode reduzir esta proteção.
 */
export function otpDigest(configured?: string) {
  if(configured!==undefined && !/^[0-9a-f]{64}$/i.test(configured))throw new Error('LARGO_OTP_KEY tem de conter exatamente 32 bytes em hexadecimal.');
  const key=configured===undefined?randomBytes(32):Buffer.from(configured,'hex');
  return async(value:string)=>createHmac('sha256',key).update('lusorae-otp-v1\0').update(value).digest('hex');
}
