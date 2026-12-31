// A publicação com imagem, num ecrã largo: a imagem inteira em fundo preto. A conversa fica ao lado, na página.
import { ChevronLeft, ChevronRight, Expand, ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Post } from '../../core/types';
import { t } from '../lib/i18n';
import { borrowed } from '../lib/mini';
import { Icon } from '../ui/controls';
import { Photo, Video } from '../ui/media';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import './palco.css';

/** O que se vê no palco: fotografias e vídeos, sem os ficheiros. */
export const stageOf = (p: Post) => p.sensitive || p.words || p.duet !== undefined ? [] : p.media.filter((m) => m.kind === 'foto' || m.kind === 'video');
export function Palco({ post, onBack }: { post: Post; onBack: () => void }) {
  const list = stageOf(post), [at, setAt] = useState(0), i = Math.min(at, list.length - 1), m = list[i]!, step = (d: number) => setAt((i + d + list.length) % list.length);
  useEffect(() => { if (list.length < 2) return; const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest('input, textarea, dialog, [role=menu], video')) return; if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); });
  const big = () => void import('../ui/Lightbox').then(({ Lightbox }) => show((close) => <Lightbox media={list} start={i} of={post} onClose={close} />), () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.')));
  return <section className="t-palco" aria-label={t('Imagem da publicação')} style={m.w && m.h ? { aspectRatio: `${m.w} / ${m.h}` } : undefined}>
    {m.kind === 'foto' ? <><span aria-hidden className="t-luz"><Photo id={m.id} lazy={false} /></span><button key={m.id} type="button" className="t-foto" aria-label={m.alt ? t('Ampliar: {alt}', { alt: m.alt }) : t('Ampliar a fotografia')} onClick={big}><Photo id={m.id} tom={m.tom} alt={m.alt ?? ''} {...(m.filter && { filter: m.filter })} whole lazy={false} /></button></> : <div key={m.id} className="t-foto"><Video m={m} whole ratio={false} sound={borrowed(post)} /></div>}
    <button type="button" className="t-r" data-canto="voltar" aria-label={t('Voltar atrás')} data-dica={t('Voltar atrás')} onClick={onBack}><Icon as={ArrowLeft} size={22} /></button>
    {m.kind === 'foto' && <button type="button" className="t-r" data-canto="ampliar" aria-label={t('Ver em ecrã inteiro')} data-dica={t('Ver em ecrã inteiro')} onClick={big}><Icon as={Expand} size={20} /></button>}
    {list.length > 1 && <><button type="button" className="t-r" data-canto="antes" aria-label={t('Imagem anterior')} onClick={() => step(-1)}><Icon as={ChevronLeft} /></button><button type="button" className="t-r" data-canto="depois" aria-label={t('Imagem seguinte')} onClick={() => step(1)}><Icon as={ChevronRight} /></button>
      <div className="t-provas" role="group" aria-label={t('Imagens')}>{list.map((x, k) => <button key={x.id} type="button" aria-label={t('Imagem {n} de {total}', { n: k + 1, total: list.length })} aria-current={k === i || undefined} onClick={() => setAt(k)}>{x.kind === 'foto' ? <Photo id={x.id} lazy={false} /> : <span>{k + 1}</span>}</button>)}</div></>}
  </section>;
}
