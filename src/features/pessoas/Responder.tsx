// Responder a um aviso sem sair da lista: a um comentário, ou a quem faz anos. Só se descarrega quando se carrega em «Responder».
import { SendHorizontal } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { Notice } from '../../../core/types';
import { useDo, useGetIf, useMe } from '../../api/queries';
import { t } from '../../lib/i18n';
import { clearCommentDraft, commentDrafts, saveCommentDraft, sessionDraftEpoch } from '../../lib/sessionDrafts';
import { firstName } from '../../lib/util';
import { Avatar, Go, IconButton } from '../../ui/controls';
import { Sr } from '../../ui/kit';
import { offerCare } from '../Amparo';
import { readRules, sureToSay, sureToShow } from '../cuidado';
import { INK } from '../ink';
import type { Target } from './alvo';
import './responder.css';

/** O texto é o mesmo rascunho da página da publicação: começa-se aqui e acaba-se lá, ou ao contrário. */
export default function Responder({ n, to, done, onClose }: { n: Notice; to: Target; /** Ficou dito: o quê. */ done: (text: string) => void; onClose: () => void }) {
  const me = useMe(), a = n.who[0], name = firstName(a?.name ?? ''), wish = to.kind === 'anos', key = JSON.stringify([me.id, wish ? 'anos' : to.post, wish ? a?.id : to.comment]), epoch = sessionDraftEpoch(), draft = commentDrafts.use().get(key), text = draft?.text ?? '';
  const { data: post } = useGetIf(!wish, 'getPost', { id: wish ? '-' : to.post }), comment = useDo('comment'), greet = useDo('wish'), box = useRef<HTMLTextAreaElement>(null), [busy, setBusy] = useState(false), write = (v: string) => saveCommentDraft(epoch, key, v);
  useEffect(() => { if (wish && !draft) write(t('Parabéns, {name}!', { name })); const el = box.current; el?.focus(); el?.setSelectionRange(el.value.length, el.value.length); }, []);
  // O campo cresce com o que se escreve, até meia dúzia de linhas.
  useEffect(() => { const el = box.current; if (!el) return; el.style.height = 'auto'; el.style.height = `${Math.min(168, el.scrollHeight)}px`; }, [text]);
  const send = async () => {
    const said = text.trim(); if (!said || busy || !a) return; setBusy(true);
    try {
      if (wish) await greet.mutateAsync({ who: a.id, text: said });
      else {
        // As mesmas perguntas que a página faz antes de um comentário sair.
        if (post?.group && !await readRules(post.group.id)) return;
        if (!await sureToSay(said, t('Comentar na mesma')) || (post?.audience !== 'amigos' && post?.audience !== 'proximos' && !await sureToShow(said, t('Comentar na mesma')))) return;
        await comment.mutateAsync({ post: to.post, text: said, parent: to.comment });
      }
      if (epoch !== sessionDraftEpoch()) return; clearCommentDraft(epoch, key, commentDrafts.get().get(key)); offerCare(said); done(said);
    } catch { /* useDo já disse o que falhou, e o que se escreveu fica no campo. */ } finally { setBusy(false); }
  };
  const keys = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); } if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !matchMedia('(pointer: coarse)').matches) { e.preventDefault(); void send(); } };
  return <form className="ps-resposta" style={INK} onSubmit={(e) => { e.preventDefault(); void send(); }}>
    <Avatar who={me} size={32} /><label><Sr>{wish ? t('A tua mensagem para {name}', { name }) : t('A tua resposta a {name}', { name })}</Sr><textarea ref={box} rows={1} maxLength={wish ? 500 : 2000} value={text} placeholder={wish ? t('Escreve a {name}…', { name }) : t('Responde a {name}…', { name })} onChange={(e) => write(e.target.value)} onKeyDown={keys} /></label>
    <IconButton label={t('Enviar')} icon={SendHorizontal} type="submit" size={20} disabled={!text.trim() || busy} aria-busy={busy} data-manda="" />
  </form>;
}
/** O que ficou dito, no lugar do botão. */
export const Dito = ({ text, to }: { text: string; to: string }) => <Go to={to} className="ps-dito" ground={INK}><small>{t('Respondeste')}</small><span>{text}</span></Go>;
