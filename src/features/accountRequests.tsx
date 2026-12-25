import { useGet, useDo } from '../api/queries';
import { t } from '../lib/i18n';
import { fullDate } from '../lib/util';
import { ask } from '../ui/ask';
import { Button, Card, GoButton, Heading } from '../ui/controls';
import { Line, Pad, Stack, Tag, Text } from '../ui/kit';
import { Failed } from './PostList';

const STATE: Record<string, string> = { novo: 'Recebido', analise: 'Em análise', aguarda: 'Aguardar a tua resposta', escalado: 'Em revisão especializada', concluido: 'Concluído', rejeitado: 'Rejeitado', 'falso-positivo': 'Encerrado' };
const KIND: Record<string, string> = { verificacao: 'Verificação', recuperacao: 'Ajuda de segurança e recuperação' };
export function AccountRequests() {
  const { data, error } = useGet('getMyAccountReviews'), request = useDo('requestAccountReview', { ok: t('Pedido registado. Se já tinhas um pedido em aberto, foi mantido.') }), reply = useDo('replyAccountReview', { ok: t('Resposta registada.') });
  const make = async (kind: 'verificacao' | 'recuperacao') => { const note = await ask({ title: t(KIND[kind]!), field: { label: t('Explica o que precisas'), min: 10, max: 1000, long: true }, text: t('Nunca envies palavras-passe, códigos de verificação ou documentos pessoais.'), yes: t('Enviar pedido') }); if (typeof note === 'string') request.mutate({ kind, note }); };
  const answer = async (id: string) => { const note = await ask({ title: t('Responder ao pedido'), field: { label: t('A tua resposta'), min: 5, max: 1000, long: true }, text: t('Não envies códigos nem palavras-passe.'), yes: t('Responder') }); if (typeof note === 'string') reply.mutate({ id, text: note }); };
  return <Card><Pad><Stack gap={12}><Heading>{t('Ajuda com a conta')}</Heading><Text kind="muted">{t('Podes pedir orientação sobre verificação ou segurança. O pedido não substitui os passos normais de recuperação nem dá acesso a outra conta.')}</Text><Line wrap gap={8}><Button small onClick={() => void make('verificacao')} disabled={request.isPending}>{t('Pedir verificação')}</Button><Button small onClick={() => void make('recuperacao')} disabled={request.isPending}>{t('Pedir ajuda de segurança')}</Button><GoButton small to="/definicoes/seguranca">{t('Segurança da conta')}</GoButton></Line>{error ? <Failed error={error} /> : data?.length ? data.map((r) => <Stack key={r.id} gap={8}><Line wrap between><Text kind="strong">{t(KIND[r.kind] ?? r.kind)} · {r.id}</Text><Tag blue={r.state === 'aguarda'}>{t(STATE[r.state] ?? r.state)}</Tag></Line><Text kind="muted">{fullDate(r.at)}</Text><Text>{r.note}</Text>{r.conversation.map((m, n) => <Stack key={n} gap={3}><Text kind="small">{m.by === 'equipa' ? t('Equipa') : t('Tu')} · {fullDate(m.at)}</Text><Text>{m.text}</Text></Stack>)}{!['concluido', 'rejeitado', 'falso-positivo'].includes(r.state) && <div><Button small onClick={() => void answer(r.id)} disabled={reply.isPending}>{t('Responder')}</Button></div>}</Stack>) : <Text kind="muted">{t('Sem pedidos registados.')}</Text>}</Stack></Pad></Card>;
}
