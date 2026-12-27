// Com quem falar quando custa. Só mostra contactos: o que a pessoa escreveu não sai daqui nem fica guardado por isto.
import * as stylex from '@stylexjs/stylex';
import { Phone, ShieldCheck } from 'lucide-react';
import { worry, type Worry } from '../../core/palavras';
import { useDo, useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { bp, c } from '../theme/tokens.stylex';
import { Button, GoButton, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Line, Stack, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';

const s = stylex.create({
  list: { display: 'grid', gap: 8, gridTemplateColumns: { default: 'repeat(3, minmax(0, 1fr))', [bp.phone]: 'minmax(0, 1fr)' } },
  two: { gridTemplateColumns: { default: 'repeat(2, minmax(0, 1fr))', [bp.phone]: 'minmax(0, 1fr)' } }, steps: { display: 'grid', gap: 12, margin: 0, paddingInlineStart: 24, listStyle: 'decimal' },
  line: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', gap: 12, height: '100%', minHeight: 64, paddingBlock: 12, paddingInline: 16, borderRadius: 16, backgroundColor: { default: c.inset, ':hover': c.hover }, color: c.ink },
  number: { display: 'block', fontSize: 20, fontWeight: 700, lineHeight: 1.2, letterSpacing: '-.02em' }, about: { display: 'block', marginTop: 4, fontSize: 13, lineHeight: 1.4, color: c.muted }, icon: { display: 'grid', color: c.link },
});
type Dial = [string, string, string]; const NOW: Dial = ['112', '112', 'Se há perigo agora mesmo.'];
const YOUNG: Dial = ['116 111', '116111', 'SOS Criança, para crianças e jovens. Gratuita.'], ANYONE: Dial = ['116 006', '116006', 'APAV, para qualquer idade. Gratuita, nos dias úteis das 8h às 23h.'], ONLINE: Dial = ['800 21 90 90', '800219090', 'Linha Internet Segura, se for na Internet. Gratuita.'];
const LINES: Record<Worry, Dial[]> = {
  vida: [NOW, ['1411', '1411', 'Prevenção do suicídio. Gratuita, a qualquer hora, em Portugal.'], ['808 24 24 24', '808242424', 'SNS 24, com apoio psicológico.']],
  casa: [['800 202 148', '800202148', 'Violência doméstica. Gratuita, a qualquer hora. Também por SMS, para o 3060.'], NOW, ['116 006', '116006', 'APAV, apoio à vítima. Gratuita, nos dias úteis das 8h às 23h.']],
  bullying: [ANYONE, ONLINE, YOUNG, NOW],
};
const HEAD: Record<Worry, [string, string]> = {
  vida: ['Não tens de passar por isto sem companhia', 'Se está a ser difícil, fala com alguém. Do outro lado há uma pessoa que te ouve, sem julgar.'],
  casa: ['Ninguém tem de viver com medo', 'A culpa não é tua. Quem atende explica-te o que podes fazer e ajuda-te a ficar em segurança.'],
  bullying: ['Ninguém tem o direito de te tratar assim', 'A culpa não é tua, e não tens de resolver isto sem ajuda.'],
};
const STEPS: [string, string][] = [['Guarda provas.', 'Faz capturas de ecrã com o nome e a data, antes de bloquear.'], ['Não respondas à letra.', 'Quem faz isto está à espera de uma reação.'], ['Conta a alguém em quem confies.', 'Em casa, na escola ou no trabalho. Mostra o que guardaste.']];
const DOORS = ['mensagens', 'comentarios', 'mencoes', 'convites'] as const;
/** Fecha a porta a quem não é amigo, de uma vez. Só aperta o que está aberto a toda a gente: nunca abre nada. */
function Shield() {
  const { data: me } = useGet('getMe'), set = useDo('updateSettings', { also: ['posts'] }), open = me ? DOORS.filter((k) => me.settings[k] === 'todos') : [], to = (v: 'todos' | 'amigos') => Object.fromEntries(open.map((k) => [k, v]));
  if (!me) return null; if (!open.length) return <Text kind="muted">{t('Aqui no Lusorae, já só os teus amigos te escrevem e comentam o que publicas.')}</Text>;
  return <Button icon={ShieldCheck} disabled={set.isPending} onClick={() => { const back = to('todos'); set.mutate(to('amigos'), { onSuccess: () => toast(t('Já está. Só os teus amigos te escrevem, comentam e marcam.'), { action: { label: t('Voltar atrás'), run: () => set.mutate(back) } }) }); }}>{t('Só amigos me escrevem e comentam')}</Button>;
}
export const TITLE = (kind: Worry) => t(HEAD[kind][0]);
export function Care({ kind, onLeave }: { kind: Worry; onLeave?: () => void }) {
  const { data: me } = useGet('getMe'), l = LINES[kind], dials = kind === 'bullying' && me?.minor ? [YOUNG, ONLINE, ANYONE, NOW] : l;
  return <Stack gap={16}><Text>{t(HEAD[kind][1])}</Text>{kind === 'vida' && <><Text kind="small">{t('Estes contactos são de Portugal. Se estiveres noutro país e houver perigo imediato, contacta os serviços de emergência locais. Não esperes por uma resposta da rede social.')}</Text>{me?.minor && <Text kind="small">{t('Podes falar com um adulto seguro em quem confies. A linha 1411 também atende menores; os profissionais explicam as condições do consentimento para os cuidados.')}</Text>}</>}<ul {...stylex.props(s.list, l.length > 3 && s.two)}>{dials.map(([n, tel, about]) => <li key={n}><a href={`tel:${tel}`} {...stylex.props(s.line)}><span><strong {...stylex.props(s.number)}>{n}</strong><span {...stylex.props(s.about)}>{t(about)}</span></span><span {...stylex.props(s.icon)}><Icon as={Phone} size={20} /></span></a></li>)}</ul>
    {kind === 'bullying' && <><Text kind="strong">{t('O que podes fazer já')}</Text><ol {...stylex.props(s.steps)}>{STEPS.map(([a, b]) => <li key={a}><Text as="span"><strong>{t(a)}</strong> {t(b)}</Text></li>)}</ol><Line gap={8} wrap><Shield /><span onClick={onLeave}><GoButton to="/ajuda#bullying">{t('Ver mais conselhos')}</GoButton></span></Line></>}
  </Stack>;
}
export const openCare = (kind: Worry, then: () => void = () => {}) => show((close) => { const end = () => { close(); then(); }; return <Dialog title={TITLE(kind)} onClose={end} foot={<Button onClick={end}>{t('Fechar')}</Button>}><Care kind={kind} onLeave={end} /></Dialog>; });
const offered = new Set<Worry>();
/** Depois de escrever algo que preocupa, mostra logo com quem falar. Uma vez por visita, só a quem escreveu. O que houver para dizer a seguir espera que se feche. */
export const offerCare = (text: string, then: () => void = () => {}) => { const kind = worry(text); if (!kind || offered.has(kind)) return then(); offered.add(kind); openCare(kind, then); };
