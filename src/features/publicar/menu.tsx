// As ações de uma publicação. Só chegam quando alguém vai abrir o menu: no Início não pesam a quem só lê.
import { Archive, Ban, BellRing, BookmarkPlus, ChartNoAxesColumn, Clapperboard, ClipboardCopy, Columns2, Copy, Ellipsis, Flag, Info, MessageSquareWarning, Music, PenLine, Pin, PinOff, Quote, Repeat2, ScrollText, SendHorizontal, Settings2, ThumbsDown, Trash2, UserRound, Volume2, VolumeX } from 'lucide-react';
import type { Post } from '../../../core/types';
import { fire, touch } from '../../api/queries';
import { openComposer } from '../../layout/composer-state';
import { t } from '../../lib/i18n';
import { hidePost, later } from '../../lib/later';
import { copy, firstName, fullDate } from '../../lib/util';
import { ask } from '../../ui/ask';
import type { Items } from '../../ui/Menu';
import { toast } from '../../ui/toast';
import { joined } from '../call-state';
import { AUDIENCE, linkOf, type Acts, openReport } from '../PostCard';

const offline = () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.'));
const mais = (go: (m: typeof import('../PostMore')) => void) => void import('../PostMore').then(go, offline);
const ajustes = (go: (m: typeof import('../PostExtra')) => void) => void import('../PostExtra').then(go, offline);

