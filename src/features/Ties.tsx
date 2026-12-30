// Entre amigos: quem merece estar mais perto, a quem falta dar uma palavra e quem ainda não se conhece.
import { useDo, useGet } from '../api/queries';
import type { Person } from '../../core/types';
import { t } from '../lib/i18n';
import { firstName } from '../lib/util';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Heading } from '../ui/controls';
import { Pad, Row } from '../ui/kit';
import { INK } from './ink';
import { Hello, PersonRow } from './people';
import './plus.css';

export function Ties({ friends }: { friends: Person[] }) {
  const { data } = useGet('friendships'), close = useDo('setLink', { ok: t('Vê agora o que partilhas só com os próximos.') }), intro = useDo('introduce', { ok: t('Apresentação enviada.') });
  const by = (id?: string) => friends.find((p) => p.id === id), best = by(data?.close), old = by(data?.hello), fresh = by(data?.newest), a = by(data?.pair?.[0]), b = by(data?.pair?.[1]), pair = a && b && !intro.isSuccess ? [a, b] as const : undefined;
  if (!best && !old && !fresh && !pair) return null;
  const present = async ([x, y]: readonly [Person, Person]) => { if (await ask({ title: t('Apresentar estes amigos?'), text: t('Ambos vão receber um aviso.'), yes: t('Apresentar') })) intro.mutate({ a: x.id, b: y.id }); };
  return <Card label={t('Entre os teus amigos')}><Pad><Heading>{t('Entre os teus amigos')}</Heading></Pad><ul>
    {fresh && <PersonRow who={fresh} why={t('Já conversaram? Que tal um café num lugar público?')}><Hello who={fresh} /></PersonRow>}
    {old && old !== fresh && <PersonRow who={old} why={t('Há muito que não falam.')}><Hello who={old} /></PersonRow>}
    {best && <PersonRow who={best} why={t('Falam muitas vezes. Queres pôr nos amigos próximos?')}><Button small disabled={close.isPending} onClick={() => close.mutate({ who: best.id, kind: 'proximo', on: true })}>{t('Juntar')}</Button></PersonRow>}
    {pair && <Row lead={<span className="x-dois" style={INK} aria-hidden>{pair.map((p) => <Avatar key={p.id} who={p} size={40} />)}</span>} title={t('{a} e {b}', { a: firstName(pair[0].name), b: firstName(pair[1].name) })} sub={t('Ainda não são amigos.')}><Button small disabled={intro.isPending} onClick={() => void present(pair)}>{t('Apresentar')}</Button></Row>}
  </ul></Card>;
}
