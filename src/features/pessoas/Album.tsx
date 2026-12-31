// Um álbum que apetece abrir: a capa, quem já lá pôs fotografias e quem falta, os dias em que foram juntas e as legendas.
import { ArrowLeft, Check, HeartHandshake, Plus } from 'lucide-react';
import { useState, type CSSProperties, type ReactNode } from 'react';
import type { MediaUse, Person } from '../../../core/types';
import type { Out } from '../../api/backend';
import { locale, t } from '../../lib/i18n';
import { dayLabel, firstName, plural, sameDay } from '../../lib/util';
import { ask } from '../../ui/ask';
import { Avatar, Button, Go, Icon, PAPERS } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Faces } from '../../ui/Faces';
import { Sr, Text } from '../../ui/kit';
import { openPhotos, Photo, Still } from '../../ui/media';
import { show } from '../../ui/modal';
import * as stylex from '@stylexjs/stylex';
import { INK } from '../ink';
import { useSay } from '../montra/gente';
import './album.css';

type Shot = { media: MediaUse; by: Person; at: number };
type One = Out<'getAlbum'>;
/** «Amélia, Inês e mais 2», sempre a acabar bem. */
const names = (l: Person[], of = 3) => new Intl.ListFormat(locale, { type: 'conjunction' }).format([...[...l].sort((a, b) => Number(b.friendship === 'eu') - Number(a.friendship === 'eu')).slice(0, of).map((p) => (p.friendship === 'eu' ? t('Tu') : firstName(p.name))), ...(l.length > of ? [t('mais {n}', { n: l.length - of })] : [])]);
/** O que se lê por baixo da fotografia aberta: a legenda, de quem é e de quando. */
export const caption = (p: Shot) => { const said = p.media.alt?.trim(), by = t('{name}, {when}', { name: p.by.friendship === 'eu' ? t('Tu') : firstName(p.by.name), when: dayLabel(p.at).toLowerCase() }); return said ? `${said}${/[.!?…]$/.test(said) ? '' : '.'} ${by}` : by; };

/** A capa do álbum, com o nome por cima. Sem fotografias, ficam as caras de quem lá vai pôr alguma. */
export function Capa({ a, tone, action }: { a: One; tone: number; action: ReactNode }) {
  const crew = [a.owner, ...a.with], front = a.cover[0];
  return <header className="ps-capa" data-vazia={front ? undefined : ''} style={INK}>
    <span className="ps-fundo">{front ? <Photo id={front} lazy={false} /> : <span {...stylex.props(PAPERS[tone % 6])} data-mar="capa" />}</span>
    <div className="ps-topo"><Go to="/memorias?ver=albuns" aria-label={t('Todos os álbuns')} data-dica={t('Todos os álbuns')}><Icon as={ArrowLeft} size={20} /></Go>{action}</div>
    <div className="ps-nome"><h2>{a.name}</h2><p>{[a.group?.name, a.count ? plural(a.count, 'fotografia', 'fotografias') : undefined, a.count ? t('a última {when}', { when: dayLabel(a.last).toLowerCase() }) : undefined].filter(Boolean).join(', ')}</p>{!a.group && <span><Faces who={crew.slice(0, 5)} of={crew.length} size={32} />{crew.length > 1 ? names(crew) : t('Para já, só tu')}</span>}</div>
  </header>;
}

/** Quem já juntou e quantas. Tocar numa cara mostra só as dessa pessoa. */
export function Maos({ photos, by, set }: { photos: Shot[]; by: string; set: (id: string) => void }) {
  const hands = [...new Map(photos.map((p) => [p.by.id, p.by])).values()]; if (hands.length < 2) return null;
  return <div className="ps-maos" role="group" aria-label={t('De quem')} data-fluxo=""><button type="button" aria-pressed={by === 'todos'} onClick={() => set('todos')}><Faces who={hands.slice(0, 2)} size={24} />{t('Todos')}<small>{photos.length}</small></button>{hands.map((p) => <button key={p.id} type="button" aria-pressed={by === p.id} onClick={() => set(by === p.id ? 'todos' : p.id)}><Avatar who={p} size={24} />{p.friendship === 'eu' ? t('Tu') : firstName(p.name)}<small>{photos.filter((k) => k.by.id === p.id).length}</small></button>)}</div>;
}

/** Amigos que ainda não puseram nenhuma. Pede-se por mensagem, e quem a manda é a pessoa. */
export function Faltam({ a }: { a: One }) {
  const say = useSay(), late = a.group || !a.photos.length ? [] : [a.owner, ...a.with].filter((p) => p.friendship === 'amigo' && !a.photos.some((k) => k.by.id === p.id)).slice(0, 6);
  return late.length > 0 && <div className="ps-faltam"><p><b>{late.length === 1 ? t('Falta ver as de {name}', { name: firstName(late[0]!.name) }) : t('Ainda há quem não juntou nenhuma')}</b><small>{t('Pede-lhe as que tem. A mensagem fica escrita e só segue se quiseres.')}</small></p><div>{late.map((p) => <button key={p.id} type="button" onClick={() => void say(p.id, t('{name}, tens fotografias para o álbum “{album}”? Junta-as lá, gostava de as ver.', { name: firstName(p.name), album: a.name }))}><Avatar who={p} size={32} />{t('Pedir a {name}', { name: firstName(p.name) })}</button>)}</div></div>;
}

