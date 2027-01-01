import { Check, X } from 'lucide-react';
import { useDo, useGet, useMe } from '../../api/queries';
import { hasStaffPermission } from '../../../core/staffAccess';
import { t } from '../../lib/i18n';
import { Button } from '../../ui/controls';
import { Line, Stack, Text } from '../../ui/kit';
import { Failed } from '../PostList';
import { Panel } from './kit';
/** O que as pessoas propuseram para a pergunta de toda a gente. O que se aceita sai sozinho, uma por dia, e nunca em dia de festa. */
export function Ideias() {
  const { data, error, refetch } = useGet('getAskIdeas'), pick = useDo('pickAskIdea'), can = hasStaffPermission(useMe(), 'communityWrite'); if (error) return <Failed error={error} retry={() => void refetch()} />;
  const row = (q: NonNullable<typeof data>['line'][number], fresh: boolean) => <Line key={q.id} wrap between><div><Text kind="strong">{q.text}</Text>{q.by && <Text kind="muted">{q.by.name}</Text>}</div>{can && <Line gap={8}>{fresh && <Button small variant="yes" icon={Check} disabled={pick.isPending} onClick={() => pick.mutate({ id: q.id, on: true })}>{t('Aceitar')}</Button>}<Button small variant="danger" icon={X} disabled={pick.isPending} onClick={() => pick.mutate({ id: q.id, on: false })}>{fresh ? t('Recusar') : t('Tirar')}</Button></Line>}</Line>;
  return <Stack><Panel title={t('À espera de resposta')} {...(data && { sub: `${t('Hoje pergunta-se')}: ${data.today}` })}><Stack>{data?.waiting.map((q) => row(q, true))}{data && !data.waiting.length && <Text kind="muted">{t('Não há propostas por ver.')}</Text>}</Stack></Panel>{!!data?.line.length && <Panel title={t('A seguir')}><Stack>{data.line.map((q) => row(q, false))}</Stack></Panel>}</Stack>;
}
