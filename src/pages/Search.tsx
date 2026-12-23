import * as stylex from '@stylexjs/stylex';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search as SearchIcon } from 'lucide-react';
import { useDeferredValue } from 'react';
import { useSearchParams } from 'react-router';
import { q } from '../api/queries';
import { GroupRow, PersonRow } from '../features/people';
import { PostCard } from '../features/PostCard';
import { Failed } from '../features/PostList';
import { Page } from '../layout/Page';
import { deckTheme } from '../theme/themes';
import { Card, Empty, Heading, inputStyle } from '../ui/controls';
import { RowsSkeleton } from '../ui/Skeleton';

const s = stylex.create({ box: { display: 'grid', gap: 14, maxWidth: 780, width: '100%', marginInline: 'auto' }, input: { minHeight: 52, marginTop: 14, maxWidth: 780, fontSize: 18, borderRadius: 12 } });

export default function Search() {
  const [params, setParams] = useSearchParams(), text = params.get('q') ?? '', late = useDeferredValue(text.trim());
  const { data, error } = useQuery({ ...q.search(late), enabled: !!late, placeholderData: keepPreviousData });
  const none = data && !data.people.length && !data.groups.length && !data.posts.length;
  return (
    <Page title="Pesquisar" above={<input type="search" autoFocus aria-label="Pesquisar pessoas, grupos e publicações" placeholder="Pessoas, grupos e publicações" value={text} onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} {...stylex.props(deckTheme, inputStyle, s.input)} />}>
      <div {...stylex.props(s.box)}>
        {!late ? <Card><Empty icon={SearchIcon} title="O que procuras?">Escreve um nome, uma cidade, um grupo ou uma palavra de uma publicação.</Empty></Card>
          : error ? <Failed error={error} /> : !data ? <Card><RowsSkeleton /></Card>
          : none ? <Card><Empty icon={SearchIcon} title={`Nada para “${late}”`}>Experimenta outra palavra. Os acentos não fazem diferença.</Empty></Card> : (
            <>
              {data.people.length > 0 && <><Heading>Pessoas</Heading><Card><ul>{data.people.map((p) => <PersonRow key={p.id} who={p} />)}</ul></Card></>}
              {data.groups.length > 0 && <><Heading>Grupos</Heading><Card><ul>{data.groups.map((g) => <GroupRow key={g.id} group={g} />)}</ul></Card></>}
              {data.posts.length > 0 && <><Heading>Publicações</Heading>{data.posts.map((p) => <PostCard key={p.id} post={p} />)}</>}
            </>
          )}
      </div>
    </Page>
  );
}
