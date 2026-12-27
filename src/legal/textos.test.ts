import { createHash } from 'node:crypto';
import { TERMS, TERMS_DATE } from '../../core/terms';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HELP } from './ajuda';
import { OWNER } from './dono';
import { DOCS } from './textos';

/** As secções das Definições, lidas da própria página. */
const settings = [...readFileSync('src/pages/Settings.tsx', 'utf8').matchAll(/\['([a-z-]+)', t\('[^']+'\), [A-Z]\w+, \(\)/g)].map((m) => `/definicoes/${m[1]}`);
const code = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !/^(legal|i18n)/.test(f)).map((f) => readFileSync(`src/${f}`, 'utf8')).join('\n');

describe('textos legais', () => {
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
    expect(JSON.stringify(HELP)).toContain('declaração de idade adulta não chega');
    expect(JSON.stringify(DOCS.find(d=>d.path==='/termos'))).toContain('validação da responsabilidade parental');
    expect(OWNER.host).toContain('Hostinger');
  });

  it('não promete contactos oficiais nem identificação enquanto faltam dados do responsável',()=>{
    const docs=(path:string)=>JSON.stringify(DOCS.find(d=>d.path===path));
    if(!OWNER.email){expect(docs('/contactos')).toContain('ainda não está configurado');expect(docs('/contactos')).toContain('não substitui um contacto oficial');expect(docs('/contactos')).not.toContain('Escreve para');}
    if(!OWNER.name||!OWNER.address||!OWNER.email){expect(docs('/termos')).toContain('identificação do responsável continua por completar');expect(docs('/privacidade')).toContain('antes da abertura da rede a utilizadores reais');}
    expect(docs('/termos')).toContain('só quem a administra pode');expect(docs('/termos')).toContain('não há ainda um recurso específico');expect(docs('/termos')).toContain('sem push, email nem aviso flutuante');
  });

  it('distingue sinais locais de casos formais e não presume base legal ou contacto operacional',()=>{
    const privacy=JSON.stringify(DOCS.find(d=>d.path==='/privacidade'));
    const terms=JSON.stringify(DOCS.find(d=>d.path==='/termos'));
    expect(privacy).toContain('art. 6.º, n.º 3');
    expect(privacy).toContain('art. 9.º do RGPD');
    expect(privacy).toContain('não é automaticamente uma denúncia de ilegalidade');
    expect(privacy).toContain('sem identidade de quem denunciou');
    expect(terms).toContain('Um sinal de spam não é uma conclusão');
    if(!OWNER.privacy&&!OWNER.email){expect(privacy).not.toContain('escreve para ⟦Por preencher⟧');expect(privacy).not.toContain('Podes opor-te por email');expect(privacy).toContain('/definicoes/apoio');}
  });

  it('só têm ligações para páginas e secções que existem', () => {
    const open = [...DOCS.map((d) => d.path), '/denunciar', '/ajuda', '/licencas', '/entrar', '/eventos', '/grupos'], bad: string[] = [];
    for (const d of [...DOCS, { ...DOCS[0]!, path: '/ajuda', parts: HELP }]) for (const m of JSON.stringify(d).matchAll(/\]\((\/[^)]*)\)/g)) { const [path, id] = m[1]!.replace(/\?[^#]*/, '').split('#'); const doc = DOCS.find((x) => x.path === path); if (!(open.includes(path!) || settings.includes(path!)) || (id && !(path === '/ajuda' ? HELP.some((g) => g.id === id || g.asks.some((k) => k.id === id)) : doc?.parts.some((p) => p.id === id)))) bad.push(`${d.path}: ${m[1]}`); }
    expect(bad).toEqual([]);
  });
  it('dizem o que falta preencher em vez de o esconder', () => { if (!OWNER.name) expect(JSON.stringify(DOCS.find((d) => d.path === '/aviso-legal'))).toContain('Por preencher'); });
  it('a ajuda não repete endereços e fala de botões que existem', () => {
    const ids = HELP.flatMap((g) => [g.id, ...g.asks.map((k) => k.id)]); expect(new Set(ids).size).toBe(ids.length);
    const lost = [...JSON.stringify(HELP).matchAll(/«([^»]+)»/g)].map((m) => m[1]!).filter((w) => !code.includes(`'${w}'`) && !code.includes(`'${w}…'`)); expect(lost).toEqual([]);
  });
});
