// Aceitar um pedido não é só fazê-lo desaparecer: quem chega fica à vista, pronto para o primeiro olá.
import { Hand, MessageCircle } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Person } from '../../core/types';
import { t } from '../lib/i18n';
import { firstName } from '../lib/util';
import { Button, Card, Heading } from '../ui/controls';
import { Pad } from '../ui/kit';
import { PersonRow, useOpenChat, useWave } from './people';

/** Quem tinha um pedido por responder nesta visita à página e já é amigo. */
export function useArrived(people: Person[] | undefined) {
  const asked = useRef(new Set<string>()); for (const p of people ?? []) if (p.friendship === 'recebido') asked.current.add(p.id);
  return (people ?? []).filter((p) => p.friendship === 'amigo' && asked.current.has(p.id));
}
export function NewFriends({ people }: { people: Person[] }) {
  const chat = useOpenChat(), wave = useWave(), [waved, setWaved] = useState<string[]>([]); if (!people.length) return null;
  const title = people.length > 1 ? t('Agora são amigos') : t('Tu e {name} já são amigos', { name: firstName(people[0]!.name) });
  return <div role="status"><Card label={title}><Pad><Heading>{title}</Heading></Pad><ul>{people.map((p) => <PersonRow key={p.id} who={p} why={t('Diz-lhe olá, se te apetecer.')}>
    <Button small icon={MessageCircle} onClick={() => void chat(p.id)}>{t('Mensagem')}</Button><Button small icon={Hand} done={waved.includes(p.id)} disabled={waved.includes(p.id)} onClick={() => wave(p, () => setWaved((l) => [...l, p.id]))}>{waved.includes(p.id) ? t('Acenaste') : t('Acenar')}</Button>
  </PersonRow>)}</ul></Card></div>;
}
