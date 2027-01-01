// A mesma faixa dá acesso às histórias e às conversas com amigos online.
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useGet, useMe } from '../../api/queries';
import { t } from '../../lib/i18n';
import { saving, usePrefs } from '../../lib/prefs';
import type { Person } from '../../../core/types';
import { useOpenChat } from '../people';
import { WeatherNow } from '../Weather';
import { calm, firstName } from '../../lib/util';
import { Avatar, Icon, IconButton } from '../../ui/controls';
import { tiltRail } from '../../ui/gesture';
import { openReels, openStoryMaker } from '../Stories';
import { StoryPreview } from './StoryPreview';
import { StoryButton } from './StoryButton';

export function Stories({ here, showContacts, onChange }: { here: Person[]; showContacts?: boolean; onChange?: (show: boolean) => void }) {
  const [local, setLocal] = useState(false), chat = useOpenChat();
  const contacts = showContacts ?? local, setContacts = onChange ?? setLocal;
  const online = contacts && here.length > 0;
  useEffect(() => { if (contacts && !online) setContacts(false); }, [contacts, online, setContacts]);
  const me = useMe(), { data: reels, isError, refetch } = useGet('getReels', {}), mine = reels?.some((r) => r.author.id === me.id), unseen = reels?.filter((r) => r.author.id !== me.id).reduce((n, r) => n + r.stories.filter((k) => !k.seen).length, 0) ?? 0, tally = unseen > 0 && <> <b aria-label={t('{n} por ver', { n: unseen })}>{unseen}</b></>, row = useRef<HTMLDivElement>(null);
  const saveData = saving(usePrefs());
  const empty = !online && (reels?.length === 0 || (!reels && isError));
  // As setas só existem para quem usa rato, e só do lado para onde há mais pessoas.
  const box = useCallback((el: HTMLDivElement | null) => {
    if (!el) return; row.current = el; const off = tiltRail(el), wrap = el.parentElement!, look = () => { wrap.toggleAttribute('data-antes', el.scrollLeft > 8); wrap.toggleAttribute('data-depois', el.scrollLeft < el.scrollWidth - el.clientWidth - 8); }, size = new ResizeObserver(look);
    size.observe(el); if (el.lastElementChild) size.observe(el.lastElementChild); look(); el.addEventListener('scroll', look, { passive: true }); return () => { off?.(); size.disconnect(); el.removeEventListener('scroll', look); };
  }, [here.length, reels?.length]), move = (d: 1 | -1) => row.current?.scrollBy({ left: d * row.current.clientWidth * 0.72, behavior: calm() ? 'auto' : 'smooth' });
  return (
    <div className="j-largo" data-leve={saveData || undefined} data-so={empty || undefined} data-historias={!online || undefined}>
      <div className="j-topo">
        {here.length ? <div data-ui-chrome role="group" aria-label={t('Histórias e amigos online')}>
          <button type="button" aria-pressed={!online} onClick={() => setContacts(false)}>{t('Histórias')}{tally}</button>
          <button type="button" aria-pressed={online} onClick={() => setContacts(true)}>{t('Online')} <b>{here.length}</b></button>
        </div> : <strong data-ui-chrome>{t('Histórias')}{tally}</strong>}
        <WeatherNow />
      </div>
      <div key={online ? 'online' : empty ? 'vazia' : reels ? 'com' : 'sem'} ref={box} role="group" aria-label={online ? t('Amigos online') : t('Histórias')} className="j-fila">
        {online ? here.map(p => (
          <button key={p.id} type="button" className="j-janela" aria-label={t('Falar com {name}', { name: p.name })} onClick={() => void chat(p.id)}>
            <span className="j-mais"><Avatar who={p} size={60} presence /></span>
            <span className="j-nome"><b>{firstName(p.name)}</b></span>
          </button>
        )) : <>
          <button type="button" className="j-janela j-criar" aria-label={mine ? t('Juntar à tua história') : t('Criar história')} onClick={() => openStoryMaker()}><span className="j-previa" aria-hidden><Avatar who={me} size={60} /><i><Icon as={Plus} size={16} /></i></span><span className="j-nome"><b>{mine ? t('Juntar') : t('Criar')}</b></span></button>
          {!reels && isError && <button className="j-repetir" type="button" aria-label={t('Histórias indisponíveis. Tentar outra vez')} onClick={() => void refetch()}>{t('Tentar outra vez')}</button>}
          {!reels && !isError && Array.from({ length: 9 }, (_, i) => <span key={i} className="j-janela j-osso"><span className="j-aro" /><span className="j-nome" /></span>)}
          {reels?.map((r, i) => <StoryButton key={r.author.id} reel={r} onClick={() => openReels(reels, i)}><StoryPreview reel={r} saveData={saveData} /></StoryButton>)}
        </>}
      </div>
      <span className="j-seta"><IconButton label={online ? t('Amigos anteriores') : t('Histórias anteriores')} icon={ChevronLeft} onClick={() => move(-1)} /></span><span className="j-seta" data-d><IconButton label={online ? t('Mais amigos') : t('Mais histórias')} icon={ChevronRight} onClick={() => move(1)} /></span>
    </div>
  );
}
