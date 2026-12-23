import { useState } from 'react';
import type { Person, Profile } from '../../core/types';
import { useDo, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { euros, firstName } from '../lib/util';
import { Button, Field, GoButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Chips, Stack, Text } from '../ui/kit';
import { show } from '../ui/modal';

export const openTip = (who: Person, post?: string) => show((close) => <Tip who={who} post={post} onClose={close} />);
function Tip({ who, post, onClose }: { who: Person; post?: string; onClose: () => void }) {
  const me = useMe(), [v, setV] = useState('200'), [own, setOwn] = useState(''), cents = v === 'x' ? Math.round(Number(own.replace(',', '.')) * 100) || 0 : Number(v), go = useDo('tip', { ok: t('Gorjeta enviada. Obrigado por apoiares.'), also: ['me'], done: onClose });
  return <Dialog title={t('Apoiar {name}', { name: firstName(who.name) })} onClose={onClose} foot={cents > me.balance ? <GoButton variant="primary" to="/carteira">{t('Carregar a carteira')}</GoButton> : <Button variant="primary" disabled={cents < 50 || go.isPending} onClick={() => go.mutate({ who: who.id, cents, ...(post && { post }) })}>{t('Enviar {price}', { price: euros(cents) })}</Button>}><Stack><Chips label={t('Valor')} value={v} onChange={setV} options={[['100', euros(100)], ['200', euros(200)], ['500', euros(500)], ['1000', euros(1000)], ['x', t('Outro')]]} />{v === 'x' && <Field label={t('Valor (€)')} inputMode="decimal" value={own} onChange={(e) => setOwn(e.target.value.replace(/[^\d.,]/g, ''))} />}<Text kind="muted">{t('Tens {n}. A rede fica com 5% para pagar os servidores.', { n: euros(me.balance) })}</Text></Stack></Dialog>;
}
export const openSubscribe = (who: Profile) => show((close) => <Subscribe who={who} onClose={close} />);
function Subscribe({ who, onClose }: { who: Profile; onClose: () => void }) {
  const me = useMe(), p = who.plan!, go = useDo('subscribe', { ok: t('Subscrição ativa.'), also: ['posts', 'people', 'me'], done: onClose });
  return <Dialog title={p.name} onClose={onClose} foot={p.cents > me.balance ? <GoButton variant="primary" to="/carteira">{t('Carregar a carteira')}</GoButton> : <Button variant="primary" disabled={go.isPending} onClick={() => go.mutate({ who: who.id })}>{t('Subscrever por {price} por mês', { price: euros(p.cents) })}</Button>}><Stack><ul style={{ display: 'grid', gap: 8 }}>{p.perks.map((k) => <li key={k}><Text>· {k}</Text></li>)}</ul><Text kind="muted">{t('Renova todos os meses com o saldo da carteira. Cancelas quando quiseres, com um toque, em Carteira. Tens {n}.', { n: euros(me.balance) })}</Text></Stack></Dialog>;
}
