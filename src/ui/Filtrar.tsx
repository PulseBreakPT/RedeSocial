// A procura e um só botão para o resto. Os filtros abrem por baixo, e o botão diz quantos estão ligados.
import { SlidersHorizontal } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { t } from '../lib/i18n';
import { Button } from './controls';
import { Stack } from './kit';
import './filtrar.css';

export function Filtrar({ search, n, clear, children }: { /** O campo de procura, se houver. */ search?: ReactNode; /** Quantos filtros estão ligados. */ n: number; clear?: () => void; children: ReactNode }) {
  const [open, setOpen] = useState(false), id = useId();
  return <Stack gap={12}><div className="ft-linha">{search ?? <span />}<Button icon={SlidersHorizontal} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>{n ? t('Filtros ({n})', { n }) : t('Filtros')}</Button></div>
    <div id={id} hidden={!open} className="ft-folha">{open && <Stack gap={12}>{children}</Stack>}</div>
    {n > 0 && clear && <div><Button small variant="text" onClick={clear}>{t('Tirar os filtros')}</Button></div>}</Stack>;
}
