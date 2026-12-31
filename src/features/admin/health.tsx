// Se quem chega encontra pessoas e volta, e se o Início mostra o que interessa. Só somas: nunca se vê quem viu o quê.
import { useGet } from '../../api/queries';
import { t } from '../../lib/i18n';
import { plural } from '../../lib/util';
import { Stack, Text } from '../../ui/kit';
import { Failed } from '../PostList';
import { Facts, Panel } from './kit';

/** Nada se diz enquanto forem menos de dez pessoas. */
export function Bonds() {
  const { data: d, error } = useGet('getRetention'); if (error) return <Failed error={error} />; if (!d) return null; const pc = (k: { of: number | null; pc: number | null }) => (k.pc === null || k.of === null ? ['—', t('ainda são poucas pessoas')] : [`${k.pc}%`, t('de {n}', { n: plural(k.of, 'pessoa', 'pessoas') })]) as [string, string];
  return <Panel title={t('Quem volta e porquê')}><Stack gap={12}>
    <Facts list={[...d.back.map((k) => [k.days === 1 ? t('Voltaram no dia seguinte') : t('Voltaram {n} dias depois', { n: k.days }), ...pc(k)] as const), [t('Fizeram a primeira amizade'), ...pc(d.friend)] as const, [t('Tiveram resposta à primeira publicação'), ...pc(d.reply)] as const, ...([['Conversas vivas', d.chats], ['Comunidades vivas', d.groups], ['Amizades que se falam', d.bonds]] as const).map(([name, k]) => [t(name), k.n===null?'—':String(k.n), k.of===null?t('ainda são poucas pessoas'):t('de {n}', { n: k.of })] as const)]} />
    <Text kind="small">{t('Conta quem entrou nos últimos seis meses, e o que esteve vivo nos últimos 30 dias. Não se vê quem são, as contas apagadas não entram e nada disto muda o que cada um vê.')}</Text></Stack></Panel>;
}
export function Health() {
  const { data: d, error } = useGet('getFeedHealth'); if (error) return <Failed error={error} />; if (!d) return null; const w = d.weights;
  return <Panel title={t('O que o Início mostra')} sub={t('Últimas duas semanas')}><Stack>{d.enough && d.acted!==null && d.hidden!==null && d.fresh!==null ? <><Text>{t('{n}% das publicações vistas tiveram uma reação ou um comentário de quem as viu.', { n: d.acted })}</Text><Text>{t('{n}% foram escondidas.', { n: d.hidden })}</Text><Text>{t('{n}% eram de pessoas que quem viu ainda não seguia.', { n: d.fresh })}</Text><Text>{d.top===null?t('Ainda não há amostra suficiente para avaliar a concentração.'):t('Em média, {n}% do que cada pessoa vê vem da mesma conta.', { n: d.top })}</Text></> : <Text>{t('Ainda não há dados que cheguem para tirar conclusões.')}</Text>}
    {d.enough&&d.seen!==null&&d.people!==null&&<Text kind="muted">{t('{seen} vistas de {people} pessoas. São totais agregados.', { seen: d.seen, people: d.people })}</Text>}
    <Text kind="muted">{t('Pesos: pessoa {a}, assunto {b}, tempo {c}, conversa {d}, descoberta {e}.', { a: w.pessoa, b: w.assunto, c: w.tempo, d: w.conversa, e: w.descoberta })}</Text></Stack></Panel>;
}
