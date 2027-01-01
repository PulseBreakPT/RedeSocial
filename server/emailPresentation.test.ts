// @vitest-environment jsdom
import {describe,expect,it} from 'vitest';
import {resolve} from 'node:path';
import nodemailer from 'nodemailer';
import {emailPresentation,localMailLogo} from './emailPresentation';
import {activityEmail,credentialEmail,newDeviceEmail,reportDecisionEmail,reportReceiptEmail,verificationEmail,welcomeEmail,reservedSafetyEmail} from '../core/emailTemplates';

const site='Lusorae',origin='https://lusorae.pt',logo=localMailLogo(resolve('public'));
const templates=[
 verificationEmail(site,'contacto','123456'),verificationEmail(site,'contacto-alteracao:synthetic','123456'),
 verificationEmail(site,'entrar','123456'),verificationEmail(site,'recuperar','123456'),welcomeEmail(site,origin),
 newDeviceEmail(site,origin,'Chrome em Android'),
 ...['Recuperação da palavra-passe concluída','Palavra-passe alterada','Pedido de alteração de email','Email da conta alterado'].map(t=>credentialEmail(site,origin,t)),
 reportReceiptEmail(origin,'ABCD-EFGH-JKLM'),reportDecisionEmail(true),reportDecisionEmail(false),activityEmail(site,origin),reservedSafetyEmail(origin),
];
describe('apresentação email sem rede',()=>{
 it.each(templates.map((m,i)=>[i,m] as const))('modelo %s inclui texto, HTML sem rastreio e marca local',(_,m)=>{
  expect(logo?.length).toBeGreaterThan(0);
  const output=emailPresentation(site,origin,m.subject,m.body,logo);
  const d=new DOMParser().parseFromString(output.html,'text/html');
   expect(d.documentElement.lang).toBe('pt-PT');
   expect(d.querySelector('h1')?.textContent).toBe(m.subject.replace(' | '+site,''));
   expect(d.querySelector('meta[name=viewport]')).not.toBeNull();
   expect(d.querySelectorAll('script,iframe,form,object,video,style,link')).toHaveLength(0);
   expect(d.querySelectorAll('img')).toHaveLength(1);
   const img=d.querySelector('img')!;
   expect(img.alt).toBe(site);expect(img.getAttribute('src')).toBe('cid:'+output.attachments?.[0]?.cid);
   expect(output.attachments?.[0]?.content).toEqual(logo);expect(output.attachments?.[0]?.contentDisposition).toBe('inline');
   for(const a of d.querySelectorAll('a')){expect(new URL(a.href).origin).toBe(origin);expect(m.body).toContain(a.href);}
   for(const line of m.body.split('\n').filter(Boolean))if(!line.startsWith('Código:'))expect(d.body.textContent).toContain(line);
   if(m.body.includes('Código: 123456')){expect(d.body.textContent).toContain('123456');expect(d.body.textContent).toContain('10 minutos');expect(m.subject).not.toContain('123456');expect(d.querySelectorAll('a')).toHaveLength(0);}
   if(m.body.includes('Código: ABCD')){expect(d.body.textContent).toContain('ABCD-EFGH-JKLM');expect(m.subject).not.toContain('ABCD');}
 });
 it('sem logótipo a apresentação continua completa, sem attachment dependente',()=>{
  expect(localMailLogo('/nonexistent/fixture')).toBeUndefined();
  const m=verificationEmail(site,'entrar','123456'),out=emailPresentation(site,origin,m.subject,m.body);
  expect(out.attachments).toBeUndefined();expect(out.html).not.toContain('<img');expect(out.html).toContain('123456');expect(out.html).toContain('Lusorae');
 });
 it('escapa texto e só ativa destinos https canónicos previstos',()=>{
  const text='<script>never</script>\nhttps://evil.invalid/notificacoes\nhttps://lusorae.pt/notificacoes?code=sensitive\nhttps://lusorae.pt/notificacoes\nhttps://lusorae.pt/notificacoes#test\nhttps://lusorae.pt@evil.invalid/notificacoes';
  const out=emailPresentation('<site>',origin,'<img onerror=attack>',text),doc=new DOMParser().parseFromString(out.html,'text/html');expect(doc.querySelectorAll('a')).toHaveLength(1);expect(doc.querySelector('a')?.href).toBe(origin+'/notificacoes');expect(doc.querySelectorAll('script,img')).toHaveLength(0);expect(doc.body.textContent).toContain('<script>never</script>');
 });
 it('MIME real de Nodemailer em stream local contém texto alternativo, HTML e imagem inline',async()=>{
  const m=verificationEmail(site,'recuperar','123456');const out=emailPresentation(site,origin,m.subject,m.body,logo);
  const transport=nodemailer.createTransport({streamTransport:true,buffer:true,newline:'unix'});
  const info=await transport.sendMail({from:'Lusorae <fixture@example.invalid>',to:'test@example.invalid',subject:m.subject,text:m.body,...out});
  const raw=info.message.toString();expect(raw).toMatch(/Content-Type: multipart\/alternative/i);expect(raw).toMatch(/Content-Type: multipart\/related/i);expect(raw).toMatch(/Content-Type: text\/plain/i);expect(raw).toMatch(/Content-Type: text\/html/i);expect(raw).toMatch(/Content-Type: image\/png/i);expect(raw).toMatch(/Content-Disposition: inline/i);expect(raw).toContain('Content-ID: <'+out.attachments?.[0]?.cid+'>');expect(raw).toContain('123456');
  const fallback=await transport.sendMail({from:'fixture@example.invalid',to:'test@example.invalid',subject:m.subject,text:m.body,...emailPresentation(site,origin,m.subject,m.body)});
  expect(fallback.message.toString()).toMatch(/multipart\/alternative/i);expect(fallback.message.toString()).not.toMatch(/image\/png/i);
 });
});
