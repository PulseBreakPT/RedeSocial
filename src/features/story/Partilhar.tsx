// Quem vai ver, antes de publicar: cada escolha diz a quem chega, com as caras, e o botão repete-o por baixo.
import { Check, EyeOff, Globe, MessagesSquare, Star, Users, type LucideIcon } from 'lucide-react';
import { useId, useState, type CSSProperties, type ReactNode } from 'react';
import type { Person, Story } from '../../../core/types';
import { useDo, useGet, useMe } from '../../api/queries';
import { t } from '../../lib/i18n';
import { firstName, fold, plural } from '../../lib/util';
import { Avatar, Icon } from '../../ui/controls';
import { pickPeople } from '../pick';
import { ChatFace } from '../ChatFace';
import type { Room } from './Studio';
import { Sheet } from './Sheet';
import './partilhar.css';

type Audience = Story['audience'];
export interface Share { room?: Room | undefined; onRoom?: (r: Room) => void; audience: Audience; onAudience: (a: Audience) => void; to: string[]; onTo: (l: string[]) => void; once: boolean; onOnce: (v: boolean) => void; ai: boolean; onAi: (v: boolean) => void; but: Person[]; onBut: (l: Person[]) => void; edit: boolean; busy: boolean; part: number; error: string; onGo: () => void; onClose: () => void }

/** Três nomes chegam para se saber de quem se fala. */
export const some = (l: Pick<Person, 'name'>[]) => (l.length > 3 ? t('{names} e mais {n}', { names: l.slice(0, 2).map((p) => firstName(p.name)).join(', '), n: l.length - 2 }) : l.map((p) => firstName(p.name)).join(', '));
/** A quem chega: os amigos ou os próximos, sem quem ficou de fora. */
export const reach = (people: Person[], audience: Audience, out: Set<string>) => people.filter((p) => p.friendship === 'amigo' && (audience !== 'proximos' || p.close) && !out.has(p.id));

