// Operações de todos, mas que não fazem falta para abrir o site: a demonstração só as vai buscar quando alguém lhes mexe.
import { activity } from './activity';
import { setTables } from './games';
import { ligados } from './ligados';
import { memorial } from './memorial';
import { mentoria } from './mentoria';
import { mesas, openTable, tableView } from './mesas';
import { visita } from './visita';

/** As regras e as cartas só chegam com isto: no arranque, um jogo de mesa mostra-se sem elas. */
setTables({ openTable, tableView });
export const rare = { ...activity, ...mesas, ...memorial, ...ligados, ...mentoria, ...visita };
