// O que se abre a partir de um botão: a roda, para tudo o que são ações e escolhas curtas; uma lista, quando há tanto por onde escolher que tem de se ler.
import * as stylex from '@stylexjs/stylex';
import { Check } from 'lucide-react';
import { useRef, useState } from 'react';
import { fold } from '../../core/text';
import { c } from '../theme/tokens.stylex';
import { Icon } from './controls';
import { Drop } from './Drop';
import type { Item, Items, Quick, Seat } from './Menu';
import { Roda } from './Roda';
import { cabeNaRoda } from './roda-contas';

const s = stylex.create({
  item: { display: 'flex', alignItems: 'center', gap: 8, width: '100%', minHeight: 44, paddingInline: 12, borderRadius: 8, fontSize: 16, fontWeight: 500, textAlign: 'left', color: c.ink, backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  note: { display: 'block', fontSize: 13, fontWeight: 400, color: c.muted, lineHeight: 1.35, paddingBottom: 3 },
  grow: { flexGrow: 1 },
});
interface Props { at: Seat; label: string; items: Items | (() => Items); quick: Quick; /** Em vez de ações, uma lista de onde se escolhe uma coisa. */ pick?: boolean | undefined; onClose: () => void }
export function MenuBox(p: Props) {
  const [list] = useState(() => (p.pick ? (typeof p.items === 'function' ? p.items() : p.items).filter((i): i is Item => !!i) : undefined));
  return list && !cabeNaRoda(list) ? <Lista {...p} list={list} /> : <Roda {...p} {...(list && { items: list })} />;
}
function Lista({ at, label, list, onClose }: Props & { list: Item[] }) {
  const box = useRef<HTMLDivElement>(null), typed = useRef({ text: '', at: 0 });
  const move = (e: React.KeyboardEvent) => {
    const all = [...box.current!.querySelectorAll<HTMLElement>('button, a')], i = all.indexOf(document.activeElement as HTMLElement), d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key], end = { Home: 0, End: all.length - 1 }[e.key];
    if (d || end !== undefined) { e.preventDefault(); all[end ?? (i + d! + all.length) % all.length]?.focus(); return; }
    // Escrever as primeiras letras leva à linha que começa assim.
    if (e.key.length > 1 || e.key === ' ' && !typed.current.text || e.ctrlKey || e.metaKey) return;
    e.preventDefault(); const now = typed.current; now.text = e.timeStamp - now.at > 700 ? e.key : now.text + e.key; now.at = e.timeStamp; all.find((k) => fold(k.textContent ?? '').startsWith(fold(now.text)))?.focus();
  };
  return <Drop at={at} label={label} role="listbox" box={box} onClose={onClose} onKeyDown={move}>{(close, low) => <>{low && <b className="n-nome">{label}</b>}<div role="none" className="n-bloco">{list.map((i, n) => <button key={n} type="button" role="option" aria-selected={!!i.on} onClick={() => { close(); i.run?.(); }} {...stylex.props(s.item)}>{i.icon && <Icon as={i.icon} size={19} />}<span {...stylex.props(s.grow)}>{i.label}{i.note && <span {...stylex.props(s.note)}>{i.note}</span>}</span><i aria-hidden className="n-ponto">{i.on && <Icon as={Check} size={14} />}</i></button>)}</div></>}</Drop>;
}
