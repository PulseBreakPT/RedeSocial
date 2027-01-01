// Operações que pouca gente usa: a demonstração só as vai buscar quando alguém lhes mexe.
import { accountCareOps } from './accountCare';
import { activity } from './activity';
import { adminOps } from './admin';
import { adminRuleOps } from './adminRules';
import { equipa } from './equipa';
import { setTables } from './games';
import { gestao } from './gestao';
import { ligados } from './ligados';
import { mentoria } from './mentoria';
import { memorial } from './memorial';
import { mesas, openTable, tableView } from './mesas';
import { mod } from './modGestao';
import { numeros } from './numeros';
import { visita } from './visita';
import { opsAdmin } from './opsGestao';
import { staffAdminOps } from './staffAdmin';

/** As regras e as cartas só chegam com isto: no arranque, um jogo de mesa mostra-se sem elas. */
setTables({ openTable, tableView });
export const late = { ...activity, ...mesas, ...adminRuleOps, ...accountCareOps, ...opsAdmin, ...mod, ...memorial, ...gestao, ...ligados, ...mentoria, ...visita, ...equipa, ...numeros, ...adminOps, ...staffAdminOps };
