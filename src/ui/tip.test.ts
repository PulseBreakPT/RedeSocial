import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOSE, GAP, OPEN, place, resumeTip, startTips } from './tip';

const view = { width: 1000, height: 700 }, tip = { width: 100, height: 30 };
const box = () => document.querySelector<HTMLElement>('.dica'), shown = () => (box()?.dataset.aberta === undefined ? undefined : box()!.children[0]!.textContent);
const send = (el: Element, type: string, pointerType = 'mouse') => { const e = new MouseEvent(type, { bubbles: true, cancelable: true }); Object.defineProperty(e, 'pointerType', { value: pointerType }); el.dispatchEvent(e); return e; };
const $ = (id: string) => document.getElementById(id)!;

describe('onde fica a dica', () => {
  it('por cima, a oito píxeis, com a seta ao meio do botão', () => { expect(place({ left: 480, top: 300, width: 40, height: 40 }, tip, view)).toEqual({ side: 'cima', left: 450, top: 300 - GAP - 30, arrow: 50 }); });
  it('por baixo quando não cabe por cima, sem tapar o botão', () => { const p = place({ left: 480, top: 10, width: 40, height: 40 }, tip, view); expect(p.side).toBe('baixo'); expect(p.top).toBe(50 + GAP); });
  it('não sai do ecrã, e a seta continua a apontar para o botão', () => { const p = place({ left: 960, top: 300, width: 36, height: 36 }, tip, view); expect(p.left + 100).toBe(992); expect(p.left + p.arrow).toBe(978); });
  it('ao lado no menu estreito, se houver lugar', () => { expect(place({ left: 0, top: 300, width: 60, height: 40 }, tip, view, 'direita')).toMatchObject({ side: 'direita', left: 60 + GAP }); expect(place({ left: 940, top: 300, width: 60, height: 40 }, tip, view, 'direita').side).toBe('cima'); });
});

describe('quando abre e fecha', () => {
  beforeAll(()=>startTips());
  beforeEach(() => { vi.useFakeTimers(); document.body.insertAdjacentHTML('beforeend', '<main><button id="a" data-dica="Guardar" data-tecla="S"></button><button id="b" data-dica="Enviar"></button><span id="c" data-dica="Conta verificada"></span><p id="d"></p></main>'); });
  afterEach(() => { send(document.body, 'pointerdown'); document.querySelector('main')!.remove(); vi.useRealTimers(); });
  it('espera meio segundo e mostra o nome e o atalho', () => { send($('a'), 'pointerover'); vi.advanceTimersByTime(OPEN - 1); expect(shown()).toBeUndefined(); vi.advanceTimersByTime(1); expect(shown()).toBe('Guardar'); expect(box()!.querySelector('kbd')!.textContent).toBe('S'); });
  it('passar de raspão não abre nada', () => { send($('a'), 'pointerover'); vi.advanceTimersByTime(200); send($('d'), 'pointerover'); vi.advanceTimersByTime(OPEN * 2); expect(shown()).toBeUndefined(); });
  it('de um ícone para o outro não espera, e fecha um instante depois de sair', () => { send($('a'), 'pointerover'); vi.advanceTimersByTime(OPEN); send($('d'), 'pointerover'); vi.advanceTimersByTime(CLOSE - 1); send($('b'), 'pointerover'); expect(shown()).toBe('Enviar'); send($('d'), 'pointerover'); vi.advanceTimersByTime(CLOSE); expect(shown()).toBeUndefined(); });
  it('um hover já em curso quando o módulo chega conserva o alvo válido',()=>{ const el=$('a'), orig=el.matches.bind(el);vi.spyOn(el,'matches').mockImplementation(q=>q===':hover'||orig(q));const query=document.querySelector.bind(document);const spy=vi.spyOn(document,'querySelector').mockImplementation(q=>q==='[data-dica]:hover'?el:query(q));vi.stubGlobal('matchMedia',()=>({matches:true}));resumeTip(vi.fn());vi.advanceTimersByTime(OPEN);expect(shown()).toBe('Guardar');spy.mockRestore();vi.unstubAllGlobals(); });
  it('carregar no botão fecha a dica', () => { send($('a'), 'pointerover'); vi.advanceTimersByTime(OPEN); send($('a'), 'pointerdown'); expect(shown()).toBeUndefined(); });
  it('ao toque, um sinal explica-se e um botão faz só o que faz', () => { send($('a'), 'pointerover', 'touch'); vi.advanceTimersByTime(OPEN); expect(send($('a'), 'click', 'touch').defaultPrevented).toBe(false); expect(shown()).toBeUndefined(); expect(send($('c'), 'click', 'touch').defaultPrevented).toBe(true); expect(shown()).toBe('Conta verificada'); });
});

it('ninguém volta a usar a dica do navegador', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx') && !f.includes('.test.'));
  const bad = files.filter((f) => /<(?:button|span|a|time|li|p|div|i|img|Go|IconButton)(?: [\w-]+(?:=(?:"[^"]*"|\{[^{}]*\}))?)* title=/.test(readFileSync(`src/${f}`, 'utf8'))); expect(bad).toEqual([]);
});

it('a dica carregada depois do primeiro foco conserva o alvo atual',()=>{
 vi.stubGlobal('matchMedia',()=>({matches:false}));vi.useFakeTimers();const el=document.createElement('button');el.dataset.dica='Conta guardada';document.body.append(el);el.focus();const focus=vi.fn();const orig=el.matches.bind(el);vi.spyOn(el,'matches').mockImplementation(q=>q==='[data-dica]:focus-visible'||orig(q));resumeTip(focus);expect(focus).toHaveBeenCalledWith(el);el.remove();vi.clearAllTimers();vi.useRealTimers();vi.unstubAllGlobals();
});
