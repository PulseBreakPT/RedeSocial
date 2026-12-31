// Operações que pouca gente usa: a demonstração só as vai buscar quando alguém lhes mexe.
import { adminOps } from './admin';
import { approvalOps } from './duasOps';
import { memorial } from './memorial';
import { numeros } from './numeros';
import { staffAdminOps } from './staffAdmin';

export const late = { ...memorial, ...numeros, ...adminOps, ...staffAdminOps, ...approvalOps };
