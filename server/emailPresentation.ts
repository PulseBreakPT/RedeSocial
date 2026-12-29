// Server-only. The email must remain complete if a client suppresses images or HTML.
import {randomUUID} from 'node:crypto';
import {readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';

const BLUE='#2A5CEA',INK='#171A21',MUTED='#505866';
const PNG=Buffer.from([137,80,78,71,13,10,26,10]);
/** Only the existing small brand asset from the local release, never a URL or user image. */
export function localMailLogo(web:string):Buffer|undefined{
 try{
  const path=join(web,'favicon-96.png'),st=statSync(path);
  if(!st.isFile()||st.size>16_384||st.size<24)return;
  const logo=readFileSync(path);
  if(logo.length===st.size&&logo.subarray(0,8).equals(PNG)&&logo.readUInt32BE(16)===96&&logo.readUInt32BE(20)===96)return logo;
 }catch{/* An absent image must not interrupt delivery. */}
}
const esc=(v:string)=>v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
// Only known links provided by the application, not URLs merely present in untrusted text.
const LABELS:Readonly<Record<string,string>>={
 '/definicoes/privacidade':'Rever privacidade','/regras':'Regras da comunidade','/ajuda':'Abrir ajuda',
 '/definicoes/seguranca':'Definições de segurança','/denunciar':'Acompanhar denúncia','/notificacoes':'Ver notificações',
 '/mensagens':'Ver mensagens','/definicoes/avisos':'Gerir avisos por email','/moderacao':'Painel de moderação',
 '/administracao?ver=seguranca':'Área de segurança',
};
function safeAction(line:string,origin:string){
 let u:URL;try{u=new URL(line);}catch{return;}
 if(u.protocol!=='https:'||u.origin!==origin||u.username||u.password||u.hash)return;
 const label=LABELS[u.pathname+u.search];if(!label||line!==u.href)return;
 return {label,href:u.href};
}
function category(subject:string){
 if(/^(Código para|Confirma o)/.test(subject))return 'VERIFICAÇÃO';
 if(/^Bem-vindo/.test(subject))return 'BEM-VINDO';
 if(/^Tens atividade nova/.test(subject))return 'NOTIFICAÇÕES';
 if(/denúncia/i.test(subject))return 'APOIO À COMUNIDADE';
 if(/(entrada|palavra-passe|pedido de alteração de email|email da conta|ação reservada)/i.test(subject))return 'SEGURANÇA';
 return 'COMUNICAÇÃO OFICIAL';
}
export function emailPresentation(site:string,origin:string,subject:string,body:string,logo?:Buffer){
 const cid=logo?randomUUID()+'@lusorae.mail':undefined;
 const categoryText=category(subject);
 const parts=body.split(/\n\s*\n/).map(paragraph=>{
  const code=/^Código: (\d{6}|[A-Z2-9]{4}(?:-[A-Z2-9]{4}){2})$/.exec(paragraph);
  if(code)return `<div style="background:#F2F5FF;border:1px solid #D9E2FF;border-radius:12px;padding:20px;margin:0 0 22px;text-align:center;"><p style="font-size:13px;font-weight:bold;color:${MUTED};margin:0 0 8px;">Código</p><p style="font-size:27px;font-weight:bold;color:${INK};letter-spacing:2px;word-break:break-word;margin:0;">${esc(code[1]!)}</p></div>`;
  return `<p style="font-size:16px;line-height:1.55;margin:0 0 18px;overflow-wrap:break-word;">${paragraph.split('\n').map(line=>{
   const action=safeAction(line,origin);
   if(!action)return esc(line);
   return `<a href="${esc(action.href)}" style="display:inline-block;background:${BLUE};color:#FFFFFF;font-size:16px;font-weight:bold;padding:11px 16px;margin:8px 0 4px;border-radius:7px;text-decoration:none;">${esc(action.label)}</a><br><span style="font-size:12px;color:${MUTED};word-break:break-all;">${esc(action.href)}</span>`;
  }).join('<br>')}</p>`;
 }).join('');
 const heading=subject.endsWith(' | '+site)?subject.slice(0,-site.length-3):subject;
 const html=`<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(subject)}</title></head><body style="margin:0;padding:0;background:#F3F4F6;color:${INK};font:16px Arial,Helvetica,sans-serif;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F3F4F6;"><tr><td align="center" style="padding:20px 10px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#FFFFFF;border:1px solid #DDE1E7;border-radius:14px;"><tr><td style="padding:24px 24px 16px;border-bottom:1px solid #E5E8ED;"><table role="presentation" cellspacing="0" cellpadding="0"><tr>${cid?`<td style="padding-right:12px;"><img src="cid:${cid}" width="48" height="48" alt="${esc(site)}" style="display:block;border:0;border-radius:10px;"></td>`:''}<td style="font-size:22px;font-weight:bold;color:${INK};">${esc(site)}<br><span style="font-size:12px;font-weight:normal;color:${MUTED};">Rede social portuguesa</span></td></tr></table></td></tr><tr><td style="padding:28px 24px 12px;"><p style="font-size:12px;font-weight:bold;letter-spacing:1px;color:${BLUE};margin:0 0 10px;">${categoryText}</p><h1 style="font-size:24px;line-height:1.3;margin:0 0 22px;color:${INK};">${esc(heading)}</h1>${parts}</td></tr><tr><td style="padding:20px 24px;background:#F7F8FA;border-top:1px solid #E5E8ED;font-size:13px;color:${MUTED};line-height:1.5;">${esc(site)} · Comunicação enviada automaticamente<br>Por segurança, nunca partilhes palavras-passe nem códigos.</td></tr></table></td></tr></table></body></html>`;
 return {html,...(cid&&logo?{attachments:[{filename:'lusorae.png',content:logo,contentType:'image/png',cid,contentDisposition:'inline' as const}]}:{})};
}
