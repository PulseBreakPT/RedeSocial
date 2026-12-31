// O convite para publicar, no cimo das páginas. O que serve para escrever só chega quando se carrega nele.
import * as stylex from '@stylexjs/stylex';
import { ChartNoAxesColumn, Clapperboard, Coffee, ImagePlus } from 'lucide-react';
import { useMe } from '../api/queries';
import { openComposer, type ComposerStart } from '../layout/composer-state';
import { t } from '../lib/i18n';
import { firstName } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { Avatar, Card, IconButton } from '../ui/controls';

const s = stylex.create({
  invite: { display: 'flex', alignItems: 'center', gap: '0 12px', marginTop: { default: 14, [bp.phone]: 0 }, marginBottom: { default: 8, [bp.phone]: 0 }, marginInline: { default: 24, [bp.phone]: 0 }, paddingBlock: { default: 12, [bp.phone]: 10 }, paddingInline: { default: 14, [bp.phone]: 16 }, borderStyle: 'solid', borderColor: c.edge, borderImageSource: 'none', borderWidth: { default: 1, [bp.phone]: 0 }, borderTopWidth: { default: 1, ':first-child': 1, [bp.phone]: { default: 0, ':first-child': 0 } }, borderBottomWidth: { default: 1, [bp.phone]: 8 }, borderBottomColor: { default: c.edge, [bp.phone]: c.hover }, borderRadius: { default: 16, [bp.phone]: 0 } },
  // O convite é já o princípio da frase, no corpo em que ela vai sair.
  ask: { flexGrow: 1, flexBasis: 0, minWidth: 0, minHeight: 44, paddingInline: 16, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'left', fontSize: 16, fontWeight: 500, color: { default: c.muted, ':hover': c.ink }, backgroundColor: { default: c.inset, ':hover': c.hover }, transitionProperty: 'color', transitionDuration: '220ms', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2, borderRadius: 99 }, wide: { display: { default: 'grid', [bp.phone]: 'none' } }, roomy: { display: { default: 'grid', '@media (max-width: 350px)': 'none' } }, quick: { display: 'flex', marginRight: { default: 0, [bp.phone]: -10 } },
});
export function ComposerInvite({ group, prompt, onStart }: { group?: { id: string; name: string }; prompt?: string; /** Quando falta escolher onde se publica, antes de abrir a caixa. */ onStart?: (start: ComposerStart) => void }) {
  const me = useMe(), open = onStart ?? ((start: ComposerStart) => openComposer(start, group ? { group } : {}));
  return (
    <Card data-nova="" label={t('Criar publicação')} style={s.invite}>
      <Avatar who={me} size={40} /><button type="button" onClick={() => open('texto')} {...stylex.props(s.ask)}>{prompt ?? t('Conta lá, {name}…', { name: firstName(me.name) })}</button>
      <span data-atalhos {...stylex.props(s.quick)}>
        <IconButton label={t('Foto ou vídeo')} icon={ImagePlus} onClick={() => open('foto')} />
        {!group && !onStart && <IconButton label={t('Combinar alguma coisa')} icon={Coffee} style={s.roomy} onClick={() => void import('./Plan').then((m) => m.openPlan())} />}
        <IconButton label={t('Vídeo curto')} icon={Clapperboard} style={s.wide} onClick={() => open('frases')} />
        <IconButton label={t('Sondagem')} icon={ChartNoAxesColumn} style={s.wide} onClick={() => open('sondagem')} />
      </span>
    </Card>
  );
}
