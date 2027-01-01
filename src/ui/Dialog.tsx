import * as stylex from '@stylexjs/stylex';
import { X, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { liquid, liquidNight } from '../theme/themes';
import { bp, c, font } from '../theme/tokens.stylex';
import { t } from '../lib/i18n';
import { Icon, IconButton } from './controls';
import { swallow } from './swallow';
import './janela.css';

const s = stylex.create({
  dialog: {
    width: { default: 'min(560px, calc(100vw - 32px))', [bp.phone]: 'calc(100vw - 16px)' }, maxWidth: 'none', maxHeight: { default: 'calc(100dvh - 48px)', [bp.phone]: 'calc(100dvh - 24px)' },
    marginBlock: { default: 'auto', [bp.phone]: 'auto max(8px, env(safe-area-inset-bottom))' }, marginInline: 'auto', padding: 0, borderWidth: 0,
    borderRadius: 24, backgroundColor: c.paper, color: c.ink, boxShadow: 'var(--sobe)', overflow: 'hidden',
  },
  wide: { width: { default: 'min(860px, calc(100vw - 32px))', [bp.phone]: 'calc(100vw - 16px)' } },
  foot: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 8, paddingBlock: '12px max(12px, env(safe-area-inset-bottom))', paddingInline: 16, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule, backgroundColor: c.paper },
  frame: { display: 'flex', flexDirection: 'column', maxHeight: 'inherit' },
  head: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 64, paddingBlock: 8, paddingInline: '16px 12px' }, turned: { paddingInline: 12 }, middle: { flexGrow: 1, minWidth: 0 },
  title: { minWidth: 0, fontFamily: font.big, fontSize: 20, fontWeight: 700, lineHeight: 1.25, letterSpacing: '-.03em', overflowWrap: 'anywhere' },
  body: { flexGrow: 1, overflowY: 'auto', paddingInline: 16, paddingTop: 4, paddingBottom: { default: 16, [bp.phone]: 'max(16px, env(safe-area-inset-bottom))' } },
});

const TINTA = { '--ink': c.ink, '--second': c.second, '--muted': c.muted, '--paper': c.paper, '--inset': c.inset, '--hover': c.hover, '--edge': c.edge, '--rule': c.rule, '--field': c.field, '--link': c.link, '--soft': c.soft } as CSSProperties;

/** Janela sobre a página: a mesma peça líquida do menu, em grande. Usa <dialog>, que prende o foco e fecha com Esc. */
export function Dialog({ title, onClose, children, foot, wide, grow, quiet, onRequestClose, act, alert }: { /** É uma pergunta: cartão pequeno e sem barra. Só leva desenho quando há risco; com `field`, lê-se como um formulário. */ alert?: { icon?: LucideIcon; bad?: boolean; field?: boolean }; title: string; /** O que se faz, na cabeça: a saída passa para a esquerda, como nas aplicações. */ act?: ReactNode; /** Abre sem pôr o cursor no campo. */ quiet?: boolean; /** Nasce do botão em que se carregou e volta a ele. */ grow?: boolean; onClose: () => void; /** Quando definido, pede autorização antes de fechar pelo X, Escape ou fundo. */ onRequestClose?: (()=>void)|undefined; children: ReactNode; foot?: ReactNode; wide?: boolean }) {
  // Por cima de uma história, de um vídeo ou de uma chamada, que são sempre escuros, a janela também o é.
  const ref = useRef<HTMLDialogElement>(null), [over] = useState(() => !!document.querySelector('.h-ecra[open], .u-ecra, .l-ecra[open], .f-ecra[open]'));
  useEffect(() => {
    const el = ref.current!;
    if (!el.open) el.showModal();
    // Ao toque, um campo de procura não chama o teclado: tapava o que se veio escolher.
    if (!quiet) el.querySelector<HTMLElement>(`textarea, input:not([hidden]${matchMedia('(pointer: coarse)').matches ? ', [type=search]' : ''})`)?.focus();
  }, []);
  // Fora da moldura, para não herdar as cores dela quando é aberta a partir dela.
  const requestClose=()=>onRequestClose?onRequestClose():ref.current?.close();
  return createPortal(
    <dialog ref={ref} data-breu={over || undefined} data-folha data-alerta={alert ? alert.field ? 'campo' : '' : undefined} data-nasce={grow ? '' : undefined} aria-label={title} onClose={(e) => { if (e.target === e.currentTarget) onClose(); }} onCancel={(e) => { if (e.target !== e.currentTarget) e.stopPropagation(); else if(onRequestClose){e.preventDefault();requestClose();} }} onPointerDown={(e) => { if (e.target === e.currentTarget) { swallow(e); requestClose(); } }} onClick={(e) => { if (e.defaultPrevented && (e.target as Element).closest('a')) ref.current?.close(); /* Seguiu uma ligação: a janela não fica por cima da página nova. */ }} {...stylex.props(over ? liquidNight : liquid, s.dialog, wide && s.wide)} style={TINTA}>
      <div {...stylex.props(s.frame)}>
        {alert ? <header className="jn-topo" data-mau={alert.bad || undefined}>{alert.icon && <i aria-hidden><Icon as={alert.icon} size={24} /></i>}<h2>{title}</h2></header> : <header {...stylex.props(s.head, !!act && s.turned)}>
          {act && <IconButton label={t('Fechar')} icon={X} onClick={requestClose} />}
          <h2 {...stylex.props(s.title, !!act && s.middle)}>{title}</h2>
          {act ?? <IconButton label={t('Fechar')} icon={X} onClick={requestClose} />}
        </header>}
        <div {...stylex.props(s.body)}>{children}</div>
        {foot && <footer data-dividir {...stylex.props(s.foot)}>{foot}</footer>}
      </div>
    </dialog>,
    document.body,
  );
}
