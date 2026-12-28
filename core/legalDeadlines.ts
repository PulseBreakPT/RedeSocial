// Prazos condicionais de encaminhamento interno; não qualificam juridicamente o caso nem autorizam ação externa.
import { HOUR } from './text';
export const LEGAL_INTAKE = {
  terrorismo: { title:'Ordem de remoção: terrorismo', hours:1, law:'Regulamento (UE) 2021/784, art. 3.º', trigger:'Receção da ordem alegadamente válida; confirmar autenticidade, competência, âmbito e aplicabilidade.' },
  lista: { title:'Ordem/lista de bloqueio', hours:48, law:'DL n.º 7/2004, art. 19.º-B', trigger:'Receção da identificação de sítio da lista competente nas condições legais; confirmar o evento e prazo aplicáveis.' },
  crime: { title:'Suspeita de crime — urgente', hours:0, law:'DL n.º 7/2004, art. 19.º-A; DSA art. 18.º, conforme o caso', trigger:'Conhecimento dos factos nas condições do diploma; encaminhar imediatamente para verificação humana. Zero horas é alerta operacional, não uma categoria jurídica universal.' },
  csam: { title:'Segurança infantil — CSAM confirmado', hours:0, law:'Google Play — normas de segurança infantil; DSA art. 18.º, quando aplicável', trigger:'Confirmação humana competente de CSAM. Encaminhar para a autoridade regional relevante ou NCMEC, conforme aplicabilidade; a suspeita qualificada de crime com ameaça à vida ou segurança exige comunicação imediata antes da confirmação. Zero horas é meta interna, não prazo imposto pela Google.' },
  dados: { title:'Violação de dados pessoais', hours:72, law:'RGPD, art. 33.º', trigger:'Momento de conhecimento da violação pelo responsável; avaliar risco de notificação, urgência, exceções e informação aos titulares.' },
} as const;
export type LegalIntakeKind = keyof typeof LEGAL_INTAKE;
export const LEGAL_INTAKE_KINDS = Object.keys(LEGAL_INTAKE) as LegalIntakeKind[];
export function legalIntakeDeadline(kind:LegalIntakeKind, trigger:number) { return trigger + LEGAL_INTAKE[kind].hours * HOUR; }
export const isChildSafetyIntake = (category:string|undefined) => category==='legal:csam';
export const isLegalIntake = (category:string|undefined) => category?.startsWith('legal:') === true;

/** O momento de receção usa UTC no formulário. Evita as horas locais repetidas/inexistentes na mudança horária. */
export function legalUtcMinute(value:string):number|undefined {
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))return;
  const at=Date.parse(value+'Z'); return Number.isFinite(at)&&new Date(at).toISOString().slice(0,16)===value?at:undefined;
}
