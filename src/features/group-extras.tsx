// Dentro de uma comunidade: as boas-vindas, o meu nível, e as etiquetas.
import { MessageCircle } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { useRef, useState } from 'react';
import type { Group } from '../../core/types';
import { useDo, useMe } from '../api/queries';
import { openComposer } from '../layout/composer-state';
import { t } from '../lib/i18n';
import { firstName, plural } from '../lib/util';
import { Button, PAPERS } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { Dialog } from '../ui/Dialog';
import { Chips, Line, Stack, Text } from '../ui/kit';
import { show } from '../ui/modal';

/** A cor da etiqueta, em ponto pequeno. */
export const Dot = ({ tone }: { tone: number }) => <span aria-hidden {...stylex.props(PAPERS[tone])} style={{ display: 'inline-block', flexShrink: 0, width: 12, height: 12, borderRadius: '50%' }} />;
export const Badge = ({ g, id }: { g: Group; id?: string | undefined }) => { const r = g.roles.find((k) => k.id === id); return r ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Dot tone={r.tone} />{r.name}</span> : null; };

export const openWelcome = (g: Group) => show((close) => <Welcome g={g} onClose={close} />);
function Welcome({ g, onClose }: { g: Group; onClose: () => void }) {
  const me = useMe(), hello = `${t('Olá a todos! Sou {name}', { name: firstName(me.name) })}${me.city ? ` ${t('e escrevo de {city}.', { city: me.city })}` : '.'} `;
  return <Dialog title={t('Já estás em {name}', { name: g.name })} onClose={onClose} foot={<><Button onClick={onClose}>{t('Agora não')}</Button><Button variant="primary" icon={MessageCircle} onClick={() => { onClose(); openComposer('texto', { group: { id: g.id, name: g.name }, text: hello }); }}>{t('Apresentar-me')}</Button></>}><Stack gap={12}>
    <Text>{g.welcome || t('Diz quem és e o que te traz cá.')}</Text>
    {g.friends.length > 0 && <Line gap={8}><Faces who={g.friends} size={32} /><Text as="span" kind="muted">{plural(g.friends.length, 'amigo teu já cá está', 'amigos teus já cá estão')}</Text></Line>}
    {g.rules.length > 0 && <Stack gap={8}><Text kind="strong">{t('Como nos damos aqui')}</Text>{g.rules.map((r, i) => <Text key={i}>{i + 1}. {r}</Text>)}</Stack>}
    <PickBadge g={g} />
  </Stack></Dialog>;
}
/** As etiquetas que cada um põe a si próprio. */
export function PickBadge({ g }: { g: Group }) {
  const open = g.roles.filter((r) => r.open), given = g.badge && !open.some((r) => r.id === g.badge), go = useDo('pickBadge');
  const observed = g.badge ?? '', scope = JSON.stringify([g.id, g.joined, observed]), [confirmed, setConfirmed] = useState({ scope, value: observed, revision: 0 }), lock = useRef(false), lastRevision = useRef(-1);
  // Uma prop mais recente tem prioridade sobre a última resposta desta instância.
  const now = confirmed.scope === scope ? confirmed.value : observed;
  if (confirmed.scope !== scope) setConfirmed({ scope, value: observed, revision: confirmed.revision + 1 });
  if (!g.joined || !open.length || given) return null;
  const pick = (k: string) => {
    if (lock.current || go.isPending) return;
    lock.current = true;
    const revision = confirmed.revision; lastRevision.current = revision;
    const next = k === now ? '' : k;
    void go.mutateAsync({ id: g.id, ...(next && { badge: next }) }).then(() => setConfirmed((old) => old.scope === scope && old.revision === revision ? { ...old, value: next } : old), () => {}).finally(() => { lock.current = false; });
  };
  const current = go.variables?.id === g.id;
  return <Stack gap={8}><Text kind="strong">{t('A tua etiqueta')}</Text><div><Chips label={t('A tua etiqueta')} value={now} disabled={go.isPending} onChange={pick} options={open.map((r) => [r.id, r.name])} /><div role="status">{current && (go.isPending ? <Text kind="small">{t('A guardar a etiqueta…')}</Text> : go.isError && lastRevision.current === confirmed.revision ? <Text kind="small">{t('Não foi possível guardar a etiqueta. Tenta novamente.')}</Text> : go.isSuccess && lastRevision.current === confirmed.revision && now === (go.variables?.badge ?? '') ? <Text kind="small">{t('Etiqueta atualizada.')}</Text> : null)}</div></div></Stack>;
}
