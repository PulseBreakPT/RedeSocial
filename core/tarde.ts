// Operações que pouca gente usa: a demonstração só as vai buscar quando alguém lhes mexe.
import { adminOps } from './admin';
import { equipa } from './equipa';
import { gestao } from './gestao';
import { memorial } from './memorial';
import { numeros } from './numeros';
import { staffAdminOps } from './staffAdmin';

export const late = { ...memorial, ...gestao, ...equipa, ...numeros, ...adminOps, ...staffAdminOps };
