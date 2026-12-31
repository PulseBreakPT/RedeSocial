// Procurar sem sair da conversa: escreve-se por cima dela, salta-se de resposta em resposta e as palavras ficam pintadas no sítio.
import './procura.css';
import { CalendarSearch, ChevronDown, ChevronUp, ListCollapse, Search, X } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Chat } from '../../../core/types';
import { useGetIf } from '../../api/queries';
import { t } from '../../lib/i18n';
import { ago, clip } from '../../lib/util';
import { Icon, IconButton } from '../../ui/controls';
import { INK } from '../ink';
import { trechos } from './texto';

type Marcas = { set(k: string, v: unknown): void; delete(k: string): void };
/** O navegador pinta por cima do texto, sem se mexer nas mensagens. Onde ainda não o sabe fazer, fica só o contorno da que se encontrou. */
function pintar(log: Element | null | undefined, q: string) {
  const M = (globalThis as { Highlight?: new (...r: Range[]) => unknown }).Highlight, marcas = (globalThis.CSS as { highlights?: Marcas } | undefined)?.highlights; if (!M || !marcas) return;
  if (!log || q.length < 2) return marcas.delete('procura');
  const out: Range[] = [];
  for (const p of log.querySelectorAll('[data-bolha] .b-texto')) { const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) if (!n.parentElement?.closest('.b-hora')) for (const [a, b] of trechos(n.nodeValue ?? '', q)) { const r = new Range(); r.setStart(n, a); r.setEnd(n, b); out.push(r); } }
  marcas.set('procura', new M(...out));
}
/** O mesmo pedaço de texto, com o que se procurou a negrito. */
const Marcado = ({ texto, q }: { texto: string; q: string }) => { const out: ReactNode[] = []; let at = 0; for (const [a, b] of trechos(texto, q)) { out.push(texto.slice(at, a), <mark key={a}>{texto.slice(a, b)}</mark>); at = b; } return <>{out}{texto.slice(at)}</>; };

export default function Procura({ chat, ir, fechar }: { chat: Chat; ir: (id: string) => void; fechar: () => void }) {
  const [q, setQ] = useState(''), [pedido, setPedido] = useState(''), [atual, setAtual] = useState<string>(), [lista, setLista] = useState(false), box = useRef<HTMLDivElement>(null), campo = useRef<HTMLInputElement>(null), saltou = useRef('');
  const vale = pedido.length > 1, { data, isError } = useGetIf(vale, 'searchMessages', { q: pedido || '-', chat: chat.id }), rows = vale ? data : undefined, n = rows?.length ?? 0, i = Math.max(0, rows?.findIndex((r) => r.message.id === atual) ?? 0), log = () => box.current?.closest('[data-conversa]')?.querySelector('[role=log]');
  useEffect(() => { campo.current?.focus(); }, []);
  useEffect(() => { const k = setTimeout(() => setPedido(q.trim()), 220); return () => clearTimeout(k); }, [q]);
  const para = (id: string) => { setAtual(id); ir(id); };
  // Só a primeira resposta a cada palavra leva lá: se entretanto chegar uma mensagem, não se perde o sítio onde se estava.
  useEffect(() => { const k = rows?.[0]?.message.id; if (!k || saltou.current === pedido) return; saltou.current = pedido; para(k); }, [rows, pedido]);
  useEffect(() => { const el = log(); if (!el) return; let volta = 0; const ja = () => { volta = 0; pintar(el, vale ? pedido : ''); }; ja(); const o = new MutationObserver(() => { volta ||= requestAnimationFrame(ja); }); o.observe(el, { childList: true, subtree: true }); return () => { o.disconnect(); cancelAnimationFrame(volta); pintar(undefined, ''); }; }, [pedido, vale]);
  /** Para cima vai ao que se disse antes, como na conversa. */
  const passar = (d: number) => { const k = rows?.[(i + d + n) % n]; if (k) para(k.message.id); };
  const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (lista) setLista(false); else fechar(); } else if (e.target === campo.current && e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); if (n) passar(e.shiftKey ? -1 : 1); else setPedido(q.trim()); } else if (e.target === campo.current && n && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); passar(e.key === 'ArrowUp' ? 1 : -1); } };
  const diz = !vale ? '' : isError ? t('Não deu para procurar') : !rows ? t('A procurar…') : n ? t('{i} de {n}', { i: i + 1, n }) : t('Nada');
  return <div ref={box} className="p-procura" style={INK} role="search" onKeyDown={tecla}>
    <div className="p-barra">
      <label><Icon as={Search} size={18} /><input ref={campo} type="text" inputMode="search" enterKeyHint="search" autoComplete="off" maxLength={80} aria-label={t('Procurar em {name}', { name: chat.name })} placeholder={t('Procurar nesta conversa')} value={q} onChange={(e) => setQ(e.target.value)} /><span role="status">{diz}</span></label>
      {n > 0 ? <><IconButton label={lista ? t('Fechar a lista') : t('Ver todas em lista')} icon={ListCollapse} size={20} aria-expanded={lista} onClick={() => setLista(!lista)} /><IconButton label={t('A anterior a esta')} icon={ChevronUp} size={22} onClick={() => passar(1)} /><IconButton label={t('A seguinte')} icon={ChevronDown} size={22} onClick={() => passar(-1)} /></> : !q && <IconButton label={t('Ir para um dia')} icon={CalendarSearch} size={20} onClick={() => void import('../msg-extras').then((m) => m.openJump(chat)).catch(() => {})} />}
      <IconButton label={t('Fechar a procura')} icon={X} size={20} onClick={fechar} />
    </div>
    {lista && n > 0 && <ul className="p-lista" aria-label={t('O que encontrámos')}>{rows!.map(({ message: m, before }) => <li key={m.id}><button type="button" aria-current={m.id === atual || undefined} onClick={() => { para(m.id); setLista(false); }}><span><b>{m.mine ? t('Tu') : m.from.name}</b><small>{ago(m.at)}</small></span>{before && <small>{before.who || t('Tu')}: {before.text}</small>}<span><Marcado texto={clip(m.text, 160)} q={pedido} /></span></button></li>)}</ul>}
    {vale && rows && !n && <p>{t('Ninguém disse isso por aqui. Experimenta outra palavra.')}</p>}
  </div>;
}
