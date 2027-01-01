// O que nasce da barra de baixo, na mesma peça: o botão + mostra o que se pode criar, e manter o dedo num separador mostra os atalhos dele.
import { Images, Bookmark, CalendarDays, CirclePlay, Compass, Phone, Search, Video } from 'lucide-react';
import { useEffect } from 'react';
import { t } from '../lib/i18n';
import { feel } from '../lib/touch';
import type { Item } from '../ui/Menu';
import { show } from '../ui/modal';
import { Liquido } from '../ui/Liquido';
import { openCommand } from './Command';
import { DO, used } from './commands';
import { openComposer } from './composer-state';

export type From = 'criar' | 'inicio' | 'explorar' | 'mensagens';
let open = false;
export function openQuick(from: From, seat?: DOMRect) { if (open) return; open = true; show((close) => <Quick from={from} seat={seat} onClose={() => { open = false; close(); }} />); }

function Quick({ from, seat, onClose }: { from: From; seat: DOMRect | undefined; onClose: () => void }) {
  const make = from === 'criar';
  const LISTS: Record<From, Item[]> = {
    criar: ['publicar', 'foto', 'historia', 'gravar', 'combinar', 'direto'].filter((id) => DO.some((x) => x.id === id)).map((id) => { const k = DO.find((x) => x.id === id)!; return { label: t(k.label), icon: k.icon, run: () => { used(id); k.run?.(); } }; }),
    inicio: [{ label: t('Recordações'), icon: Images, to: '/memorias' }, { label: t('Explorar'), icon: Compass, to: '/explorar' }, { label: t('Eventos'), icon: CalendarDays, to: '/eventos' }],
    explorar: [{ label: t('Vídeos'), icon: Video, to: '/videos' }, { label: t('Guardados'), icon: Bookmark, to: '/guardados' }, { label: t('Diretos'), icon: CirclePlay, to: '/diretos' }, { label: t('Gravar um vídeo'), icon: Video, run: () => openComposer('gravar') }],
    mensagens: [{ label: t('Chamadas recentes'), icon: Phone, run: () => void import('../features/msg-extras').then((m) => m.openCalls(), () => {}) }, { label: t('Procurar uma pessoa'), icon: Search, run: () => openCommand() }],
  };
  useEffect(() => { const nav = document.querySelector<HTMLElement>('[data-abas]'); feel('toque'); if (make) nav?.setAttribute('data-cria', ''); return () => { open = false; nav?.removeAttribute('data-cria'); }; }, []);
  return <Liquido at={seat ? { x: seat.left, y: seat.top, w: seat.width, h: seat.height } : { x: innerWidth / 2, y: innerHeight - 40, w: 0, h: 0 }} label={make ? t('Criar') : t('Atalhos')} items={LISTS[from]} onClose={onClose} />;
}