/** Junta por dias, ou por pessoas, sem mudar a ordem em que chegaram. */
export function groupShots<T extends Shot>(list: T[], people: boolean): { key: string; by?: Person; at: number; list: T[] }[] {
  const out: { key: string; by?: Person; at: number; list: T[] }[] = [];
  for (const p of list) { const last = out.at(-1); if (last && (people ? last.by?.id === p.by.id : sameDay(last.at, p.at))) last.list.push(p); else out.push({ key: people ? p.by.id : `${p.at}${p.media.id}`, ...(people && { by: p.by }), at: p.at, list: [p] }); }
  return out;
}
/** As fotografias com a forma que têm, em filas cheias. Abrem todas seguidas, com legenda, nome e dia. */
export function Parede({ list, people, pick }: { list: Shot[]; people?: boolean; pick?: { on: string[]; flip: (id: string) => void } | undefined }) {
  const many = new Set(list.map((p) => p.by.id)).size > 1, shown = list.map((p) => ({ ...p.media, alt: caption(p) }));
  return <div className="ps-parede" data-fluxo="">{groupShots(list, !!people).map((g) => <section key={g.key}>
    <h3>{g.by ? <><Avatar who={g.by} size={24} />{g.by.friendship === 'eu' ? t('Tu') : g.by.name}</> : dayLabel(g.at)}<small>{plural(g.list.length, 'fotografia', 'fotografias')}</small></h3>
    <ul data-uma={g.list.length === 1 || undefined}>{g.list.map((p) => { const on = pick?.on.includes(p.media.id), said = p.media.alt?.trim(), r = Math.min(1.9, Math.max(.62, p.media.w && p.media.h ? p.media.w / p.media.h : 1)); return <li key={p.media.id} style={{ '--r': r.toFixed(3) } as CSSProperties}>
      <button type="button" aria-label={t(p.media.kind === 'video' ? 'Abrir o vídeo de {name}' : 'Abrir a fotografia de {name}', { name: p.by.name }) + (said ? `: ${said}` : '')} aria-pressed={on} onClick={() => (pick ? pick.flip(p.media.id) : openPhotos(shown, list.indexOf(p)))}>{p.media.kind === 'video' ? <Still m={p.media} /> : <Photo id={p.media.id} tom={p.media.tom} />}</button>
      {(said || (many && !people)) && <span aria-hidden className="ps-legenda">{many && !people && <Avatar who={p.by} size={24} />}{said && <em>{said}</em>}</span>}{pick && <i aria-hidden data-on={on || undefined}>{on && <Icon as={Check} size={14} />}</i>}
    </li>; })}</ul>
  </section>)}</div>;
}

/** Antes de as fotografias entrarem, dá para dizer o que são. Fechar sem juntar pergunta primeiro. */
export const legendar = (media: MediaUse[]) => new Promise<MediaUse[] | undefined>((done) => show((close) => <Legendas media={media} onDone={(l) => { close(); done(l); }} />));
function Legendas({ media, onDone }: { media: MediaUse[]; onDone: (list?: MediaUse[]) => void }) {
  const [said, setSaid] = useState<Record<string, string>>({}), [list, setList] = useState(media), out = async () => { if (await ask({ title: t('Deixar estas fotografias de fora?'), text: t('Ainda não estão no álbum.'), yes: t('Deixar de fora'), no: t('Continuar'), bad: true })) onDone(); };
  return <Dialog quiet title={t('O que se vê aqui?')} onRequestClose={() => void out()} onClose={() => onDone()} foot={<Button variant="yes" onClick={() => onDone(list.map(({ alt: _, ...m }) => { const v = said[m.id]?.trim(); return { ...m, ...(v && { alt: v }) }; }))}>{t('Juntar {n}', { n: plural(list.length, 'fotografia', 'fotografias') })}</Button>}>
    <Text kind="muted">{t('Uma legenda ajuda a lembrar quem estava e onde foi. Só se quiseres.')}</Text>
    <ul className="ps-legendas" style={INK}>{list.map((m, i) => <li key={m.id}><span>{m.kind === 'video' ? <Still m={m} /> : <Photo id={m.id} lazy={false} />}</span><label><Sr>{t('Legenda da fotografia {n}', { n: i + 1 })}</Sr><textarea rows={2} maxLength={300} placeholder={t('Legenda')} value={said[m.id] ?? ''} onChange={(e) => setSaid({ ...said, [m.id]: e.target.value })} /></label>{list.length > 1 && <Button small variant="text" onClick={() => setList(list.filter((k) => k !== m))}>{t('Tirar')}</Button>}</li>)}</ul>
  </Dialog>;
}

const IDEAS = ['A última viagem', 'Jantares cá em casa', 'Domingos em família', 'Os miúdos a crescer', 'Aquele verão', 'Antes e depois'];
/** Por onde começar, quando ainda há poucos álbuns. */
export const Ideias = ({ make, had = [] }: { make: (name: string) => void; /** Os que já existem não se voltam a propor. */ had?: string[] }) => <div className="ps-ideias" style={INK}><h3><Icon as={HeartHandshake} size={18} />{t('Começa um com quem lá esteve')}</h3><div>{IDEAS.filter((k) => !had.includes(k)).map((k) => <button key={k} type="button" onClick={() => make(t(k))}><Icon as={Plus} size={16} />{t(k)}</button>)}</div></div>;
