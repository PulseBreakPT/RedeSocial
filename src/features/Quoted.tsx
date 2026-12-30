// A publicação que se cita, com quem a fez, o texto e as fotografias. Usa-se no cartão e, sem ligação, enquanto se escreve a citação.
import type { Post } from '../../core/types';
import { t } from '../lib/i18n';
import { ago } from '../lib/util';
import { Avatar, Go } from '../ui/controls';
import { Photo, Still } from '../ui/media';
import { INK } from './ink';
import './quoted.css';

/** Entre o retrato quase quadrado e a panorâmica: uma citação nunca ocupa mais do que a publicação. */
const shape = (m: Post['media'][number]) => (m.w && m.h ? Math.min(2.2, Math.max(1.1, m.w / m.h)) : 1.5);
export function Quoted({ post, plain }: { post: Post | null; /** Só para ver: não leva à publicação. */ plain?: boolean }) {
  if (!post) return <div className="q-cartao" style={INK}><p className="q-corpo q-leve">{t('Esta publicação já não está cá.')}</p></div>;
  // O aviso de quem publicou vale também aqui: o que ele tapa só se vê na publicação.
  const veil = post.sensitive && (post.media.length > 0 || post.words || post.warn), looks = veil ? [] : post.media.filter((m) => m.kind === 'foto' || m.kind === 'video'), shown = looks.slice(0, 2);
  const said = veil && post.warn ? '' : post.text || (veil ? '' : post.words?.lines.join(' ') ?? ''), other = veil ? post.warn ?? t('Pode incomodar alguém') : !said && !looks.length ? (post.poll ? t('Sondagem') : post.media.length ? t('Áudio ou documento') : '') : '';
  const body = <>
    <span className="q-corpo"><span className="q-quem"><Avatar who={post.author} size={24} /><strong>{post.author.name}</strong><span className="q-leve">{ago(post.at)}</span></span>{said && <span className="q-texto">{said}</span>}{other && <span className="q-leve">{other}</span>}</span>
    {shown.length > 0 && <span className="q-fotos" style={{ aspectRatio: shown.length > 1 ? '2' : String(shape(shown[0]!)) }}>{shown.map((m, i) => <span key={m.id}>{m.kind === 'video' ? <Still m={m} /> : <Photo id={m.id} tom={m.tom} alt={m.alt} filter={m.filter} />}{i === 1 && looks.length > 2 && <b>+{looks.length - 2}</b>}</span>)}</span>}
  </>;
  return plain ? <div className="q-cartao" style={INK}>{body}</div> : <div className="q-cartao" style={INK}><Go to={`/p/${post.id}`}>{body}</Go></div>;
}
