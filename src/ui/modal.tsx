// Caixas de diálogo que se abrem de qualquer sítio, sem estado em cada componente: `show((close) => <X onClose={close} />)`.
import { Fragment, type ReactNode } from 'react';
import { store } from '../lib/store';

type Entry = { key: number; draw: (close: () => void) => ReactNode };
const open = store<Entry[]>([]); let n = 0;
export function show(draw: Entry['draw']) { const key = ++n; open.set((l) => [...l, { key, draw }]); }
export const closeAll = () => open.set([]);
export const ModalHost = () => open.use().map((e) => <Fragment key={e.key}>{e.draw(() => open.set((l) => l.filter((x) => x.key !== e.key)))}</Fragment>);
