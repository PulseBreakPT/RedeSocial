import * as stylex from '@stylexjs/stylex';
import { X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { deckTheme } from '../theme/themes';
import { bp, c, ease } from '../theme/tokens.stylex';
import { t } from '../lib/i18n';
import { IconButton } from './controls';
import { swallow } from './swallow';

const rise = stylex.keyframes({ from: { opacity: 0, transform: 'translateY(12px)' } });
const sheet = stylex.keyframes({ '0%': { transform: 'translateY(100%)' }, '62%': { transform: 'translateY(-10px)' }, '82%': { transform: 'translateY(3px)' }, '100%': { transform: 'translateY(0)' } });
const s = stylex.create({
  dialog: {
    width: { default: 'min(560px, calc(100vw - 32px))', [bp.phone]: '100vw' }, maxWidth: 'none', maxHeight: { default: 'calc(100dvh - 48px)', [bp.phone]: '92dvh' },
    marginBlock: { default: 'auto', [bp.phone]: 'auto 0' }, marginInline: 'auto', padding: 0, borderWidth: 0,
    borderRadius: { default: 24, [bp.phone]: '24px 24px 0 0' }, backgroundColor: c.deck, color: c.ink, boxShadow: c.float, overflow: 'hidden',
    animationName: { default: rise, [bp.phone]: sheet }, animationDuration: { default: '200ms', [bp.phone]: '280ms' }, animationTimingFunction: ease.out,
    // O painel do telemóvel sobe um pouco mais do que precisa: a sombra tapa a folga em baixo.
    ':modal': { boxShadow: { default: null, [bp.phone]: `0 24px 0 0 ${c.paper}` } },
    '::backdrop': { backgroundColor: '#14141499' },
  },
  wide: { width: { default: 'min(860px, calc(100vw - 32px))', [bp.phone]: '100vw' } },
  foot: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 8, paddingBlock: '12px max(12px, env(safe-area-inset-bottom))', paddingInline: 20, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule, backgroundColor: c.paper },
  frame: { display: 'flex', flexDirection: 'column', maxHeight: 'inherit' },
  head: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingBlock: 10, paddingInline: '20px 10px', color: c.ink },
  title: { fontSize: 20, fontWeight: 700, letterSpacing: '-.02em' },
  body: { flexGrow: 1, overflowY: 'auto', backgroundColor: c.paper, borderRadius: '16px 16px 0 0', padding: 20, paddingBottom: 'max(20px, env(safe-area-inset-bottom))' },
});

/** Janela sobre a página. Usa <dialog>, que prende o foco e fecha com Esc. */
export function Dialog({ title, onClose, children, foot, wide, grow, quiet, onRequestClose }: { title: string; /** Abre sem pôr o cursor no campo. */ quiet?: boolean; /** Nasce do botão em que se carregou e volta a ele. */ grow?: boolean; onClose: () => void; /** Quando definido, pede autorização antes de fechar pelo X, Escape ou fundo. */ onRequestClose?: (()=>void)|undefined; children: ReactNode; foot?: ReactNode; wide?: boolean }) {
  // Por cima de uma história aberta, que é sempre escura, a janela também o é.
  const ref = useRef<HTMLDialogElement>(null), [dark] = useState(() => !!document.querySelector('.h-ecra[open]'));
  useEffect(() => {
    const el = ref.current!;
    if (!el.open) el.showModal();
    // Ao toque, um campo de procura não chama o teclado: tapava o que se veio escolher.
    if (!quiet) el.querySelector<HTMLElement>(`textarea, input:not([hidden]${matchMedia('(pointer: coarse)').matches ? ', [type=search]' : ''})`)?.focus();
  }, []);
  // Fora da moldura, para não herdar as cores dela quando é aberta a partir dela.
  const requestClose=()=>onRequestClose?onRequestClose():ref.current?.close();
  return createPortal(
    <dialog ref={ref} data-folha data-nasce={grow ? '' : undefined} aria-label={title} onClose={(e) => { if (e.target === e.currentTarget) onClose(); }} onCancel={(e) => { if (e.target !== e.currentTarget) e.stopPropagation(); else if(onRequestClose){e.preventDefault();requestClose();} }} onPointerDown={(e) => { if (e.target === e.currentTarget) { swallow(e); requestClose(); } }} onClick={(e) => { if (e.defaultPrevented && (e.target as Element).closest('a')) ref.current?.close(); /* Seguiu uma ligação: a janela não fica por cima da página nova. */ }} {...stylex.props(dark && deckTheme, s.dialog, wide && s.wide)}>
      <div {...stylex.props(s.frame)}>
        <header {...stylex.props(deckTheme, s.head)}>
          <h2 {...stylex.props(s.title)}>{title}</h2>
          <IconButton label={t('Fechar')} icon={X} onClick={requestClose} />
        </header>
        <div {...stylex.props(s.body)}>{children}</div>
        {foot && <footer data-dividir {...stylex.props(s.foot)}>{foot}</footer>}
      </div>
    </dialog>,
    document.body,
  );
}
