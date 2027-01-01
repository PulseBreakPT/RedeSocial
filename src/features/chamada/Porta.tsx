// Alguém sem conta bateu à porta da chamada: deixa-se entrar, ou não.
import { useEffect } from 'react';
import type { Room } from '../../../core/types';
import { useDo } from '../../api/queries';
import { sounds } from '../../lib/audio';
import { t } from '../../lib/i18n';
import { Button } from '../../ui/controls';

export function Porta({ room }: { room: Room }) {
  const go = useDo('roomGuest'), all = room.knocking ?? [], last = all.at(-1)?.id; useEffect(() => { if (last) sounds.join(); }, [last]);
  const answer = (guest: string, d: 'entrar' | 'recusar') => () => go.mutate({ id: room.id, guest, do: d });
  return <ul className="u-porta" role="alert" aria-label={t('À porta')}>{all.map((g) => <li key={g.id}><span><b>{g.name}</b>{t('Quer entrar. Não tem conta.')}</span><Button small onClick={answer(g.id, 'recusar')}>{t('Recusar')}</Button><Button small variant="yes" onClick={answer(g.id, 'entrar')}>{t('Deixar entrar')}</Button></li>)}</ul>;
}
