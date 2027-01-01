// Uma página de escolhas lê-se de cima a baixo: secções com título, uma linha por assunto, o valor à direita e uma seta só quando se abre outra coisa.
import './linhas.css';
import type { LucideIcon } from 'lucide-react';
import { ChevronRight } from 'lucide-react';
import { useId, type CSSProperties, type ReactNode } from 'react';
import { Go, Icon } from './controls';

/** O título fica fora do cartão: diz do que se trata antes de se ler a primeira linha. */
export function Secao({ title, sub, action, children, wide, soft }: { title?: string | undefined; sub?: ReactNode; action?: ReactNode; children?: ReactNode; /** Ocupa a largura toda. */ wide?: boolean; /** Sem espaço por dentro: as linhas vão de ponta a ponta. */ soft?: boolean }) {
  const id = useId();
  return <section className="ln-secao" data-larga={wide || undefined} aria-labelledby={title ? id : undefined}>{title && <header><h2 id={id}>{title}</h2>{action}</header>}{children && <div className="ln-cartao" data-linhas={soft || undefined}>{children}</div>}{sub && <p className="ln-nota">{sub}</p>}</section>;
}
export const Linhas = (p: Omit<Parameters<typeof Secao>[0], 'soft'>) => <Secao {...p} soft />;

interface Base { icon?: LucideIcon; /** A cor escolhida, em vez do símbolo. */ paint?: CSSProperties | undefined; label: string; /** Só quando o nome não chega. */ note?: ReactNode; /** Como está agora. */ value?: ReactNode; /** Não volta atrás, ou custa a desfazer: vermelho, ao centro e sem seta. */ danger?: boolean; disabled?: boolean }
type Does = { to: string; run?: never; on?: never; opens?: never } | { to?: never; run: () => unknown; on?: never; /** Abre uma janela ou uma lista, em vez de acontecer logo. */ opens?: boolean } | { to?: never; run: (on: boolean) => unknown; /** Liga e desliga aqui mesmo. */ on: boolean; opens?: never } | { to?: never; run?: never; on?: never; opens?: never };
/** Só há seta quando se vai dar a outro sítio. O que liga, desliga ou acontece logo nunca a tem. */
export function Linha({ icon, paint, label, note, value, danger, disabled, children, ...act }: Base & Does & { /** O que se pode fazer a esta linha, quando ela própria não se carrega. */ children?: ReactNode }) {
  const inside = <>{(icon || paint) && <i aria-hidden style={paint}>{icon && !paint && <Icon as={icon} size={20} />}</i>}<span><strong>{label}</strong>{note && <small>{note}</small>}</span>{value && <em>{value}</em>}{children}{act.on !== undefined ? <b aria-hidden data-on={act.on || undefined} /> : (act.to || act.opens) && !danger && <Icon as={ChevronRight} size={18} />}</>, look = { className: 'ln-linha', 'data-perigo': danger || undefined };
  if (act.to) return <Go to={act.to} {...look}>{inside}</Go>;
  if (act.on !== undefined) return <button type="button" role="switch" aria-checked={act.on} aria-label={label} disabled={disabled} onClick={() => void (act.run as (on: boolean) => unknown)(!act.on)} {...look}>{inside}</button>;
  return act.run ? <button type="button" disabled={disabled} onClick={() => void (act.run as () => unknown)()} {...look}>{inside}</button> : <div {...look}>{inside}</div>;
}
