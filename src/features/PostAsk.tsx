// O que uma publicação pergunta a quem a vê, de vez em quando: por isso vem à parte e só quando há pergunta.
import type { Post } from '../../core/types';
import { fire, useDo } from '../api/queries';
import { t } from '../lib/i18n';
import { firstName } from '../lib/util';
import { ask } from '../ui/ask';
import { Button } from '../ui/controls';
import { Line, Text } from '../ui/kit';

type Ask = { post: Post; /** As margens do cartão onde aparece. */ look: string | undefined };
function Worth({ post, look }: Ask) {
  const vote = useDo('answerWorth');
  if (vote.isSuccess) return null;
  return <div className={look}><Line gap={8}><Text>Valeu a pena?</Text>{[true, false].map((yes) => <Button key={String(yes)} small disabled={vote.isPending} onClick={() => vote.mutate({ id: post.id, yes })}>{yes ? 'Sim' : 'Não'}</Button>)}</Line></div>;
}
/** Dentro do corpo: se valeu a pena, e o local que espera por se ter saído de lá. */
export const BodyAsk = ({ post, look }: Ask) => <>
  {post.survey && <Worth post={post} look={look} />}
  {post.pendingPlace && <div className={look}><Button small onClick={async () => { if (await ask({ title: 'Já saíste deste sítio?', text: 'Depois de confirmares, quem vê a publicação também vê o local.', yes: 'Mostrar local' })) fire('revealPlace', { id: post.id }); }}>Mostrar {post.pendingPlace} depois de sair</Button></div>}
</>;
/** O meu nome numa publicação de outra pessoa: assinar em conjunto, ou aparecer marcado. */
export function NameAsk({ post: p, look }: Ask) {
  const co = useDo('answerCo'), tag = useDo('answerTag', { also: ['people'] }), name = firstName(p.author.name);
  return <>
    {p.coAsked && <div className={look}><Text kind="strong">{t('{name} convidou-te para assinar esta publicação', { name })}</Text><Line gap={8}><Button small variant="yes" onClick={() => co.mutate({ id: p.id, on: true })}>{t('Aceitar')}</Button><Button variant="secondary" small onClick={() => co.mutate({ id: p.id, on: false })}>{t('Recusar')}</Button></Line></div>}
    {p.tagAsked && <div className={look}><Text kind="strong">{t('{name} marcou-te. Queres que apareça no teu perfil?', { name })}</Text><Line gap={8}><Button small variant="primary" onClick={() => tag.mutate({ id: p.id, on: true })}>{t('Mostrar')}</Button><Button variant="danger" small onClick={() => tag.mutate({ id: p.id, on: false })}>{t('Tirar o meu nome')}</Button></Line></div>}
  </>;
}
