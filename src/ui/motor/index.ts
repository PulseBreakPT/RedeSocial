// O motor de movimento do Largo. Um só observador e poucos ouvintes, carregados depois da página. Regras em docs/motor-de-movimento.md.
import { motor } from '../../lib/motor';
import { saving } from '../../lib/prefs';
import { arrive, back, leave as fly } from './flight';
import { startGlide } from './glide';
import { startLiquid } from './liquido';
import { lock, watchLock, watchTurns } from './lock';
import { press, sideways, tapped } from './nav';
import { heading, moved, scrolled, startPages, swap, turned } from './pages';
import { landed, point, regrid, send, theme, trace, watchGrid } from './scenes';
import { pressed } from '../bloom';
import { adopt, dragSheet, leave, watchKeys } from './sheets';
import { sound } from './som';
import { measure } from './spring';
import './motor.css';
import './liquido.css';

/** O vidro é só beleza: não se vai buscar a quem poupa dados. */
const glaze = (root?: ParentNode) => { if (!saving()) void import('./vidro').then((m) => m.glaze(root), () => {}); };
const grids = (el: Element) => { if (el.matches('[data-fluxo]')) watchGrid(el); el.querySelectorAll('[data-fluxo]').forEach(watchGrid); };
function changed(list: MutationRecord[]) {
  lock();
  if (list.some((m) => m.target instanceof Element && m.target.id === 'conteudo') || moved()) turned(list); if (list.some((m) => m.addedNodes.length)) arrive(); const again = new Set<Element>();
  for (const m of list) {
    if (m.target instanceof Element && m.target.matches('[data-fluxo]')) again.add(m.target);
    for (const n of m.removedNodes) if (n instanceof HTMLDialogElement && 'folha' in n.dataset && !n.isConnected) leave(n);
    for (const n of m.addedNodes) if (n instanceof HTMLElement) { if (n.matches('dialog[data-folha]') && !n.inert) adopt(n); grids(n); if (n.parentElement?.id === 'root') glaze(n.parentElement); if (n.closest('[role=log]')) landed(n); }
  }
  again.forEach(regrid);
}
export function startMotor() {
  Object.assign(motor, { theme, swap, send, trace, sound }); const quiet = { passive: true, capture: true } as const;
  addEventListener('click', (e) => { point(e); pressed(e); heading(e); tapped(e); }, quiet); addEventListener('pointerdown', press, quiet); addEventListener('pointerdown', sideways, quiet); addEventListener('contextmenu', (e) => { if ((e.target as Element).closest?.('[data-abas]')) e.preventDefault(); }, true); addEventListener('pointerdown', dragSheet, quiet); addEventListener('pointerdown', measure, quiet); addEventListener('scroll', (e) => { if (e.target === document) { scrolled(); measure(); } }, quiet);
  addEventListener('popstate', back, true); startGlide(); startLiquid(); glaze(); motor.fly = fly; watchKeys(); watchLock(); watchTurns(); startPages(); grids(document.body); document.querySelectorAll<HTMLElement>('dialog[data-folha]').forEach(adopt); new MutationObserver(changed).observe(document.body, { childList: true, subtree: true });
}
