// O que vale para toda a gente: um aviso no topo das páginas e travões para um dia mau.
import { Megaphone, Pause, Play } from 'lucide-react';
import { useState } from 'react';
import type { In, Out } from '../../api/backend';
import { useDo, useGet, useMe } from '../../api/queries';
import { t } from '../../lib/i18n';
import { ago, fullDate, plural } from '../../lib/util';
import { ask } from '../../ui/ask';
import { Area, Button } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Line, Row, Select, Stack, Tag, Text } from '../../ui/kit';
import { show } from '../../ui/modal';
import { RowsSkeleton } from '../../ui/Skeleton';
import { Failed } from '../PostList';
import { Panel } from './kit';

type Site = Out<'getSite'>; type Id = In<'setBrake'>['id'];
const EFFECT: Record<Id, string> = { contas: 'Quem já cá está entra como sempre. Quem chega não consegue criar conta.', publicar: 'Ninguém publica, comenta nem conta histórias. As mensagens continuam.', ficheiros: 'Escreve-se à vontade, mas não se juntam fotografias, vídeos nem ficheiros.', diretos: 'Ninguém começa nem marca diretos. Os que estão a decorrer continuam.' };
const HOURS = [['1', '1 hora'], ['6', '6 horas'], ['24', '1 dia'], ['72', '3 dias'], ['168', '1 semana'], ['', 'Até eu o tirar']] as const, PAGES = [['', 'Sem ligação'], ['/eventos', 'Eventos'], ['/diretos', 'Diretos'], ['/grupos', 'Comunidades'], ['/ajuda', 'Ajuda'], ['/regras', 'Regras da comunidade'], ['/termos', 'Termos'], ['/privacidade', 'Política de privacidade'], ['/definicoes/seguranca', 'Segurança da conta']] as const;
const hours = (v: string) => (v ? { hours: Number(v) } : {}), end = (until?: number) => (until ? t('Acaba a {when}.', { when: fullDate(until) }) : t('Fica até alguém o tirar.'));

function Notice({ now, people, boss }: { now: Site['notice']; people: number; boss: boolean }) {
  const [text, setText] = useState(now?.text ?? ''), [href, setHref] = useState(now?.href ?? ''), [time, setTime] = useState('24'), go = useDo('setNotice', { ok: t('Feito.'), also: ['me'] }), v = text.trim();
  const send = async () => { if (await ask({ title: t('Mostrar a toda a gente?'), text: t('Aparece no topo de todas as páginas, a {n}.', { n: plural(people, 'pessoa', 'pessoas') }), yes: t('Mostrar') }) !== false) go.mutate({ text: v, ...(href && { href }), ...hours(time) }); };
  return <Panel title={t('Aviso a toda a gente')} sub={now ? `${t('À vista desde {when}, por {name}.', { when: ago(now.at), name: now.by.name })} ${end(now.until)}` : t('Não há nenhum aviso à vista.')}>
    {!boss ? now && <p className="ak-like">{now.text}</p> : <Stack><Area label={t('O que queres dizer')} hint={t('Curto e claro. Cada pessoa pode fechá-lo depois de o ler.')} value={text} maxLength={200} onChange={(e) => setText(e.target.value)} /><Select label={t('Levar a')} value={href} onChange={setHref} options={PAGES.map(([k, n]) => [k, t(n)])} /><Select label={t('Durante')} value={time} onChange={setTime} options={HOURS.map(([k, n]) => [k, t(n)])} />{v && <><Text kind="small">{t('Vai aparecer assim:')}</Text><p className="ak-like">{v}</p></>}<Line gap={8} wrap><Button variant="primary" icon={Megaphone} disabled={go.isPending || v.length < 5} onClick={() => void send()}>{now ? t('Trocar o aviso') : t('Mostrar o aviso')}</Button>{now && <Button variant="danger" disabled={go.isPending} onClick={() => { setText(''); go.mutate({ text: '' }); }}>{t('Tirar o aviso')}</Button>}</Line></Stack>}
  </Panel>;
}
function Stop({ b, onClose }: { b: Site['brakes'][number]; onClose: () => void }) { const [why, setWhy] = useState(''), [time, setTime] = useState('1'), go = useDo('setBrake', { ok: t('Está em pausa.'), also: ['me'], done: onClose }); return <Dialog title={t(b.name)} onClose={onClose} foot={<Button variant="no" icon={Pause} disabled={go.isPending || why.trim().length < 5} onClick={() => go.mutate({ id: b.id, on: true, why: why.trim(), ...hours(time) })}>{t('Pôr em pausa')}</Button>}><Stack><Text>{t(EFFECT[b.id])}</Text><Area label={t('Porquê')} hint={t('É isto que as pessoas vão ler.')} value={why} maxLength={200} onChange={(e) => setWhy(e.target.value)} /><Select label={t('Durante')} value={time} onChange={setTime} options={HOURS.map(([k, n]) => [k, t(k ? n : 'Até eu a tirar')])} /></Stack></Dialog>; }
export function Control() {
  const me = useMe(), boss = me.role === 'admin', { data: d, error } = useGet('getSite'), go = useDo('setBrake', { ok: t('Voltou ao normal.'), also: ['me'] }); if (error) return <Failed error={error} />; if (!d) return <RowsSkeleton />;
  return <div className="ak-two"><Notice key={d.notice?.at ?? 0} now={d.notice} people={d.people} boss={boss} />
    <Panel title={t('Pausas')} sub={t('Para um dia mau: um ataque de contas falsas, uma avaria. A equipa continua a poder publicar.')}><ul>{d.brakes.map((b) => <Row key={b.id} flat title={t(b.name)} sub={b.forced ? t('Inscrições fechadas pela configuração de arranque. A pausa administrativa mantém-se, se existir.') : b.on ? `${b.on.text}, ${b.on.by.name}, ${ago(b.on.at)}. ${b.on.until ? t('Acaba a {when}.', { when: fullDate(b.on.until) }) : t('Sem fim marcado.')}` : t(EFFECT[b.id])}>{b.on || b.forced ? <Tag blue icon={Pause}>{t('Em pausa')}</Tag> : <Tag>{t('A funcionar')}</Tag>}{boss && (b.on ? !b.forced && <Button small variant="yes" icon={Play} disabled={go.isPending} onClick={() => go.mutate({ id: b.id, on: false, why: '' })}>{t('Voltar ao normal')}</Button> : <Button variant="no" small onClick={() => show((close) => <Stop b={b} onClose={close} />)}>{b.forced ? t('Pôr também em pausa administrativa') : t('Pôr em pausa')}</Button>)}</Row>)}</ul>{!boss && <Text kind="small">{t('Só a administração muda isto.')}</Text>}</Panel>
  </div>;
}
