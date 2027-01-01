import './postpage.css';
import { NaConversa } from '../features/montra/momentos';
import { Elsewhere, MoreOf } from '../features/society';
import { FileQuestion, ScrollText, ArrowLeft } from 'lucide-react';
import { lazy, Suspense, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router';
import { useMatch } from '../lib/view';
import type { Fim } from '../../core/fim';
import type { Post } from '../../core/types';
import { useGet, useGetIf, useMe } from '../api/queries';
import { Cards, PersonCard } from '../features/people';
import * as stylex from '@stylexjs/stylex';
import { INK } from '../features/ink';
import { deckTheme } from '../theme/themes';
import { Palco, stageOf } from '../features/Palco';
import { PostCard } from '../features/PostCard';
import { Columns } from '../features/PostList';
import { t } from '../lib/i18n';
import { plural } from '../lib/util';
import { openComposer } from '../layout/composer-state';
import { Page } from '../layout/Page';
import { Button, Card, Empty, GoButton, IconButton } from '../ui/controls';
import { Pad, Text } from '../ui/kit';
import { PostSkeleton } from '../ui/Skeleton';
import '../features/plus.css';
import '../features/vivo.css';

const Related = lazy(() => import('../features/PostExtra').then((m) => ({ default: m.Related })));
const WIDE = '(min-width: 1240px) and (min-height: 600px)';
/** Uma publicação. Se fizer parte de um fio, aparece o fio inteiro, com a parte pedida aberta. */
export default function PostPage() {
  const id = useParams().id!, me = useMe(), { data, error } = useGet('getPost', { id }), { data: fio } = useGetIf(data?.chain, 'getThread', { id }), parts = fio && [fio.root, ...fio.items], last = parts?.at(-1), fim = (parts?.[0] as (Post & { fim?: Fim }) | undefined)?.fim, ending = fim?.state === 'contado' ? fim.end : undefined, toEnd = useSearchParams()[0].get('fim') === '1', n = parts?.length ?? 0;
  const navigate = useNavigate(); useEffect(() => { if (n > 1 && data?.chain?.n) document.getElementById(`parte-${data.id}`)?.scrollIntoView({ block: 'start' }); }, [data?.id, n]);
  const wide = useMatch(WIDE), roomy = useMatch('(min-width: 1081px)'), back = () => void (history.state?.idx > 0 ? navigate(-1) : navigate('/')), stage = wide && !!data && !error && n < 2 && stageOf(data).length > 0;
  // Vindo do aviso, vai-se direito ao final.
  useEffect(() => { if (toEnd && ending) document.getElementById(`parte-${ending}`)?.scrollIntoView({ block: 'center' }); }, [toEnd, ending]);
  // Com espaço, a gente e as outras publicações ficam ao lado, em vez de esperarem no fundo.
  const around = data?.status === 'publicado' && <>{data.commentCount > 1 && <NaConversa post={data} />}{!data.veiled && <MoreOf who={data.author} skip={data.id} />}</>;
  const quem = data && !data.veiled && data.author.id !== me.id && <div role="group" aria-label={t('Quem publicou')} className={`x-autor ${stylex.props(deckTheme).className}`}><Cards><PersonCard who={data.author} /></Cards></div>;
  // Com a fotografia no palco já há duas colunas em cima: o resto ocupa a largura toda por baixo.
  return <Page title={data ? n > 1 ? ending ? t('A história de {name}', { name: data.author.name }) : t('Fio de {name}', { name: data.author.name }) : t('Publicação de {name}', { name: data.author.name }) : t('Publicação')} sub={n > 1 && plural(n, 'parte', 'partes')} hideHead bare>{stage && <div className="t-tudo"><Palco key={data.id} post={data} onBack={back} /><div className="t-lado"><PostCard post={data} full /></div></div>}<Columns wide={stage} side={!stage && data && !error && <>{quem}{roomy && around}</>}>
    {!stage && <div className="x-volta"><IconButton label={t('Voltar atrás')} icon={ArrowLeft} size={22} onClick={back} /><Text as="span" kind="strong">{ending ? t('Princípio e fim') : n > 1 ? t('Fio') : t('Publicação')}</Text></div>}
    {/* Enquanto o fio não chega, a parte que se abriu já cá está. */}
    {error ? <><Card><Empty icon={FileQuestion} title={t('Não dá para abrir')} action={<GoButton to="/">{t('Ir para o início')}</GoButton>}>{error.message}</Empty></Card><Elsewhere /></> : !data ? <PostSkeleton count={1} /> : n < 2 ? !stage && <PostCard post={data} full chained={!!data.chain && !fio} />
      : <><div className="x-fio" style={INK}>{parts!.map((p, i) => <div key={p.id} id={`parte-${p.id}`} style={{ display: 'grid', scrollMarginTop: 80 }}>{p.id === ending && <h2 className="v-parte">{t('Como acabou')}</h2>}<PostCard post={p} full={p.id === data.id} chained={i < n - 1} /></div>)}</div>{last?.author.id === me.id && <Card><Pad><Button icon={ScrollText} onClick={() => openComposer('texto', { after: last })}>{t('Continuar o fio')}</Button></Pad></Card>}</>}{data && !error && data.status === 'publicado' && <>{stage && quem}{(!roomy || stage) && around}<Suspense fallback={null}><Related id={data.id} /></Suspense></>}
  </Columns></Page>;
}
