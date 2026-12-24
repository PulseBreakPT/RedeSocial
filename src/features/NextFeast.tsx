// As próximas festas do calendário português, cada uma a um toque de se combinar.
import { feast } from '../../core/feasts';
import { locale, t } from '../lib/i18n';
import { Button } from '../ui/controls';
import { Row } from '../ui/kit';
import { inDays } from './birthdays';
import { openPlan } from './gather';
import { SideCard } from './people';

/** O nome da festa e o que se costuma combinar para ela. Os santos festejam-se de véspera. */
const NAMES = {
  fixed: { '1-6': 'Reis|Jantar de Reis', '2-14': 'São Valentim|Jantar de São Valentim', '3-19': 'Dia do Pai|Almoço do Dia do Pai', '4-25': '25 de Abril|Almoço do 25 de Abril', '5-1': '1.º de Maio|Piquenique do 1.º de Maio', '6-10': 'Dia de Portugal|Almoço do Dia de Portugal', '6-13': 'Santo António|Sardinhada de Santo António', '6-24': 'São João|Noite de São João', '6-29': 'São Pedro|Noite de São Pedro', '8-15': '15 de Agosto|Almoço de 15 de Agosto', '11-1': 'Pão por Deus|Lanche de Pão por Deus', '11-11': 'São Martinho|Magusto', '12-24': 'Consoada|Consoada', '12-25': 'Natal|Almoço de Natal', '12-31': 'Passagem de ano|Passagem de ano' } as Record<string, string>,
  moving: { [-47]: 'Carnaval|Baile de Carnaval', 0: 'Páscoa|Almoço de Páscoa', 39: 'Dia da Espiga|Passeio da Espiga' } as Record<number, string>, mother: 'Dia da Mãe|Almoço do Dia da Mãe',
}, SAINTS = ['6-13', '6-24', '6-29'];
export function upcoming(now = new Date(), n = 3) {
  const out: { name: string; plan: string; at: number; days: number; party: number }[] = [];
  for (let k = 0; k < 200 && out.length < n; k++) { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, 12), hit = feast(d.getFullYear(), d.getMonth() + 1, d.getDate(), NAMES); if (!hit) continue; const [name, plan] = hit.split('|') as [string, string], eve = SAINTS.includes(`${d.getMonth() + 1}-${d.getDate()}`) && k > 0; out.push({ name, plan, at: +d, days: k, party: eve ? +d - 864e5 : +d }); }
  return out;
}
export const NextFeast = () => <SideCard title={t('As próximas festas')}><ul>{upcoming().map((f) => <Row key={f.name} flat title={t(f.name)} sub={`${new Date(f.at).toLocaleDateString(locale, { day: 'numeric', month: 'long' })} · ${inDays(f.days)}`}><Button small onClick={() => openPlan({ what: t(f.plan), date: f.party })}>{t('Combinar')}</Button></Row>)}</ul></SideCard>;
