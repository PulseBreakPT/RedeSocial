// Um convite que se resolve na própria linha: quando é, onde, quem vai, e a resposta.
import { CalendarDays } from 'lucide-react';
import type { Notice } from '../../../core/types';
import { useDo, useGet } from '../../api/queries';
import { t } from '../../lib/i18n';
import { firstName, fullDate, plural } from '../../lib/util';
import { Button, GoButton, Icon } from '../../ui/controls';
import { Faces } from '../../ui/Faces';
import { toast } from '../../ui/toast';
import { INK } from '../ink';
import './responder.css';

const ALSO = ['posts', 'notices'] as const;
export default function Convite({ n, at, seen }: { n: Notice; at: { kind: 'encontro' | 'comunidade'; id: string }; seen: () => void }) { return at.kind === 'encontro' ? <Encontro n={n} id={at.id} seen={seen} /> : <Comunidade n={n} id={at.id} seen={seen} />; }

function Encontro({ n, id, seen }: { n: Notice; id: string; seen: () => void }) {
  const { data: e } = useGet('getEvent', { id }), go = useDo('rsvp', { also: [...ALSO], done: (r) => { seen(); toast(r.state === 'vou' ? t('Combinado, contam contigo.') : r.state === 'espera' ? t('Está cheio. Ficaste na lista de espera.') : r.state === 'talvez' ? t('Ficou talvez. Podes mudar quando quiseres.') : t('Está dito. Fica para a próxima.'), { to: n.href }); } }), say = (state: 'vou' | 'talvez' | 'nao') => () => go.mutate({ id, state });
  return <div className="r-gestos ps-convite" style={INK}>{e && <p><Icon as={CalendarDays} size={16} /><span>{[e.days ? t('Ainda sem dia marcado') : fullDate(e.at), e.place].filter(Boolean).join(', ')}</span>{e.friends.length > 0 && <span className="ps-vao"><Faces who={e.friends.slice(0, 3)} size={24} />{e.friends.length === 1 ? t('{name} vai', { name: firstName(e.friends[0]!.name) }) : plural(e.friends.length, 'amigo vai', 'amigos vão')}</span>}</p>}
    {e?.days ? <GoButton small variant="primary" to={n.href}>{t('Dizer em que dias posso')}</GoButton> : <><Button small variant="yes" disabled={go.isPending} onClick={say('vou')}>{t('Vou')}</Button><Button small disabled={go.isPending} onClick={say('talvez')}>{t('Talvez')}</Button><Button small disabled={go.isPending} onClick={say('nao')}>{t('Não posso')}</Button></>}</div>;
}
function Comunidade({ n, id, seen }: { n: Notice; id: string; seen: () => void }) {
  const { data: g } = useGet('getGroup', { id }), join = useDo('joinGroup', { also: ['chats', ...ALSO], done: (r) => { seen(); toast(r.state === 'membro' ? t('Já fazes parte. Entra quando quiseres.') : t('Pedido enviado. Avisamos-te assim que houver resposta.'), { to: n.href }); } }), leave = useDo('leaveGroup', { also: [...ALSO], ok: t('Convite recusado. Ninguém fica a saber.') }), wait = join.isPending || leave.isPending;
  return <div className="r-gestos ps-convite" style={INK}>{g && <p><span>{[plural(g.members, 'membro', 'membros'), g.about].filter(Boolean).join('. ')}</span>{g.friends.length > 0 && <span className="ps-vao"><Faces who={g.friends.slice(0, 3)} size={24} />{plural(g.friends.length, 'amigo lá', 'amigos lá')}</span>}</p>}<Button small variant="yes" disabled={wait} onClick={() => join.mutate({ id })}>{t('Aceitar convite')}</Button><Button small disabled={wait} onClick={() => leave.mutate({ id })}>{t('Agora não')}</Button></div>;
}
