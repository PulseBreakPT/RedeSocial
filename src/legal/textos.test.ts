import { createHash } from 'node:crypto';
import { TERMS, TERMS_DATE } from '../../core/terms';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HELP } from './ajuda';
import { OWNER, USER_CONTACT, PRIVACY_CONTACT, AUTHORITY_CONTACT, CHILD_SAFETY_CONTACT } from './dono';
import { DOCS } from './textos';
import { ONLINE_SAFETY_REMINDER } from './onlineSafety';

/** As secções das Definições, lidas da própria página. */
const settings = [...readFileSync('src/pages/Settings.tsx', 'utf8').matchAll(/\['([a-z-]+)', t\('[^']+'\), [A-Z]\w+, \(\)/g)].map((m) => `/definicoes/${m[1]}`);
const code = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !/^(legal|i18n)/.test(f)).map((f) => readFileSync(`src/${f}`, 'utf8')).join('\n');

describe('textos legais', () => {
  it('apresenta o aviso de segurança antes da troca de conteúdos, também nas regras versionadas', () => {
    const section=DOCS.find(d=>d.path==='/regras')?.parts.find(p=>p.id==='seguranca-infantil');
    expect(section?.body).toContain(ONLINE_SAFETY_REMINDER);
    for(const file of ['src/pages/Entry.tsx','src/layout/TermsPrompt.tsx']){
      const text=readFileSync(file,'utf8');
      expect(text.indexOf('t(ONLINE_SAFETY_REMINDER)')).toBeGreaterThan(0);
      expect(text.indexOf('t(ONLINE_SAFETY_REMINDER)')).toBeLessThan(text.indexOf("<CheckRow label={t('Aceito os Termos"));
    }
    const entry=readFileSync('src/pages/Entry.tsx','utf8');
    expect(entry).not.toContain('É preciso ter 13 anos para criar conta.');
    expect(entry).not.toContain('Até aos 18 anos, um responsável tem de autorizar a conta.');
  });

  it('identifica o conteúdo exato de cada versão e conserva as versões anteriores', () => {
    const dir='docs/conformidade/versoes-legais', current=DOCS.filter(d=>!d.guide);
    expect(TERMS).toBe(TERMS_DATE+'.'+createHash('sha256').update(JSON.stringify(current)).digest('hex').slice(0,16));
    const archived=readFileSync(`${dir}/${TERMS}.json`,'utf8');
    expect(JSON.parse(archived)).toEqual({version:TERMS,date:TERMS_DATE,documents:current});
    for(const file of readdirSync(dir).filter(f=>f.endsWith('.json'))){
      const a=JSON.parse(readFileSync(`${dir}/${file}`,'utf8'));
      expect(a.version+'.json').toBe(file);
      expect(a.version).toBe(a.date+'.'+createHash('sha256').update(JSON.stringify(a.documents)).digest('hex').slice(0,16));
    }
  });
  it('distingue idade interna, beta real, supervisão não verificada e demonstração fictícia', () => {
    const body=JSON.stringify(DOCS.find(d=>d.path==='/privacidade')?.parts.find(p=>p.id==='menores'));
    expect(body).toContain('não equivale a uma idade geral de acesso');
    expect(body).toContain('não ativa supervisões');
    expect(body).toContain('/definicoes/apoio');
    expect(body).toContain('demonstração com dados fictícios');
    expect(body).toContain('idade indeterminada'); expect(body).toContain('fotografia de perfil e a capa de menores ou idade indeterminada ficam reservadas');
    expect(JSON.stringify(DOCS.find(d=>d.path==='/privacidade')?.parts.find(p=>p.id==='por-defeito'))).toContain('ter confirmado presença no passado não basta');
    expect(JSON.stringify(HELP)).toContain('declaração de idade adulta não prova a maioridade');
    expect(JSON.stringify(HELP)).toContain('beta inicial real é reservada a pessoas com 18 anos ou mais');
    expect(JSON.stringify(DOCS.find(d=>d.path==='/termos'))).toContain('beta inicial real é exclusivamente para adultos');
    expect(body).toContain('comprovar a responsabilidade parental');
    expect(OWNER.host).toContain('Hostinger');
  });

  it('não promete contactos oficiais nem identificação enquanto faltam dados do responsável',()=>{
    const docs=(path:string)=>JSON.stringify(DOCS.find(d=>d.path===path));
    if(!USER_CONTACT){expect(docs('/contactos')).toContain('ainda não está configurado');expect(docs('/contactos')).toContain('não substitui um contacto oficial');expect(docs('/contactos')).not.toContain('Escreve para');}
    if(!OWNER.name||!OWNER.address){expect(docs('/termos')).toContain('identificação do responsável continua por completar');expect(docs('/privacidade')).toContain('antes da abertura da rede a utilizadores reais');}
    if(!USER_CONTACT||!PRIVACY_CONTACT||!AUTHORITY_CONTACT)expect(docs('/termos')).toContain('a rede não está aberta a utilizadores reais');
    expect(docs('/termos')).toContain('só quem a administra pode');expect(docs('/termos')).toContain('não há ainda um recurso específico');expect(docs('/termos')).toContain('sem push, email nem aviso flutuante');
  });

  it('as normas de segurança infantil identificam CSAE/CSAM, denúncia segura, bloqueio e procedimento regional sem declarar aprovação',()=>{
    const child=JSON.stringify(DOCS.find(d=>d.path==='/regras')?.parts.find(p=>p.id==='seguranca-infantil'));
    for(const text of ['Lusorae','CSAE','CSAM','material sintético','/denunciar','bloquear','não faças cópias','autoridades regionais competentes','artigo 18.º','não autoriza acesso indiscriminado'])expect(child).toContain(text);
    expect(JSON.stringify(HELP)).toContain('Nunca copies');
    const contacts=JSON.stringify(DOCS.find(d=>d.path==='/contactos')?.parts.find(p=>p.id==='seguranca-infantil'));
    if(!CHILD_SAFETY_CONTACT)expect(contacts).toContain('bloqueio de lançamento da aplicação em loja');
    expect(readFileSync('src/features/Report.tsx','utf8')).toContain('CHILD_REPORT_HINT');
    expect(readFileSync('src/pages/Denounce.tsx','utf8')).toContain('t(CHILD_REPORT_HINT)');
  });

  it('distingue sinais locais de casos formais e não presume base legal ou contacto operacional',()=>{
    const privacy=JSON.stringify(DOCS.find(d=>d.path==='/privacidade'));
    const terms=JSON.stringify(DOCS.find(d=>d.path==='/termos'));
    expect(privacy).toContain('art. 6.º, n.º 3');
    expect(privacy).toContain('art. 9.º do RGPD');
    expect(privacy).toContain('não é automaticamente uma denúncia de ilegalidade');
    expect(privacy).toContain('sem identidade de quem denunciou');
    expect(terms).toContain('Um sinal de spam não é uma conclusão');
    if(!PRIVACY_CONTACT){expect(privacy).not.toContain('escreve para ⟦Por preencher⟧');expect(privacy).not.toContain('Podes opor-te por email');expect(privacy).toContain('/definicoes/apoio');}
  });


  it('descreve retenção local, limites offline e denúncias de mensagens protegidas sem promessas excessivas',()=>{
    const docs=(path:string,id:string)=>JSON.stringify(DOCS.find(d=>d.path===path)?.parts.find(p=>p.id===id));
    const retention=docs('/privacidade','tempo'), device=docs('/cookies','aparelho'), deletion=docs('/cookies','apagar'), protectedReport=docs('/privacidade','seguranca'), sharing=docs('/privacidade','partilha');
    expect(retention).toContain('sete dias');expect(retention).toContain('armazenamento bloqueado');
    expect(device).toContain('mensagens que escreves sem rede, cifradas');expect(device).toContain('ao fim de 24 horas');expect(device).toContain('não guarda uma cópia offline');expect(device).not.toContain('do que viste há pouco');
    expect(deletion).toContain('rascunhos locais de histórias associados à conta neste navegador');
    for(const text of ['referência da mensagem','relato que escolheres escrever','não são enviados automaticamente','não nos dá acesso às chaves']) {
      if(text==='não nos dá acesso às chaves') expect(protectedReport).toContain('não são enviados automaticamente nem a denúncia nos dá acesso às chaves');
      else expect(protectedReport).toContain(text);
    }
    expect(sharing).toContain('Email (Hostinger)');expect(sharing).toContain('email de boas-vindas após confirmação');expect(sharing).toContain('garantias contratuais ainda têm de ser validados');
    expect(sharing).toContain('omitidas perante sinais reconhecidos');expect(sharing).toContain('não cria uma denúncia');
  });

  it('só têm ligações para páginas e secções que existem', () => {
    const open = [...DOCS.map((d) => d.path), '/denunciar', '/apagar-conta', '/ajuda', '/licencas', '/entrar', '/eventos', '/grupos'], bad: string[] = [];
    for (const d of [...DOCS, { ...DOCS[0]!, path: '/ajuda', parts: HELP }]) for (const m of JSON.stringify(d).matchAll(/\]\((\/[^)]*)\)/g)) { const [path, id] = m[1]!.replace(/\?[^#]*/, '').split('#'); const doc = DOCS.find((x) => x.path === path); if (!(open.includes(path!) || settings.includes(path!)) || (id && !(path === '/ajuda' ? HELP.some((g) => g.id === id || g.asks.some((k) => k.id === id)) : doc?.parts.some((p) => p.id === id)))) bad.push(`${d.path}: ${m[1]}`); }
    expect(bad).toEqual([]);
  });
  it('dizem o que falta preencher em vez de o esconder', () => { if (!OWNER.name) expect(JSON.stringify(DOCS.find((d) => d.path === '/aviso-legal'))).toContain('Por preencher'); });
  it('a ajuda não repete endereços e fala de botões que existem', () => {
    const ids = HELP.flatMap((g) => [g.id, ...g.asks.map((k) => k.id)]); expect(new Set(ids).size).toBe(ids.length);
    const lost = [...JSON.stringify(HELP).matchAll(/«([^»]+)»/g)].map((m) => m[1]!).filter((w) => !code.includes(`'${w}'`) && !code.includes(`'${w}…'`)); expect(lost).toEqual([]);
  });
});

it('não implica contacto oficial só porque um email foi preenchido', async()=>{
 const {verifiedContact}=await import('./dono');
 const candidate={...OWNER,email:'contacto@example.invalid',privacy:'',authorities:'',childSafety:''};
 for(const role of ['utilizadores','privacidade','autoridades','seguranca-infantil'] as const)expect(verifiedContact(OWNER,{},role)).toBe('');
 const proof={address:candidate.email,reviewDate:'2026-12-27',humanResponse:true};
 expect(verifiedContact(candidate,{},'utilizadores')).toBe('');
 expect(verifiedContact(candidate,{utilizadores:proof},'utilizadores')).toBe(candidate.email);
 expect(verifiedContact(candidate,{utilizadores:proof},'privacidade')).toBe('');
 expect(verifiedContact(candidate,{'seguranca-infantil':proof},'seguranca-infantil')).toBe('');
 expect(verifiedContact({...candidate,childSafety:candidate.email},{utilizadores:proof},'seguranca-infantil')).toBe('');
 expect(verifiedContact({...candidate,childSafety:candidate.email},{'seguranca-infantil':proof},'seguranca-infantil')).toBe(candidate.email);
 expect(verifiedContact(candidate,{privacidade:proof},'privacidade')).toBe(candidate.email);
 expect(verifiedContact(candidate,{autoridades:proof},'autoridades')).toBe('');
 expect(verifiedContact(candidate,{autoridades:{...proof,languages:['Português','Inglês']}},'autoridades')).toBe(candidate.email);
 expect(verifiedContact({...candidate,email:'outro@example.invalid'},{utilizadores:proof},'utilizadores')).toBe('');
 expect(verifiedContact(candidate,{utilizadores:{...proof,humanResponse:false}},'utilizadores')).toBe('');
 expect(verifiedContact(candidate,{utilizadores:{...proof,reviewDate:'2026-02-31'}},'utilizadores')).toBe('');
 expect(verifiedContact({...candidate,email:'a?bcc=x@example.invalid'},{utilizadores:{...proof,address:'a?bcc=x@example.invalid'}},'utilizadores')).toBe('');
});
