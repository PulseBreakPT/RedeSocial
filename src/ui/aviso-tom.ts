// O que um aviso quer dizer, pelo que diz. Dá-lhe o desenho e a cor certos sem quem o escreve ter de o explicar.
import { fold } from '../../core/text';

export type Tom = 'erro' | 'guardado' | 'copiado' | 'enviado' | 'tirado' | 'marcado' | 'tempo' | 'gente' | 'feito' | 'nota';
/** Da primeira à última: um «não foi possível guardar» é um erro, e não uma coisa guardada. */
const LER: [Tom, RegExp][] = [
  ['erro', /\b(nao (foi possivel|deu|da para|conseguimos|se conseguiu|chegou|saiu|ha rede|tens|podes|existe)|falhou|erro|sem rede|tenta (outra vez|de novo)|ja la vai|ja passou|demasiad[oa]s?|invalid[oa])\b/],
  ['tempo', /\b(fica para depois|lembrar-te|lembramos-te|avisamos-te|agendad[oa]|daqui a|durante uma semana)\b/],
  ['tirado', /\b(apagad[oa]s?|tirad[oa]s?|retirad[oa]s?|removid[oa]s?|arquivad[oa]s?|escondid[oa]s?|desmarcad[oa]s?|desfeit[oa]|bloquead[oa])\b/],
  ['copiado', /\bcopiad[oa]s?\b/], ['enviado', /\b(enviad[oa]s?|partilhad[oa]s?|publicad[oa]s?|a caminho)\b/],
  ['marcado', /\b(encontro|chamada|marcad[oa]s?|calendario)\b/], ['guardado', /\bguardad[oa]s?\b/],
  ['gente', /\b(amig[oa]s?|convite|convidad[oa]s?|segues|comunidade)\b/], ['feito', /\b(feito|pronto|mudad[oa]|atualizad[oa]|confirmad[oa]|juntad[oa]|criad[oa]|ligad[oa])\b/],
];
export const tomDoAviso = (text: string): Tom => { const f = fold(text); return LER.find(([, r]) => r.test(f))?.[0] ?? 'nota'; };
