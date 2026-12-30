import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { HELP } from './ajuda';
const questions = HELP.flatMap(group => group.asks);
const answer = (id: string) => JSON.stringify(questions.find(q => q.id === id)?.a ?? []);
describe('Ajuda sobre acesso, instalação e localização', () => {
  it('não promete entrega e explica que o contacto tem de estar confirmado sem revelar contas', () => {
    expect(answer('palavra-passe')).toContain('já confirmado');
    expect(answer('palavra-passe')).toContain('Se o código chegar');
    expect(answer('codigo')).toContain('contacto já confirmado');
    expect(answer('codigo')).toContain('nunca dizemos se um contacto existe');
  });
  it('distingue instalação web, teste Android e limites sem rede', () => {
    expect(answer('instalar')).toContain('teste');
    expect(answer('instalar')).toContain('não significa um lançamento público');
    expect(answer('instalar')).toContain('sessão abertas');
    expect(answer('instalar')).toContain('tentam voltar a ser enviadas');
    expect(answer('instalar')).toContain('Confirma o estado do envio.');
    expect(answer('instalar')).not.toContain('As mensagens pendentes seguem');
    expect(answer('instalar')).not.toContain('abre mesmo sem rede');
  });
  it('usa uma pergunta própria sobre localidade, privacidade e meteorologia com ID estável', () => {
    expect(questions.filter(q => q.id === 'localidade-meteorologia')).toHaveLength(1);
    expect(answer('localidade-meteorologia')).toContain('sem GPS');
    expect(answer('localidade-meteorologia')).toContain('opcional');
    expect(answer('localidade-meteorologia')).toContain('Tempo indisponível');
    expect(new Set(questions.map(q => q.id)).size).toBe(questions.length);
  });
});

  it('mantém o artigo de metodologia candidato, sem recursos ativos nem rota pública', () => {
    const html = readFileSync('docs/seguranca/assets/lusorae-public-localidades-candidate.html', 'utf8');
    const d = new DOMParser().parseFromString(html, 'text/html');
    expect(d.documentElement.lang).toBe('pt-PT');
    expect(d.querySelectorAll('h1')).toHaveLength(1);
    expect(d.querySelector('meta[name=robots]')?.getAttribute('content')).toBe('noindex,nofollow');
    expect(d.querySelectorAll('script,form,iframe,img,source,object,embed,[src],[srcset],link')).toHaveLength(0);
    const css = d.querySelector('style')?.textContent ?? '';
    expect(d.querySelector('meta[http-equiv=Content-Security-Policy]')?.getAttribute('content')).toContain(`sha256-${createHash('sha256').update(css).digest('base64')}`);
    expect(d.querySelector('time')?.getAttribute('datetime')).toBe('2026-12-30');
    expect(d.querySelector('article header')?.textContent).toContain('Por Lusorae');
    expect(d.body.textContent).toContain('não podemos certificar a cobertura integral');
    expect(d.body.textContent).toContain('MET Norway');
    expect(d.body.textContent).toContain('Open-Meteo');
    expect(d.querySelectorAll('[itemprop=datePublished],[itemprop=dateModified],[itemprop=author]')).toHaveLength(0);
    const approved = readFileSync('scripts/public-legal-files.mjs','utf8');
    expect(approved).not.toContain('localidades');
    expect([...d.querySelectorAll('a[href]')].every(a => a.getAttribute('href')?.startsWith('https://'))).toBe(true);
  });
