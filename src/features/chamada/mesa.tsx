// A mesa de sons das chamadas: um toque e toda a gente na sala ouve. Cada um pode desligá-la para si.
import { Volume2, VolumeX } from 'lucide-react';
import type { In } from '../../api/backend';
import { useDo } from '../../api/queries';
import { audio } from '../../lib/audio';
import { t } from '../../lib/i18n';
import { store } from '../../lib/store';
import { localState } from '../../lib/workspaceStorage';
import { Icon } from '../../ui/controls';
import './mesa.css';

export type Som = In<'soundRoom'>['sound'];
/** O desenho que sobe no ecrã e o nome de cada som. */
export const BOARD: Record<Som, [string, string]> = { sino: ['🔔', 'Sino'], galo: ['🐓', 'Galo'], guitarra: ['🎸', 'Guitarra'], bombo: ['🥁', 'Bombo'], palmas: ['👏', 'Palmas'], apito: ['📣', 'Apito'], eletrico: ['🚋', 'Elétrico'], foguete: ['🎆', 'Foguete'] };
const KEY = 'largo:mesa', place = () => (import.meta.env.VITE_REVIEW_PREFIX === '1' ? localState() : localStorage);
export const boardOn = store<boolean>((() => { try { return place().getItem(KEY) !== 'nao'; } catch { return true; } })());
const turn = (on: boolean) => { boardOn.set(on); try { place().setItem(KEY, on ? 'sim' : 'nao'); } catch { /* só nesta visita */ } };
/** Os sons fazem-se aqui, no aparelho de quem ouve. Só se descarregam quando alguém toca um. */
export function playBoard(k: string) { if (!boardOn.get() || !Object.hasOwn(BOARD, k) || typeof AudioContext === 'undefined') return; void import('./sons').then((m) => { const a = audio(); m.tocar(a, a.destination, k as Som); }, () => {}); }
export function Mesa({ room }: { room: string }) {
  const on = boardOn.use(), go = useDo('soundRoom');
  return <span className="ch-mesa"><span className="ch-mesa-topo"><b>{t('Tocar para todos')}</b><button type="button" aria-pressed={!on} onClick={() => turn(!on)}><Icon as={on ? Volume2 : VolumeX} size={16} />{on ? t('Não ouvir estes sons') : t('Voltar a ouvir')}</button></span><span role="group" aria-label={t('Sons')} className="ch-sons">{(Object.entries(BOARD) as [Som, [string, string]][]).map(([k, [e, name]]) => <button key={k} type="button" onClick={() => go.mutate({ id: room, sound: k })}><span aria-hidden>{e}</span>{t(name)}</button>)}</span></span>;
}
