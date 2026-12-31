// «Como acabou?» na publicação: pede-se o final, conta-se o final ou diz-se que se prefere não contar.
import { ArrowRight } from 'lucide-react';
import type { Fim } from '../../core/fim';
import type { Post } from '../../core/types';
import { useDo, useMe } from '../api/queries';
import { openComposer } from '../layout/composer-state';
import { t } from '../lib/i18n';
import { plural } from '../lib/util';
import { Button, GoButton } from '../ui/controls';
import { toast } from '../ui/toast';
import { INK } from './ink';
import './vivo.css';

export const tellEnding = (post: Post) => openComposer('texto', { after: post, fim: true });
export default function Ending({ post, fim, full }: { post: Post; fim: Fim; full?: boolean }) {
  const mine = post.author.id === useMe().id, ask = useDo('askEnding'), shut = useDo('closeEnding');
  const close = (on: boolean) => shut.mutate({ id: post.id, on }, { onSuccess: () => { if (on) toast(t('Combinado. Não avisámos ninguém.'), { action: { label: t('Voltar atrás'), run: () => close(false) } }); } });
  if (fim.state === 'fechado' || (fim.state === 'contado' && full)) return null;
  return <div className="v-final" style={INK} data-fica>{fim.state === 'contado' ? <><span><strong>{t('Já se sabe como acabou')}</strong></span><div><GoButton small icon={ArrowRight} to={`/p/${post.id}?fim=1`}>{t('Ver o final')}</GoButton></div></>
    : mine ? <><span><strong>{fim.n ? plural(fim.n, 'pessoa quer saber como acabou', 'pessoas querem saber como acabou') : t('Quando souberes, conta como acabou')}</strong>{fim.n > 0 && <small>{t('Só essas pessoas recebem um aviso.')}</small>}</span><div>{fim.n > 0 && <Button small disabled={shut.isPending} onClick={() => close(true)}>{t('Prefiro não contar')}</Button>}<Button small variant="primary" onClick={() => tellEnding(post)}>{t('Contar')}</Button></div></>
    : <><span><strong>{fim.mine ? t('Avisamos-te quando houver final') : t('Esta história ficou a meio')}</strong>{fim.n > Number(fim.mine) && <small>{fim.mine ? plural(fim.n - 1, 'outra pessoa à espera', 'outras pessoas à espera') : plural(fim.n, 'pessoa à espera do final', 'pessoas à espera do final')}</small>}</span><div><Button small aria-pressed={fim.mine} disabled={ask.isPending} onClick={() => ask.mutate({ id: post.id, on: !fim.mine })}>{fim.mine ? t('Já não quero saber') : t('Quero saber como acabou')}</Button></div></>}</div>;
}
