// O trabalho da equipa e de quem gere comunidades, com as denúncias e os pedidos de apoio. Chega depois do resto.
import { accountCareOps } from './accountCare';
import { adminOps } from './admin';
import { adminRuleOps } from './adminRules';
import { equipa } from './equipa';
import { gestao } from './gestao';
import { mod } from './modGestao';
import { numeros } from './numeros';
import { opsAdmin } from './opsGestao';
import { perguntasEquipa } from './perguntas';
import { staffAdminOps } from './staffAdmin';

export const late = { ...adminRuleOps, ...accountCareOps, ...opsAdmin, ...mod, ...gestao, ...equipa, ...numeros, ...adminOps, ...staffAdminOps, ...perguntasEquipa };
