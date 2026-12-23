import * as stylex from '@stylexjs/stylex';
import { useQuery } from '@tanstack/react-query';
import { Check, Link2 } from 'lucide-react';
import { useState } from 'react';
import { useHref } from 'react-router';
import { q, useSend } from '../api/queries';
import { sendMessage } from '../api/server';
import type { Post } from '../api/types';
import { c } from '../theme/tokens.stylex';
import { Avatar, Button } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { RowsSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';

const s = stylex.create({
  row: { display: 'flex', alignItems: 'center', gap: 12, minHeight: 60, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: c.rule },
  name: { flexGrow: 1, fontWeight: 650 },
  copy: { marginBottom: 12 },
});

export function ShareDialog({ post, onClose }: { post: Post; onClose: () => void }) {
  const { data: people } = useQuery(q.people), url = new URL(useHref(`/publicacao/${post.id}`), location.origin).href;
  const send = useSend((to: string) => sendMessage(to, { text: `${post.author.name}: “${post.text.slice(0, 140)}”\n${url}` }), 'chats');
  const [sent, setSent] = useState<string[]>([]);
  const copy = () => navigator.clipboard.writeText(url).then(() => toast('Ligação copiada.'), () => toast('O navegador não deixou copiar a ligação.'));
  return (
    <Dialog title="Enviar publicação" onClose={onClose}>
      <Button icon={Link2} full style={s.copy} onClick={copy}>Copiar ligação</Button>
      {!people && <RowsSkeleton />}
      <ul>
        {people?.filter((p) => p.friendship === 'amigo').map((p) => (
          <li key={p.id} {...stylex.props(s.row)}>
            <Avatar who={p} presence /><span {...stylex.props(s.name)}>{p.name}</span>
            {sent.includes(p.id) ? <Button small disabled icon={Check}>Enviada</Button>
              : <Button small aria-label={`Enviar a ${p.name}`} onClick={() => send.mutate(p.id, { onSuccess: () => setSent((x) => [...x, p.id]) })}>Enviar</Button>}
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
