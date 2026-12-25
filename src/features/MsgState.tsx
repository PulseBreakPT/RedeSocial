// Um só desenho para o caminho de uma mensagem: relógio, um visto, dois vistos, lida ou erro. Passa de um para o outro sem trocar de ícone.
import './msg-state.css';

export type Step = 'espera' | 'agendada' | 'enviada' | 'entregue' | 'lida' | 'erro';
/** `fresh`: acabou de seguir, por isso o relógio ainda se vê a virar visto. */
export const MsgState = ({ is, fresh }: { is: Step; fresh?: boolean }) => <svg className="e-msg" data-e={is} data-fresca={fresh || undefined} aria-hidden width="19" height="15" viewBox="0 0 19 15" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
  <g className="e-hora"><circle cx="9" cy="7.5" r="5.8" /><path d="M9 4.4v3.3l2 1.3" /></g><path className="e-um" pathLength="1" d="M1.5 8l3.6 3.7L12 3.6" /><path className="e-dois" pathLength="1" d="M8.4 11.2l.6.5 7.3-8.1" /><g className="e-mal"><circle cx="9" cy="7.5" r="5.8" /><path d="M9 4.6v3.2M9 10.4v.1" /></g>
</svg>;
