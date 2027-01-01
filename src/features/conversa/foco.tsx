// Uma mensagem em foco: fica onde estava, por cima da conversa, com as reações de um lado e o que se lhe pode fazer do outro.
import './foco.css';
import { ArrowLeft, ChevronRight, Plus } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { t } from '../../lib/i18n';
import { c } from '../../theme/tokens.stylex';
import { Icon } from '../../ui/controls';
import type { Item, Items, Quick } from '../../ui/Menu';
import { show } from '../../ui/modal';
import { arco } from '../../ui/arco';
import { still } from '../../ui/motion';
import { swallow } from '../../ui/swallow';
import { INK } from '../ink';

export interface Alvo { /** A bolha na conversa. Aqui mostra-se uma cópia, que se deita fora ao fechar. */ bolha: HTMLElement; minha: boolean; reagir: Exclude<Quick, false | undefined> | false; menu: Items; /** O que está escrito é cifrado: ao sair da janela, a cópia desaparece logo. */ secreta: boolean }
export const abrirFoco = (alvo: Alvo) => show((close) => <Foco alvo={alvo} onClose={close} />);

/** As cores da conversa vêm do sítio onde a bolha está; fora de lá têm de ir com ela. */
const CORES = ['--sala', '--papel', '--tinta', '--apagada', '--traco', '--azul', '--sombra', '--minha'];
const MARGEM = 12, FOLGA = 8, SAIR = 240, OUT = 'cubic-bezier(.3,.3,.1,1)';
/** Onde tudo assenta: a bolha mexe-se o menos possível, e se for maior do que o espaço que sobra, corta-se. */
export function assentar(y: number, h: number, cima: number, baixo: number, topo: number, fundo: number) {
  const altura = Math.min(h, Math.max(72, fundo - topo - cima - baixo));
  return { altura, y: Math.max(topo + cima, Math.min(y, fundo - baixo - altura)) };
}
export function Foco({ alvo, onClose }: { alvo: Alvo; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), copia = useRef<HTMLDivElement>(null), fila = useRef<HTMLDivElement>(null), lista = useRef<HTMLDivElement>(null), saiu = useRef(false), livre = useRef(false), onde = useRef<number>(undefined), [fundo, setFundo] = useState<Item>();
  const some = (l: Items) => l.filter((i): i is Item => !!i), itens = some(fundo?.more ?? alvo.menu), grandes = fundo ? [] : itens.filter((i) => i.tile), tiles = grandes.length > 1 ? grandes : [];
  const mexer = (de: number, ms: number, volta?: boolean) => { if (!still() && de) copia.current?.animate?.([{ translate: `0 ${de}px` }, { translate: '0 0' }], { duration: ms, easing: OUT, fill: 'both', ...(volta && { direction: 'reverse' as const }) }); };
  const fechar = (depois?: () => void) => {
    if (saiu.current) return; saiu.current = true; const el = box.current; el?.setAttribute('data-sai', '');
    if (alvo.bolha.isConnected && onde.current !== undefined) mexer(alvo.bolha.getBoundingClientRect().top - onde.current, SAIR, true);
    // Fecha-se já, para a página voltar a receber o teclado; a imagem ainda se vê a ir embora.
    el?.close?.(); depois?.(); setTimeout(onClose, still() ? 0 : SAIR);
  };
  useLayoutEffect(() => {
    const el = box.current!, r = alvo.bolha.getBoundingClientRect(), cor = getComputedStyle(alvo.bolha), k = alvo.bolha.cloneNode(true) as HTMLElement, lugar = copia.current!;
    for (const v of CORES) lugar.style.setProperty(v, cor.getPropertyValue(v)); for (const x of [k, ...k.querySelectorAll('[id]')]) x.removeAttribute('id');
    lugar.style.width = `${Math.ceil(r.width) + 1}px`; /* Mais um ponto: sem ele, a hora podia não caber e passar para a linha de baixo. */ lugar.style.left = `${r.left}px`; lugar.replaceChildren(k); el.showModal(); alvo.bolha.style.visibility = 'hidden';
    return () => { alvo.bolha.style.visibility = ''; };
  }, []);
  // Com o segundo nível a lista muda de altura: torna-se a assentar, a partir de onde se estava.
  useLayoutEffect(() => {
    const r = alvo.bolha.getBoundingClientRect(), lugar = copia.current!, f = fila.current, l = lista.current!, antes = onde.current ?? r.top;
    const { y, altura } = assentar(onde.current ?? r.top, r.height, f ? f.offsetHeight + FOLGA : 0, l.offsetHeight + FOLGA, MARGEM, innerHeight - MARGEM);
    lugar.style.top = `${y}px`; lugar.style.height = `${altura}px`; lugar.toggleAttribute('data-corta', altura < r.height - 1);
    const lado = (x: HTMLElement) => { x.style.left = `${Math.max(MARGEM, Math.min(alvo.minha ? r.right - x.offsetWidth : r.left, innerWidth - MARGEM - x.offsetWidth))}px`; };
    if (f) { lado(f); f.style.top = `${y - f.offsetHeight - FOLGA}px`; } lado(l); l.style.top = `${y + altura + FOLGA}px`;
    onde.current = y; mexer(antes - y, 340); if (fundo) l.querySelector('button')?.focus({ preventScroll: true });
  }, [fundo]);
  useEffect(() => {
    // Abre com o dedo em baixo: o levantar desse dedo ainda não é uma escolha.
    const solto = () => setTimeout(() => { livre.current = true; }, 60), sair = () => { copia.current?.replaceChildren(); fechar(); }, virou = () => fechar(), limite = setTimeout(() => { livre.current = true; }, 900);
    addEventListener('pointerup', solto, true); addEventListener('pointercancel', solto, true); addEventListener('resize', virou); if (alvo.secreta) addEventListener('blur', sair);
    return () => { clearTimeout(limite); removeEventListener('pointerup', solto, true); removeEventListener('pointercancel', solto, true); removeEventListener('resize', virou); removeEventListener('blur', sair); };
  }, []);
  const fora = (e: PointerEvent<HTMLElement>) => { if (!livre.current || (e.target as Element).closest('.f-reagir, .f-lista')) return; swallow(e); fechar(); };
  const faz = (i: Item) => { if (i.more) setFundo(i); else fechar(i.run); };
  return createPortal(
    <dialog ref={box} className="f-foco" style={{ ...INK, '--perigo': c.danger } as CSSProperties} aria-label={t('Mensagem escolhida')} data-minha-foco={alvo.minha || undefined} onCancel={(e) => { e.preventDefault(); if (fundo) setFundo(undefined); else fechar(); }} onPointerDown={fora} onContextMenu={(e) => e.preventDefault()} onClickCapture={(e) => { if (!livre.current && e.detail) { e.preventDefault(); e.stopPropagation(); } }}>
      {alvo.reagir && <div ref={fila} role="group" aria-label={t('Reagir')} className="f-reagir">{alvo.reagir.map((q, n) => <button key={q.label} type="button" aria-pressed={q.on} aria-label={q.label} style={{ animationDelay: `${n * 24}ms` }} onClick={(e) => { const r = alvo.bolha.getBoundingClientRect(); if (!q.on && q.icon !== Plus) arco(e.currentTarget.querySelector('svg'), { left: alvo.minha ? r.right - 48 : r.left + 8, top: r.bottom - 8, width: 32, height: 24 }); fechar(q.run); }}><Icon as={q.icon} size={30} /></button>)}</div>}
      <div ref={copia} aria-hidden inert data-conversa className="f-copia" />
      <div ref={lista} role="group" aria-label={fundo?.label ?? t('Opções da mensagem')} className="f-lista">
        {fundo && <button type="button" onClick={() => setFundo(undefined)}><Icon as={ArrowLeft} size={20} /><b>{fundo.label}</b></button>}
        {tiles.length > 0 && <div className="f-grandes">{tiles.map((i) => <button key={i.label} type="button" onClick={() => faz(i)}>{i.icon && <Icon as={i.icon} size={22} />}{i.label}</button>)}</div>}
        {itens.filter((i) => !tiles.includes(i)).map((i) => <button key={i.label} type="button" data-perigo={i.danger || undefined} aria-pressed={i.on} aria-expanded={i.more ? false : undefined} onClick={() => faz(i)}>{i.icon && <Icon as={i.icon} size={20} filled={!!i.on} />}<span>{i.label}</span>{i.more && <Icon as={ChevronRight} size={18} />}</button>)}
      </div>
    </dialog>, document.body);
}
