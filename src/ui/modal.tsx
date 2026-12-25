// Caixas de diálogo que se abrem de qualquer sítio, sem estado em cada componente: `show((close) => <X onClose={close} />)`.
import type { ReactNode } from 'react';
import { store } from '../lib/store';
import { Guard } from './Guard';

type Entry = { key: number; draw: (close: () => void) => ReactNode };
const open = store<Entry[]>([]); let n = 0;
export function show(draw: Entry['draw']) { const key = ++n; open.set((l) => [...l, { key, draw }]); }
export const closeAll = () => open.set([]);
export const ModalHost = () => open.use().map((e) => { const close = () => open.set((l) => l.filter((x) => x.key !== e.key)); return <Guard key={e.key} onFail={close}>{e.draw(close)}</Guard>; });
