// Limites dos transportes de comunicação; não mudam a disponibilidade do fornecedor.
import {Agent} from 'node:https';

export const SMTP_BUDGET = {connectionTimeout:10_000,greetingTimeout:10_000,socketTimeout:15_000,dnsTimeout:5_000,socketCloseTimeout:2_000} as const;
export const MAIL_DEADLINE=20_000, PUSH_DEADLINE=12_000, PUSH_IDLE=8_000;

/** A configuração SMTP é reservada: nunca devolver URL/credenciais em logs ou erros. */
export function boundedSmtpUrl(value:string) {
  let uri:URL;try{uri=new URL(value);}catch{throw new Error('Configuração SMTP inválida.');}
  if(!['smtp:','smtps:'].includes(uri.protocol)||!uri.hostname||!uri.username||!uri.password||uri.hash||!['','/'].includes(uri.pathname))throw new Error('Configuração SMTP inválida.');
  // Apenas o servidor, a porta e as credenciais são configuráveis. Opções antigas
  // não podem mudar o destino, desativar TLS ou a validação do certificado.
  uri.search='';
  for(const [key,value] of Object.entries(SMTP_BUDGET))uri.searchParams.set(key,String(value));
  for(const [key,value] of Object.entries({requireTLS:'true',ignoreTLS:'false',opportunisticTLS:'false',forceAuth:'true','tls.rejectUnauthorized':'true','tls.minVersion':'TLSv1.2',logger:'false',debug:'false'}))uri.searchParams.set(key,value);
  return uri.toString();
}

/** web-push só limita inatividade do socket. Um prazo absoluto destrói o agente exclusivo
 * (incluindo os sockets em utilização) e não cancela as notificações concorrentes de outras pessoas.
 */
export async function boundedPush<T>(send:(options:{agent:Agent;timeout:number})=>Promise<T>,deadline=PUSH_DEADLINE,idle=PUSH_IDLE):Promise<T>{
  const agent=new Agent({keepAlive:false,maxSockets:1});
  let timer:ReturnType<typeof setTimeout>|undefined;
  try {
    const expired=new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('Prazo de notificação excedido.')),deadline);});
    return await Promise.race([expired,Promise.resolve().then(()=>send({agent,timeout:Math.min(idle,deadline)}))]);
  } finally {clearTimeout(timer);agent.destroy();}
}
