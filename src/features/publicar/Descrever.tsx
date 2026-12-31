// Descrever as fotografias todas de seguida, com cada uma à vista: em vez de um aviso que manda para trás, o campo para o fazer.
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import type { MediaUse } from '../../../core/types';
import { t } from '../../lib/i18n';
import { Area, Button, Icon } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Photo, Still } from '../../ui/media';
import { show } from '../../ui/modal';
import { INK } from '../ink';
import './compor.css';

interface Ask { media: MediaUse[]; /** A que se tocou. */ start?: string | undefined; save: (alt: Map<string, string>) => void; /** Vindo do botão de publicar: diz o que se segue. */ next?: ((alt: Map<string, string>) => void) | undefined; go?: string | undefined }
function Describe({ media, start, save, next, go, onClose }: Ask & { onClose: () => void }) {
  const [alt, setAlt] = useState(() => new Map(media.map((m) => [m.id, m.alt ?? '']))), said = (id: string) => !!alt.get(id)?.trim();
  const [at, setAt] = useState(() => Math.max(0, media.findIndex((m) => (start ? m.id === start : !m.alt?.trim())))), m = media[at]!, done = media.filter((k) => said(k.id)).length, n = media.length;
  const close = () => { save(alt); onClose(); };
  return <Dialog title={n > 1 ? t('Descrever as fotografias') : t('Descrever a fotografia')} onClose={close} foot={<>
    {n > 1 && <span className="cp-feitas">{t('{n} de {total} descritas', { n: done, total: n })}</span>}
    {next ? <Button variant="primary" onClick={() => { save(alt); onClose(); next(alt); }}>{done === n ? go : t('{acao} assim', { acao: go ?? '' })}</Button> : <Button variant="primary" onClick={close}>{t('Pronto')}</Button>}
  </>}>
    <div className="cp-descrever" style={INK}>
      <div className="cp-grande">{m.kind === 'video' ? <Still key={m.id} m={m} /> : <Photo key={m.id} id={m.id} alt="" filter={m.filter} whole lazy={false} />}
        {n > 1 && <><button type="button" aria-label={t('Anterior')} disabled={!at} onClick={() => setAt(at - 1)}><Icon as={ChevronLeft} size={20} /></button><button type="button" data-d aria-label={t('Seguinte')} disabled={at === n - 1} onClick={() => setAt(at + 1)}><Icon as={ChevronRight} size={20} /></button></>}</div>
      <Area key={m.id} label={t('O que se vê?')} hint={t('Uma frase chega: quem está, onde, o que se passa. É o que ouve quem usa um leitor de ecrã.')} rows={2} maxLength={500} value={alt.get(m.id) ?? ''} onChange={(e) => setAlt(new Map(alt).set(m.id, e.target.value))} />
      {n > 1 && <ul>{media.map((k, i) => <li key={k.id}><button type="button" aria-label={`${t('Fotografia {n} de {total}', { n: i + 1, total: n })}, ${said(k.id) ? t('descrita') : t('por descrever')}`} aria-current={i === at || undefined} onClick={() => setAt(i)}>{k.kind === 'video' ? <Still m={k} /> : <Photo id={k.id} filter={k.filter} lazy={false} />}{said(k.id) && <i><Icon as={Check} size={14} /></i>}</button></li>)}</ul>}
    </div>
  </Dialog>;
}
export const openDescribe = (a: Ask) => show((close) => <Describe {...a} onClose={close} />);
