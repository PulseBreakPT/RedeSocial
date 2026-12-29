// A faixa de histórias do início: só a cara de cada pessoa, sem pré-visualização, primeiro as que faltam ver.
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useCallback, useRef } from 'react';
import { useGet, useMe } from '../../api/queries';
import { t } from '../../lib/i18n';
import { calm } from '../../lib/util';
import { Avatar, Icon, IconButton } from '../../ui/controls';
import { tiltRail } from '../../ui/gesture';
import { openReels, openStoryMaker } from '../Stories';
import { Window } from './Cover';

export function Stories() {
  const me = useMe(), { data: reels } = useGet('getReels', {}), mine = reels?.some((r) => r.author.id === me.id), row = useRef<HTMLDivElement>(null);
  // As setas só existem para quem usa rato, e só do lado para onde ainda há janelas.
  const box = useCallback((el: HTMLDivElement | null) => {
    if (!el) return; row.current = el; const off = tiltRail(el), wrap = el.parentElement!, look = () => { wrap.toggleAttribute('data-antes', el.scrollLeft > 8); wrap.toggleAttribute('data-depois', el.scrollLeft < el.scrollWidth - el.clientWidth - 8); }, size = new ResizeObserver(look);
    size.observe(el); if (el.lastElementChild) size.observe(el.lastElementChild); el.addEventListener('scroll', look, { passive: true }); return () => { off?.(); size.disconnect(); el.removeEventListener('scroll', look); };
  }, []), move = (d: 1 | -1) => row.current?.scrollBy({ left: d * row.current.clientWidth * 0.72, behavior: calm() ? 'auto' : 'smooth' });
  return (
    <div className="j-largo" data-so={reels?.length === 0 || undefined}>
      <div key={reels ? 'com' : 'sem'} ref={box} role="group" aria-label={t('Histórias')} className="j-fila">
        <button type="button" className="j-janela j-criar" aria-label={t('Criar história')} onClick={() => openStoryMaker()}><span className="j-mais"><Avatar who={me} size={64} px={24} seal={<i><Icon as={Plus} size={16} /></i>} /></span><span className="j-nome"><b>{!reels?.length && reels ? t('Criar história') : mine ? t('Juntar') : t('A tua')}</b></span></button>
        {!reels && Array.from({ length: 9 }, (_, i) => <span key={i} className="j-janela j-osso"><span className="j-aro" /><span className="j-nome" /></span>)}
        {reels?.map((r, i) => <Window key={r.author.id} reel={r} onClick={() => openReels(reels, i)} />)}
      </div>
      <span className="j-seta"><IconButton label={t('Histórias anteriores')} icon={ChevronLeft} onClick={() => move(-1)} /></span><span className="j-seta" data-d><IconButton label={t('Mais histórias')} icon={ChevronRight} onClick={() => move(1)} /></span>
    </div>
  );
}
