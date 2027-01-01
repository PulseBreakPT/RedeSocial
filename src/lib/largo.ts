// O que faz do sítio um largo e não uma página: como se cumprimenta quem chega e a luz que lá está a esta hora.
import { feast } from '../../core/feasts';

/** Dias em que toda a gente se cumprimenta de outra maneira. Os dias de alguém (do pai, da mulher…) dizem-se sem dar por certo que são de quem lê. */
const FEASTS = {
  fixed: {
    '1-1': 'Bom ano', '1-6': 'Bons Reis', '2-14': 'Bom São Valentim', '3-8': 'Hoje é Dia da Mulher', '3-19': 'Hoje é Dia do Pai', '4-25': 'Bom 25 de Abril', '5-1': 'Bom 1.º de Maio', '6-1': 'Bom Dia da Criança', '6-10': 'Bom Dia de Portugal', '6-13': 'Bom Santo António', '6-24': 'Bom São João', '6-29': 'Bom São Pedro',
    '7-26': 'Hoje é Dia dos Avós', '8-15': 'Bom 15 de Agosto', '10-5': 'Viva a República', '10-31': 'Bom Dia das Bruxas', '11-1': 'Bom Pão por Deus', '11-11': 'Bom São Martinho', '12-1': 'Bom 1.º de Dezembro', '12-8': 'Bom feriado', '12-24': 'Boa Consoada', '12-25': 'Feliz Natal', '12-31': 'Boas entradas',
  } as Record<string, string>,
  // De sábado gordo ao Entrudo, da Sexta-feira Santa à segunda-feira de Páscoa, Dia da Espiga e Corpo de Deus.
  moving: { [-50]: 'Bom Carnaval', [-49]: 'Bom Carnaval', [-48]: 'Bom Carnaval', [-47]: 'Bom Carnaval', [-2]: 'Boa Páscoa', [-1]: 'Boa Páscoa', 0: 'Feliz Páscoa', 1: 'Boa Páscoa', 39: 'Bom Dia da Espiga', 60: 'Bom feriado' } as Record<number, string>,
  mother: 'Hoje é Dia da Mãe',
};
/** Os santos populares festejam-se de véspera: a partir das 18h já é a noite deles. */
const EVES: Record<string, string> = { '6-12': '6-13', '6-23': '6-24', '6-28': '6-29' };
/** O cumprimento da festa de hoje, se houver. */
export function festive(d: Date) { const m = d.getMonth() + 1, day = d.getDate(), eve = d.getHours() >= 18 && EVES[`${m}-${day}`]; return (eve && FEASTS.fixed[eve]) || feast(d.getFullYear(), m, day, FEASTS); }
export function greeting(d: Date) { const h = d.getHours(); return festive(d) ?? (h < 6 || h >= 20 ? 'Boa noite' : h < 12 ? 'Bom dia' : 'Boa tarde'); }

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
/** Acerta a luz da moldura pela hora de quem está a ver: `data-hora` escolhe a cor do cimo (theme/global.css). */
export function shine() { const now = light(new Date()); document.body.style.setProperty('--ceu', GLOW[now]); document.documentElement.dataset.hora = now; }
