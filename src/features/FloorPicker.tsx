import { Swatches } from '../ui/Swatches';
import { coverStyle } from './coverArt';
import { CoverGallery } from './CoverGallery';
import { Camera, ImagePlus, Trash2 } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { t } from '../lib/i18n';
import { Avatar, IconButton, PAPERS } from '../ui/controls';
import { floor as lay, FLOOR_NAMES } from '../ui/floor';
import { Menu } from '../ui/kit';
import { Photo } from '../ui/media';
import { INK } from './ink';
import './molde.css';
import '../ui/canto.css';

type Look = { tone?: number; floor?: number; photo?: string; cover?: string };
/** A ficha tal como os outros a vão ver. É nela que se troca a fotografia, a capa, a cor e o chão. */
export function Mold({ name, line, tone = 0, floor = -1, photo, cover, square, busy, onPick, onChange }: { name: string; line?: string | undefined; tone?: number | undefined; floor?: number | undefined; photo?: string | undefined; cover?: string | undefined; /** Uma comunidade: a imagem é um quadrado. */ square?: boolean; busy: boolean; onPick: (what: 'photo' | 'cover') => void; onChange: (x: Look) => void }) {
  const paper = stylex.props(PAPERS[tone] ?? PAPERS[0]).className ?? '';
  const change = (what: 'photo' | 'cover', add: string, swap: string, drop: string, has: boolean) => has ? <Menu label={swap} icon={Camera} items={[{ label: swap, icon: ImagePlus, run: () => onPick(what) }, { label: drop, icon: Trash2, danger: true, run: () => onChange({ [what]: '' }) }]} /> : <IconButton label={add} icon={Camera} disabled={busy} onClick={() => onPick(what)} />;
  return <section className="x-molde" style={INK} aria-label={t('Como vai ficar')}>
    <div className={cover ? undefined : paper} {...(!cover && { 'data-mar': 'capa', 'data-desenho': floor < 0 ? undefined : '' })} style={cover ? undefined : coverStyle(floor, false, true) ?? (floor < 0 ? undefined : lay(floor, 1.4))}>{cover && <Photo id={cover} />}{change('cover', t('Juntar capa'), t('Trocar capa'), t('Tirar capa'), !!cover)}</div>
    <div><span data-quadrado={square || undefined}><Avatar who={{ name: name || '?', tone, ...(photo && { photo }) }} size={96} square={!!square} px={36} gap={4} seal={change('photo', t('Juntar fotografia'), t('Trocar fotografia'), t('Tirar fotografia'), !!photo)} /></span><p><b>{name || t('O nome fica aqui')}</b>{line && <small>{line}</small>}</p></div>
    {(!photo || !cover) && <Swatches label={t('Cor')} soft value={tone} onChange={(n) => onChange({ tone: n })} />}
    {!cover && <div role="group" className="x-chaos" aria-label={t('Desenho da capa')}>{FLOOR_NAMES.map((k, i) => <button key={k} type="button" aria-label={t(k)} data-dica={t(k)} aria-pressed={i === floor} onClick={() => onChange({ floor: i })}><span data-mar="pedra" data-desenho="" className={paper} style={{ ...lay(i, 0.4), '--mar': 0.3 } as never} /></button>)}</div>}
    {!cover && <CoverGallery floor={floor} busy={busy} choose={(value) => onChange({ floor: value })} />}
  </section>;
}
