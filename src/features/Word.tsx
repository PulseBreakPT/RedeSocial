// Quem reage quase sempre tem uma palavra a dizer: no telemóvel, o campo e três caras aparecem logo por baixo, uma vez.
import type { Post } from '../../core/types';
import { rpc } from '../api/backend';
import { touch, useDo, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { firstName } from '../lib/util';
import { Avatar } from '../ui/controls';
import { toast } from '../ui/toast';
import { INK } from './ink';
import './word.css';

const FACES = [['❤️', 'Coração'], ['👏', 'Palmas'], ['😂', 'A rir']] as const;
export default function Word({ post, write, done }: { post: Post; write: () => void; done: () => void }) {
  const me = useMe(), name = firstName(post.author.name);
  const say = useDo('comment', { done: (c) => { done(); toast(t('{name} já vai ver.', { name }), { action: { label: t('Anular'), run: () => void rpc('deleteComment', { id: c.id }).then(() => touch('posts'), (e: Error) => toast(e.message)) } }); } });
  return <div className="w-abre" data-fica style={INK}><div className="w-fila"><Avatar who={me} size={32} /><button type="button" className="w-campo" onClick={write}>{t('Diz algo a {name}', { name })}</button>{FACES.map(([face, label]) => <button key={face} type="button" className="w-cara" disabled={say.isPending} aria-label={t('Comentar com {cara}', { cara: t(label) })} onClick={() => say.mutate({ post: post.id, text: face })}>{face}</button>)}</div></div>;
}