export function Partilhar({ room, onRoom, audience, onAudience, to, onTo, once, onOnce, ai, onAi, but, onBut, edit, busy, part, error, onGo, onClose }: Share) {
  const me = useMe(), group = useId(), { data: people } = useGet('getPeople'), { data: chats } = useGet('getChats'), { data: away } = useGet('getBlocked', { kind: 'oculta' }), bond = useDo('setLink', { also: ['people'] }), [q, setQ] = useState('');
  const friends = people?.filter((p) => p.friendship === 'amigo') ?? [], close = friends.filter((p) => p.close), out = new Set([...but, ...away ?? []].map((p) => p.id)), see = reach(people ?? [], audience, out), closed = me.settings.privado, found = friends.filter((p) => !out.has(p.id) && fold(`${p.name} ${p.handle}`).includes(fold(q.trim())));
  // Quem já estava escondido de todas as minhas histórias também não vê esta. Diz-se, para não haver surpresas.
  const always = (away ?? []).filter((p) => !but.some((k) => k.id === p.id)), rooms = chats?.filter((c) => c.tellable) ?? [], none = audience === 'proximos' ? !!people && !close.length : audience === 'grupo' && !room;
  const choose = () => pickPeople({ title: t('Amigos próximos'), yes: t('Guardar'), value: close.map((p) => p.id), hint: t('Não ficam a saber que estão nesta lista.'), onDone: (ids) => { for (const p of friends) if (p.close !== ids.includes(p.id)) bond.mutate({ who: p.id, kind: 'proximo', on: ids.includes(p.id) }); } });
  const row = (k: Audience, icon: LucideIcon, name: string, note: string, faces: Person[], more?: ReactNode) => <div className="hp-quem" data-certo={audience === k || undefined}>
    <label><input type="radio" name={group} checked={audience === k} onChange={() => onAudience(k)} /><span className="hp-icone" data-k={k}><Icon as={icon} size={20} filled={k === 'proximos'} /></span><span><b>{name}</b><small>{note}</small></span>{!!faces.length && <span className="h-rostos" aria-hidden>{faces.slice(0, 3).map((p) => <Avatar key={p.id} who={p} size={24} />)}</span>}<i aria-hidden><Icon as={Check} size={15} /></i></label>{more}
  </div>;
  const sum = audience === 'grupo' ? (room ? t('Só quem está em {name}', { name: room.name }) : t('Escolhe primeiro um grupo')) : none ? t('Escolhe primeiro os teus amigos próximos') : audience === 'publico' && !closed ? (out.size ? t('Toda a gente, menos {names}', { names: some([...but, ...always]) }) : t('Toda a gente pode ver')) : people ? (see.length ? t('Chega a {n}', { n: plural(see.length, 'pessoa', 'pessoas') }) : t('Assim, ninguém a vê')) : '';
  return <Sheet title={edit ? t('Quem pode ver') : t('Partilhar')} onClose={onClose}>
    <div className="h-rolo">
      <div className="hp-escolhas" role="radiogroup" aria-label={t('Quem pode ver')}>
        {row('publico', Globe, t('Toda a gente'), closed ? t('A tua conta é privada: só chega aos amigos') : t('Quem abrir o teu perfil, mais os amigos e quem te segue'), [])}
        {row('amigos', Users, t('Amigos'), people ? plural(friends.length, 'amigo', 'amigos') : '…', friends)}
        {row('proximos', Star, t('Amigos próximos'), close.length ? some(close) : t('Ainda não escolheste ninguém'), close, audience === 'proximos' && <button type="button" className="h-pilula" data-forte={none || undefined} onClick={choose}>{close.length ? t('Mudar a lista') : t('Escolher amigos')}</button>)}
        {(rooms.length > 0 || audience === 'grupo') && row('grupo', MessagesSquare, t('Um grupo'), room?.name ?? t('Só quem lá está a vê, e aparece na conversa'), [], audience === 'grupo' && <div className="hp-grupos" role="group" aria-label={t('Grupos')}>{rooms.map((c) => <button key={c.id} type="button" aria-pressed={room?.id === c.id} onClick={() => onRoom?.({ id: c.id, name: c.name })}><ChatFace chat={c} size={40} /><span>{c.name}</span></button>)}</div>)}
      </div>
      <div className="hp-fora"><Icon as={EyeOff} size={20} /><span><b>{t('Esconder de…')}</b><small>{but.length || always.length ? some([...but, ...always]) : t('Ninguém. Se escolheres alguém, não fica a saber.')}</small></span><button type="button" className="h-pilula" onClick={() => pickPeople({ title: t('Esconder de…'), yes: t('Esconder'), hint: t('Deixam de ver esta história e não ficam a saber.'), value: but.map((p) => p.id), max: 100, onDone: (_, l) => onBut(l) })}>{but.length ? t('Mudar') : t('Escolher')}</button></div>
      <label className="h-troca"><span>{t('Ver só uma vez')}<small>{t('Cada pessoa só a pode ver uma vez')}</small></span><input type="checkbox" role="switch" checked={once} onChange={(e) => onOnce(e.target.checked)} /></label>
      <label className="h-troca"><span>{t('Feito com IA')}<small>{t('Aparece por baixo do teu nome')}</small></span><input type="checkbox" role="switch" checked={ai} onChange={(e) => onAi(e.target.checked)} /></label>
      {!edit && audience !== 'proximos' && audience !== 'grupo' && !!friends.length && <><strong className="h-sub">{t('Enviar também por mensagem')}{!!to.length && <em>{plural(to.length, 'pessoa', 'pessoas')}</em>}</strong>{friends.length > 8 && <label className="h-procura"><input aria-label={t('Procurar pessoas')} placeholder={t('Procurar')} value={q} onChange={(e) => setQ(e.target.value)} /></label>}
        <div className="h-gente" data-muitas>{found.map((p) => <button key={p.id} type="button" aria-pressed={to.includes(p.id)} onClick={() => onTo(to.includes(p.id) ? to.filter((x) => x !== p.id) : [...to, p.id].slice(0, 20))}><span className="hp-cara"><Avatar who={p} size={48} />{to.includes(p.id) && <i aria-hidden><Icon as={Check} size={13} /></i>}</span>{firstName(p.name)}</button>)}</div></>}
    </div>
    {error && <p className="h-falha" role="alert">{t(error)}</p>}
    <p className="hp-soma" role="status" data-aviso={none || (!!people && audience !== 'publico' && audience !== 'grupo' && !see.length) || undefined}>{sum}<span>{once ? t('uma vez cada, durante 24 horas') : t('durante 24 horas')}</span></p>
    <button type="button" className="h-publicar" disabled={busy || none} style={{ '--feito': part } as CSSProperties} onClick={onGo}>{busy ? (part < 1 ? t('A enviar {n}%', { n: Math.round(part * 100) }) : t('A publicar…')) : edit ? t('Guardar') : to.length && audience !== 'proximos' && audience !== 'grupo' ? t('Partilhar e enviar a {n}', { n: to.length }) : t('Partilhar')}</button>
  </Sheet>;
}
