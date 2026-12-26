import { floorOf } from '../ui/floor';
import { paper } from './paper';

/** Uma palavra em autocolante: a mesma palavra tem sempre a mesma cor e o mesmo padrão. */
export const colante = (x: string) => { const n = floorOf({ name: x }), sea = paper(([...x].reduce((a, k) => a + k.codePointAt(0)!, 0) + n) % 6, n, .7); return { 'data-mar': 'capa', style: sea.style, className: `${sea.paper} b-colante` }; };
