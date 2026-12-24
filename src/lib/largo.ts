// O que faz do sítio um largo e não uma página: como se cumprimenta quem chega e a luz que lá está a esta hora.
/** Dias em que toda a gente se cumprimenta de outra maneira. */
const DAYS: Record<string, string> = { '1-1': 'Bom ano', '1-6': 'Bons Reis', '4-25': 'Bom 25 de Abril', '6-10': 'Bom Dia de Portugal', '6-13': 'Bom Santo António', '6-24': 'Bom São João', '6-29': 'Bom São Pedro', '11-11': 'Bom São Martinho', '12-24': 'Boa Consoada', '12-25': 'Feliz Natal', '12-31': 'Boas entradas' };
export function greeting(d: Date) { const h = d.getHours(); return DAYS[`${d.getMonth() + 1}-${d.getDate()}`] ?? (h < 6 || h >= 20 ? 'Boa noite' : h < 12 ? 'Bom dia' : 'Boa tarde'); }

/** Horas a que o sol nasce e se põe em Lisboa, a uns minutos de erro. A hora de verão soma-se à parte, porque chega de repente. */
export function sun(d: Date) {
  const year = d.getFullYear(), day = (Date.UTC(year, d.getMonth(), d.getDate()) - Date.UTC(year, 0, 1)) / 864e5, k = Math.cos((2 * Math.PI * (day - 171)) / 365), summer = (new Date(year, 0, 1).getTimezoneOffset() - d.getTimezoneOffset()) / 60;
  // Meio-dia solar: Lisboa fica a oeste do fuso, e a Terra adianta-se e atrasa-se ao longo do ano.
  const b = (2 * Math.PI * (day - 80)) / 365, noon = 12.61 + summer - (9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)) / 60, half = 6.08 + 1.36 * k;
  return [noon - half, noon + half] as const;
}
export function light(d: Date) {
  const [rise, set] = sun(d), h = d.getHours() + d.getMinutes() / 60;
  return h > rise - 0.6 && h < rise + 1.2 ? 'aurora' : h > set - 1.2 && h < set + 0.8 ? 'poente' : h > rise && h < set ? 'dia' : 'noite';
}
const GLOW = { aurora: '#ffb9a3', dia: '#ffffff', poente: '#ffb765', noite: '#9fb2ff' };
/** Acerta a luz da moldura pela hora de quem está a ver. */
export const shine = () => document.body.style.setProperty('--ceu', GLOW[light(new Date())]);
