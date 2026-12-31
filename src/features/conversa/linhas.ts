// Deslizar uma conversa na lista: para a esquerda arruma-se, para a direita fica lida ou por ler. Tudo isto também está no menu da linha.
import './linhas.css';
import { t } from '../../lib/i18n';
import { feel } from '../../lib/touch';
import { still } from '../../ui/motion';

export interface Lado { nome: string; icone: 'arquivo' | 'lida' | 'porler'; /** A linha vai-se embora em vez de voltar ao sítio. */ sai?: boolean; faz: () => void }
const RISCO = { arquivo: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4"/>', lida: '<path d="M18 6 7 17l-5-5M22 10l-7.5 7.5L13 16"/>', porler: '<path d="M22 12v5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h11"/><path d="m22 7-9 6-11-6"/><circle cx="20" cy="5" r="2.5"/>' };
const CERTO = 88, OUT = 'cubic-bezier(.3,.3,.1,1)';
/** Até ao ponto em que largar já faz efeito, a linha segue o dedo; daí para a frente custa mais. */
export const puxada = (dx: number) => Math.sign(dx) * (Math.abs(dx) <= CERTO ? Math.abs(dx) : CERTO + (Math.abs(dx) - CERTO) * 0.35);
/** Começa num toque já em curso: `x` e `y` são onde o dedo assentou. */
export function deslizar(li: HTMLElement, id: number, x: number, y: number, esquerda: Lado | undefined, direita: Lado | undefined) {
  const peca = li.querySelector<HTMLElement>('a'); if (!peca || li.dataset.puxa !== undefined) return;
  let on = false, longe = false, dx = 0, fundo: HTMLElement | undefined, lado: Lado | undefined;
  const limpa = () => { fundo?.remove(); delete li.dataset.puxa; peca.style.translate = ''; peca.style.transition = ''; };
  const off = () => { removeEventListener('pointermove', move, true); removeEventListener('pointerup', fim, true); removeEventListener('pointercancel', fim, true); };
  const mostra = (novo: Lado | undefined) => { if (novo === lado) return; lado = novo; fundo?.remove(); if (!novo) return; fundo = document.createElement('span'); fundo.className = 'l-fundo'; fundo.setAttribute('aria-hidden', 'true'); fundo.dataset.lado = novo === esquerda ? 'esquerda' : 'direita'; const dentro = document.createElement('span'); dentro.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${RISCO[novo.icone]}</svg>`; dentro.append(novo.nome); fundo.append(dentro); li.append(fundo); };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return; dx = e.clientX - x; const dy = Math.abs(e.clientY - y);
    if (!on) { if (dy > 10 && dy > Math.abs(dx)) return off(); if (Math.abs(dx) < 12) return; on = true; li.dataset.puxa = ''; peca.style.transition = 'none'; }
    mostra(dx < 0 ? esquerda : direita); const anda = lado ? puxada(dx) : Math.sign(dx) * Math.min(12, Math.abs(dx) * 0.2); peca.style.translate = `${anda}px 0`;
    const agora = !!lado && Math.abs(dx) >= CERTO; if (agora !== longe) { longe = agora; fundo?.toggleAttribute('data-certo', agora); if (agora) feel('limite'); }
  };
  const fim = (e: PointerEvent) => {
    if (e.pointerId !== id) return; off(); if (!on) return;
    const vai = longe && e.type === 'pointerup' ? lado : undefined, ms = still() ? 0 : 240; if (vai) feel('toque');
    // O toque que acabou de arrastar não abre também a conversa.
    const come = (k: Event) => { k.preventDefault(); k.stopPropagation(); }; li.addEventListener('click', come, { capture: true, once: true }); setTimeout(() => li.removeEventListener('click', come, true), 80);
    peca.style.transition = `translate ${ms}ms ${OUT}`; peca.style.translate = vai?.sai ? `${Math.sign(dx) * 110}% 0` : ''; if (vai && !vai.sai) vai.faz();
    setTimeout(() => {
      if (!vai?.sai) return limpa();
      const h = li.offsetHeight, acaba = () => { vai.faz(); /* Se afinal ficou na lista, volta a aparecer. */ setTimeout(() => { limpa(); li.style.height = ''; }, 700); };
      if (!ms || !li.animate) return acaba(); li.animate([{ height: `${h}px` }, { height: '0px' }], { duration: ms, easing: OUT }).onfinish = () => { li.style.height = '0px'; acaba(); };
    }, ms);
  };
  addEventListener('pointermove', move, true); addEventListener('pointerup', fim, true); addEventListener('pointercancel', fim, true);
}
export const lados = (o: { porLer: boolean; arquivada: boolean }, faz: { ler: () => void; arrumar: () => void }): [Lado, Lado] => [{ nome: o.arquivada ? t('Tirar do arquivo') : t('Arquivar'), icone: 'arquivo', sai: true, faz: faz.arrumar }, o.porLer ? { nome: t('Marcar como lida'), icone: 'lida', faz: faz.ler } : { nome: t('Marcar por ler'), icone: 'porler', faz: faz.ler }];
