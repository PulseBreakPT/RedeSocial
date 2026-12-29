// Campo de escrita com sugestões: @ para pessoas, # para etiquetas.
import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { Hash, Megaphone } from 'lucide-react';
import { useId, useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent, type Ref, type TextareaHTMLAttributes } from 'react';
import { useGetIf } from '../api/queries';
import { t } from '../lib/i18n';
import { bp, c } from '../theme/tokens.stylex';
import { Avatar, Icon, inputStyle } from './controls';

const s = stylex.create({
  box: { position: 'relative', flexGrow: 1, display: 'grid' }, area: { resize: 'none', fieldSizing: 'content', maxHeight: '40dvh' },
  list: { position: 'absolute', zIndex: 5, left: 0, width: 'min(320px, 100%)', padding: 6, borderRadius: 12, backgroundColor: c.paper, color: c.ink, boxShadow: c.float, borderWidth: 1, borderStyle: 'solid', borderColor: c.edge }, below: { top: 'calc(100% + 4px)' }, above: { bottom: 'calc(100% + 4px)' },
  item: { display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: { default: 44, [bp.phone]: 44 }, paddingInline: 10, borderRadius: 8, textAlign: 'left', fontSize: 16, fontWeight: 600, backgroundColor: { default: 'transparent', ':hover': c.hover } }, on: { backgroundColor: c.hover }, sub: { color: c.muted, fontWeight: 400, fontSize: 13 },
});
export interface WriteRef { focus(): void; insert(text: string): void }
type Props = { label: string; value: string; onChange: (v: string) => void; onSend?: () => void; up?: boolean; /** Sugere @todos. */ all?: boolean | undefined; style?: StyleXStyles; ref?: Ref<WriteRef> } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value' | 'style'>;
export function Write({ label, value, onChange, onSend, up, all, style, ref, onKeyDown, ...rest }: Props) {
  const el = useRef<HTMLTextAreaElement>(null), id = useId(), [at, setAt] = useState(0), [pick, setPick] = useState(0), [off, setOff] = useState(''), caret = useRef<number>(undefined);
  // O cursor vai para o sítio certo antes de o ecrã pintar: quem escreve depressa não o apanha a meio.
  useLayoutEffect(() => { const to = caret.current; if (to === undefined) return; caret.current = undefined; el.current?.focus(); el.current?.setSelectionRange(to, to); }, [value]);
  useImperativeHandle(ref, () => ({ focus: () => el.current?.focus(), insert: (x) => { const e = el.current!, a = e.selectionStart, b = e.selectionEnd; caret.current = a + x.length; onChange(value.slice(0, a) + x + value.slice(b)); } }));
  const word = /(?:^|\s)([@#])([\p{L}\p{N}_.]{1,30})$/u.exec(value.slice(0, at)), kind = word?.[1] === '@' ? 'pessoa' : 'etiqueta', open = !!word && off !== word[0];
  const { data } = useGetIf(open, 'suggest', { kind, q: word?.[2] ?? '' });
  const shout = all && open && kind === 'pessoa' && 'todos'.startsWith(word[2]!.toLowerCase()) ? [{ key: 'todos', who: undefined, text: t('Toda a gente') }] : [];
  const items = !open ? [] : !data ? shout : kind === 'pessoa' ? [...shout, ...data.people.slice(0, 6).map((p) => ({ key: p.handle, who: p, text: p.name }))] : data.tags.slice(0, 6).map((x) => ({ key: x as string, who: undefined, text: `#${x}` }));
  // A lista pode mudar enquanto se escreve; o foco virtual tem sempre de apontar para uma opção existente.
  const active = Math.min(pick, items.length - 1), optionId = (index: number) => `${id}-opcao-${index}`;
  const take = (key: string) => { const start = at - word![2]!.length, next = `${value.slice(0, start)}${key} ${value.slice(at)}`; caret.current = start + key.length + 1; onChange(next); setAt(caret.current); setPick(0); };
  const key = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229 || (items.length && (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey))) { onKeyDown?.(e); return; }
    if (items.length) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setPick((k) => (Math.min(k, items.length - 1) + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length); return; } if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); take(items[active]!.key); return; } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOff(word![0]); return; } }
    if (onSend && e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); onSend(); return; } onKeyDown?.(e);
  };
  return (
    <div {...stylex.props(s.box)}>
      <textarea ref={el} rows={1} aria-label={label} placeholder={label} value={value} aria-haspopup="listbox" aria-controls={items.length ? id : undefined} aria-activedescendant={items.length ? optionId(active) : undefined} aria-autocomplete="list" onChange={(e) => { onChange(e.target.value); setAt(e.target.selectionStart); setPick(0); }} onSelect={(e) => setAt(e.currentTarget.selectionStart)} onKeyDown={key} {...rest} {...stylex.props(inputStyle, s.area, style)} />
      {items.length > 0 && <div id={id} role="listbox" aria-label={t('Sugestões')} {...stylex.props(s.list, up ? s.above : s.below)}>{items.map((i, k) => <button key={i.key} id={optionId(k)} type="button" role="option" aria-selected={k === active} tabIndex={-1} onPointerDown={(e) => { e.preventDefault(); take(i.key); }} {...stylex.props(s.item, k === active && s.on)}>{i.who ? <Avatar who={i.who} size={32} /> : <Icon as={kind === 'pessoa' ? Megaphone : Hash} size={17} />}<span>{i.text}{kind === 'pessoa' && <span {...stylex.props(s.sub)}> @{i.key}</span>}</span></button>)}</div>}
    </div>
  );
}
