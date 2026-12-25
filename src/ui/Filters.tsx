import { Children, type ReactNode } from 'react';
import './filters.css';
/** Vários filtros em filas naturais, com todos os controlos legíveis no telemóvel. */
export const Filters = ({ children }: { children: ReactNode }) => <div className="largo-filtros">{Children.map(children, (k) => k && <div>{k}</div>)}</div>;
