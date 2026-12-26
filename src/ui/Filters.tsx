import { Children, type ReactNode } from 'react';
/** Vários filtros numa só fila, que no telemóvel desliza para o lado em vez de encher o ecrã. */
export const Filters = ({ children }: { children: ReactNode }) => <div style={{ display: 'flex', gap: 12, overflowX: 'auto', scrollbarWidth: 'none', paddingBlock: 2 }}>{Children.map(children, (k) => k && <div style={{ flex: 'none', display: 'flex', gap: 12 }}>{k}</div>)}</div>;
