// Com quem falar quando custa. Só mostra contactos: o que a pessoa escreveu não sai daqui nem fica guardado por isto.
import * as stylex from '@stylexjs/stylex';
import { Phone } from 'lucide-react';
import { worry, type Worry } from '../../core/palavras';
import { t } from '../lib/i18n';
import { bp, c } from '../theme/tokens.stylex';
import { Button, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Stack, Text } from '../ui/kit';
import { show } from '../ui/modal';

const s = stylex.create({
  list: { display: 'grid', gap: 8, gridTemplateColumns: { default: 'repeat(3, minmax(0, 1fr))', [bp.phone]: 'minmax(0, 1fr)' } },
  line: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', gap: 12, minHeight: 64, paddingBlock: 12, paddingInline: 16, borderRadius: 16, backgroundColor: { default: c.inset, ':hover': c.hover }, color: c.ink },
  number: { display: 'block', fontSize: 20, fontWeight: 700, lineHeight: 1.2, letterSpacing: '-.02em' }, about: { display: 'block', marginTop: 4, fontSize: 13, lineHeight: 1.4, color: c.muted }, icon: { display: 'grid', color: c.link },
});
type Line = [string, string, string]; const NOW: Line = ['112', '112', 'Se há perigo agora mesmo.'];
const LINES: Record<Worry, Line[]> = {
  vida: [['1411', '1411', 'Prevenção do suicídio e apoio psicológico. Gratuita, a qualquer hora.'], NOW, ['808 24 24 24', '808242424', 'SNS 24, com apoio psicológico.']],
  casa: [['800 202 148', '800202148', 'Violência doméstica. Gratuita, a qualquer hora. Também por SMS, para o 3060.'], NOW, ['116 006', '116006', 'APAV, apoio à vítima. Gratuita.']],
};
export const TITLE = (kind: Worry) => (kind === 'casa' ? t('Ninguém tem de viver com medo') : t('Não tens de passar por isto sem companhia'));
export const Care = ({ kind }: { kind: Worry }) => <Stack gap={16}><Text>{kind === 'casa' ? t('A culpa não é tua. Quem atende explica-te o que podes fazer e ajuda-te a ficar em segurança.') : t('Se está a ser difícil, fala com alguém. Do outro lado há uma pessoa que te ouve, sem julgar.')}</Text><ul {...stylex.props(s.list)}>{LINES[kind].map(([n, tel, about]) => <li key={n}><a href={`tel:${tel}`} {...stylex.props(s.line)}><span><strong {...stylex.props(s.number)}>{n}</strong><span {...stylex.props(s.about)}>{t(about)}</span></span><span {...stylex.props(s.icon)}><Icon as={Phone} size={20} /></span></a></li>)}</ul></Stack>;
const offered = new Set<Worry>();
/** Depois de escrever algo que preocupa, mostra logo com quem falar. Uma vez por visita, só a quem escreveu. O que houver para dizer a seguir espera que se feche. */
export const offerCare = (text: string, then: () => void = () => {}) => { const kind = worry(text); if (!kind || offered.has(kind)) return then(); offered.add(kind); show((close) => { const end = () => { close(); then(); }; return <Dialog title={TITLE(kind)} onClose={end} foot={<Button onClick={end}>{t('Fechar')}</Button>}><Care kind={kind} /></Dialog>; }); };