/** Ações de uma publicação, conforme quem a vê. */
export function postItems(p: Post, { me, set, del, bond, untag }: Acts): Items {
  const mine = p.author.id === me.id, inside = mine || p.co.some((x) => x.id === me.id);
  const act = (what: Parameters<typeof set.mutate>[0]['do'], ok: string) => ({ run: () => set.mutate({ id: p.id, do: what }, { onSuccess: () => toast(ok) }) });
  return [
    { tile: true, label: t('Copiar ligação'), icon: Copy, run: () => void copy(linkOf(p)).then((ok) => toast(ok ? t('Ligação copiada.') : linkOf(p))) }, { tile: true, label: t('Coleções'), icon: BookmarkPlus, run: () => mais((m) => m.openBoxes(p)) }, p.status === 'publicado' && { tile: true, label: t('Lembrar-me'), note: p.remind ? t('Marcado para {when}', { when: fullDate(p.remind) }) : undefined, icon: BellRing, on: !!p.remind, run: () => mais((m) => m.openRemind(p)) }, !!p.text && 'speechSynthesis' in window && { tile: true, label: t('Ouvir'), icon: Volume2, run: () => mais((m) => m.listen(p)) },
    mine && p.status === 'publicado' && !p.short && { label: p.chain ? t('Continuar o fio') : t('Continuar num fio'), note: p.chain ? undefined : t('Junta outra parte a esta publicação'), icon: ScrollText, run: () => openComposer('texto', { after: p }) },
    p.canDuet && { label: t('Fazer um dueto'), note: t('O teu vídeo ao lado deste'), icon: Columns2, run: () => openComposer('frases', { duet: p }) }, p.sound && (p.canDuet || !p.sound.original) && { label: t('Usar este som'), icon: Music, run: () => openComposer('frases', { sound: p }) },
    joined.get()?.talk && (p.words || p.media.some((m) => m.kind === 'video')) && { label: t('Ver em conjunto na chamada'), icon: Clapperboard, run: () => { const at = joined.get()!; fire('watchTogether', { id: at.id, post: p.id, playing: true, pos: 0 }); joined.set({ ...at, small: false }); } },
    mine && { label: t('Editar'), icon: PenLine, run: () => openComposer('texto', { edit: p }) },
    mine && p.status === 'publicado' && (p.pinned ? { label: t('Soltar do perfil'), icon: PinOff, ...act('desafixar', t('Já não está fixada.')) } : { label: t('Fixar no perfil'), icon: Pin, ...act('fixar', t('Fixada no teu perfil.')) }),
    mine && !p.group && !p.chain?.n && { label: t('Quem pode ver'), note: t(AUDIENCE[p.audience][0]), icon: AUDIENCE[p.audience][1], run: () => ajustes((m) => m.openAudience(p)) },
    mine && { label: t('Mais ajustes'), note: t('Comentários, reações, marcar pessoas, duplicar…'), icon: Settings2, run: () => ajustes((m) => m.openAdjust(p)) },
    mine && p.poll && !p.poll.closed && p.status === 'publicado' && { label: t('Fechar a sondagem'), icon: ChartNoAxesColumn, run: () => ajustes((m) => void m.endPoll(p, () => set.mutate({ id: p.id, do: 'encerrar' }, { onSuccess: () => toast(t('A sondagem já está fechada.')) }))) },
    mine && p.status === 'publicado' && { label: t('Arquivar'), icon: Archive, ...act('arquivar', t('Está arquivada. Agora só tu a vês.')) },
    mine && (p.status === 'arquivado' || p.status === 'rascunho' || p.status === 'agendado') && { label: t('Publicar agora'), icon: SendHorizontal, ...act('publicar', t('Já está publicada.')) },
    !mine && p.status === 'publicado' && { label: t('Porque estou a ver isto?'), icon: Info, run: () => mais((m) => m.openWhy(p)) },
    !mine && { label: t('Não me interessa'), icon: ThumbsDown, run: () => { fire('notInterested', { id: p.id }); toast(t('Combinado, vais ver menos coisas destas.'), { action: { label: t('Voltar atrás'), run: () => { fire('notInterested', { id: p.id, undo: true }); touch('posts'); } } }); } },
    !mine && { label: t('Silenciar {name}', { name: firstName(p.author.name) }), note: t('Deixas de ver o que publica, sem que saiba'), icon: VolumeX, run: () => bond.mutate({ who: p.author.id, kind: 'silencia', on: true }, { onSuccess: () => toast(t('Combinado, já não vês. Se mudares de ideias, está nas definições.'), { action: { label: t('Só por 7 dias'), run: () => bond.mutate({ who: p.author.id, kind: 'silencia', on: true, days: 7 }) } }) }) },
    !mine && (p.co.some((x) => x.id === me.id) || p.media.some((m) => m.people?.some((x) => x.person.id === me.id))) && { label: t('Tirar o meu nome'), icon: UserRound, run: () => untag.mutate({ id: p.id }) },
    p.group && p.canModerate && (p.pinned ? { label: t('Soltar do topo da comunidade'), icon: PinOff, ...act('soltarDoGrupo', t('Já não está no topo.')) } : { label: t('Fixar no topo da comunidade'), icon: Pin, ...act('fixarNoGrupo', t('Fixada no topo.')) }),
    { label: t('Outras opções'), note: t('Copiar texto, ver quem republicou…'), icon: Ellipsis, more: [
    !!p.text && { label: t('Copiar texto'), icon: ClipboardCopy, run: () => void copy(p.text).then((ok) => toast(ok ? t('Texto copiado.') : t('Não deu para copiar.'))) }, p.saved && { label: p.savedNote ? t('Mudar a tua nota') : t('Escrever uma nota para ti'), note: t('Só tu a lês'), icon: PenLine, run: () => mais((m) => m.openMine(p)) },
    p.quote?.author.id === me.id && {label:'Retirar a minha publicação desta citação', icon: Quote, run:async()=>{if(await ask({title:'Retirar a citação?',text:'As palavras da outra pessoa ficam.',yes:'Retirar'})) fire('detachQuote',{id:p.id});}},
    p.reposts > 0 && { label: t('Ver quem republicou'), icon: Repeat2, run: () => mais((m) => m.openReposts(p)) },
    p.audience === 'publico' && { label: t('Notas da comunidade'), icon: MessageSquareWarning, run: () => mais((m) => m.openNotes(p)) },
    ] },
    inside || !p.group ? false : p.canModerate && { label: t('Tirar da comunidade'), icon: Ban, danger: true, run: async () => { const reason=await ask({title:'Tirar esta publicação?',field:{label:'Razão a enviar ao autor',min:4,max:300},yes:'Tirar',danger:true}); if(reason) del.mutate({id:p.id,reason}); } },
    !mine && { label: t('Denunciar'), icon: Flag, danger: true, run: () => openReport('publicacao', p.id, p.author) },
    mine && { label: t('Apagar'), icon: Trash2, danger: true, run: async () => { if (!location.pathname.endsWith(`/p/${p.id}`)) return later(t('Publicação apagada.'), () => fire('deletePost', { id: p.id }), hidePost(p.id)); if (await ask({ title: t('Apagar publicação?'), text: t('Desaparece para toda a gente, com os comentários e as reações. Depois não dá para voltar atrás.'), yes: t('Apagar'), danger: true })) del.mutate({ id: p.id }); } },
  ];
}
