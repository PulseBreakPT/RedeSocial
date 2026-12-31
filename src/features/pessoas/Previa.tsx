// O perfil tal como fica, antes de guardar: a capa com a frase, a cara, o que se diz e quem vê cada coisa.
import * as stylex from '@stylexjs/stylex';
import { Briefcase, Link2, Lock, MapPin, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import type { Me } from '../../../core/types';
import type { In } from '../../api/backend';
import { t } from '../../lib/i18n';
import { drawn } from '../../ui/floor';
import { Avatar, Icon, PAPERS } from '../../ui/controls';
import { Photo } from '../../ui/media';
import { Rich } from '../../ui/Rich';
import { coverStyle } from '../coverArt';
import { INK } from '../ink';
import './previa.css';

type Draft = In<'updateProfile'>; type Campo = 'cidade' | 'trabalho' | 'pronomes' | 'ligacoes';
/** Quem vê cada parte, conforme o que se escolheu em Privacidade. */
export const seenBy = (me: Pick<Me, 'settings'>, k: Campo) => { const v = me.settings?.campos?.[k] ?? 'todos'; return v === 'todos' ? undefined : v === 'ninguem' ? t('só tu') : t('só amigos'); };
export function Previa({ me, f, leave }: { me: Me; f: Draft; /** Fecha a janela, a perguntar primeiro se há coisas por guardar. */ leave: () => Promise<boolean> }) {
  const go = useNavigate(), tone = f.tone ?? 0, floor = f.floor ?? -1, links = (f.links ?? []).filter((l) => l.url.trim()), hooks = (f.hooks ?? []).filter((h) => h.a.trim());
  const bit = (k: Campo, icon: LucideIcon, what: ReactNode) => { const only = seenBy(me, k); return <li key={`${k}${String(what)}`}><Icon as={icon} size={18} /><span>{what}</span>{only && <small><Icon as={Lock} size={12} />{only}</small>}</li>; }, only = seenBy(me, 'pronomes');
  return <section className="ps-previa" style={INK} aria-label={t('Como fica')}>
    <div className="ps-pano">{f.cover ? <Photo id={f.cover} /> : <span {...stylex.props(PAPERS[tone])} data-mar="capa" style={coverStyle(floor, !!f.bio) ?? drawn(floor < 0 ? undefined : floor)} />}{f.bio && !f.cover && <p><Rich text={f.bio} /></p>}</div>
    <div className="ps-cara"><Avatar who={{ name: f.name || '?', tone, ...(f.photo && { photo: f.photo }) }} size={96} /><h3>{f.name || t('O nome fica aqui')}</h3><p>@{f.handle}{f.pronouns && <>, {f.pronouns}{only && <small> ({only})</small>}</>}</p></div>
    {f.bio && f.cover && <p className="ps-frase"><Rich text={f.bio} /></p>}
    {(!!f.work || !!f.city || links.length > 0) && <ul>{f.work && bit('trabalho', Briefcase, f.work)}{f.city && bit('cidade', MapPin, f.city)}{links.map((l) => bit('ligacoes', Link2, l.label.trim() || l.url.replace(/^https?:\/\/(www\.)?/, '')))}</ul>}
    {hooks.length > 0 && <dl>{hooks.map((h) => <div key={h.q}><dt>{t(h.q)}</dt><dd>{h.a}</dd></div>)}</dl>}
    <button type="button" onClick={async () => { if (await leave()) void go('/definicoes/privacidade'); }}><Icon as={Lock} size={16} />{t('Escolher quem vê cada coisa')}</button>
  </section>;
}
