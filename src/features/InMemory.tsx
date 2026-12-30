// O que se lê no perfil de quem morreu: uma frase calma e a mensagem de quem ficou com a conta.
import * as stylex from '@stylexjs/stylex';
import { Flower2, PenLine } from 'lucide-react';
import type { ProfileView as Profile } from '../../core/profileView';
import { useDo } from '../api/queries';
import { t } from '../lib/i18n';
import { bp, c, font } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Button, Card, Icon } from '../ui/controls';
import { Text } from '../ui/kit';

const s = stylex.create({
  box: { display: 'grid', justifyItems: 'center', gap: 12, marginInline: { default: 24, [bp.phone]: 16 }, marginBlock: 18, padding: { default: 34, [bp.phone]: 24 }, borderRadius: 24, backgroundColor: c.inset, textAlign: 'center' }, icon: { display: 'grid', placeItems: 'center', width: 52, height: 52, borderRadius: 'var(--vez)', cornerShape: 'bevel', backgroundColor: c.paper, color: c.second },
  name: { fontFamily: font.big, fontSize: { default: 31, [bp.phone]: 20 }, fontWeight: 700, letterSpacing: '-.04em', lineHeight: 1.2, textWrap: 'balance' }, say: { maxWidth: 520, fontSize: 16, lineHeight: 1.6, whiteSpace: 'pre-line', textWrap: 'pretty' },
});
export function InMemory({ who }: { who: Profile }) {
  const set = useDo('setTribute', { ok: t('Guardado.') }), write = async () => { const text = await ask({ title: t('Mensagem no perfil de {name}', { name: who.name }), text: t('Fica no topo, assinada por ti. Vazia, deixa de aparecer.'), field: { label: t('Mensagem'), value: who.tribute?.text ?? '', long: true, max: 400 }, yes: t('Guardar') }); if (text !== false) set.mutate({ who: who.id, text }); };
  return <Card><div {...stylex.props(s.box)}><span {...stylex.props(s.icon)}><Icon as={Flower2} size={26} /></span><h2 {...stylex.props(s.name)}>{t('Em memória de {name}', { name: who.name })}</h2>{who.tribute ? <><p {...stylex.props(s.say)}>{who.tribute.text}</p>{who.tribute.by && <Text kind="muted">{who.tribute.by.name}</Text>}</> : <Text kind="muted">{t('O que partilhou continua aqui, para quem quiser voltar.')}</Text>}{who.keeper && <Button small icon={PenLine} onClick={() => void write()}>{who.tribute ? t('Mudar a mensagem') : t('Escrever uma mensagem')}</Button>}</div></Card>;
}
