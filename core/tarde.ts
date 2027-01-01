// Operações que pouca gente usa: a demonstração só as vai buscar quando alguém lhes mexe.
import { adminOps } from './admin';
import { equipa } from './equipa';
import { gestao } from './gestao';
import { ligados } from './ligados';
import { mentoria } from './mentoria';
import { memorial } from './memorial';
import { numeros } from './numeros';
import { visita } from './visita';
import { staffAdminOps } from './staffAdmin';

export const late = { ...memorial, ...gestao, ...ligados, ...mentoria, ...visita, ...equipa, ...numeros, ...adminOps, ...staffAdminOps };
