// Criar ou editar uma comunidade. Só se descarrega quando se abre.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { PAGES, pageOf, type PageKind } from '../../core/paginas';
import type { Group } from '../../core/types';
import type { In } from '../api/backend';
import { useDo } from '../api/queries';
import { t } from '../lib/i18n';
import { pick, send } from '../lib/media';
import { Area, Button, Field } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Select, Stack, Switch, Text, Wrong } from '../ui/kit';
import { Segments } from '../ui/Segments';
import { Words } from '../ui/WordsField';
import { toast } from '../ui/toast';
import { Mold } from './FloorPicker';

export function GroupForm({ g, name, done, onClose, page = !!g && !!pageOf(g) }: { name: string; /** Página de artista, clube ou projeto: só a equipa publica, os outros seguem. */ page?: boolean; g?: Group | undefined; done?: ((id: string) => void) | undefined; onClose: () => void }) {
  const saving = useRef(false), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const leave = () => { if (!alive.current) return; alive.current = false; onClose(); };
  const [f, setF] = useState<In<'createGroup'>>({ question:g?.question??'',excluded:g?.excluded??'',name: g?.name ?? name, about: g?.about ?? '', topic: g?.topic ?? (page ? PAGES.artista : ''), privacy: g?.privacy ?? 'publico', rules: g?.rules ?? [], askJoin: g?.askJoin ?? false, askPost: g?.askPost ?? false, welcome: g?.welcome ?? '', tone: g?.tone ?? 0, ...(g?.floor !== undefined && { floor: g.floor }), ...(g?.photo && { photo: g.photo }), ...(g?.cover && { cover: g.cover }) }), [error, setError] = useState(''), [busy, setBusy] = useState(false), set = (x: Partial<typeof f>) => { if (alive.current && !saving.current) setF((o) => ({ ...o, ...x })); };
  const make = useDo('createGroup', { quiet: true, done: (r) => { if (alive.current) { leave(); done?.(r.id); } } }), save = useDo('updateGroup', { quiet: true, also: ['posts', 'chats'], ok: t('Guardado.'), done: leave }), bad = { onError: (e: Error) => { saving.current = false; if (alive.current) setError(t(e.message)); } }, pending = make.isPending || save.isPending;
  const up = async (k: 'photo' | 'cover') => { if (!alive.current || saving.current) return; const [x] = await pick('image/*'); if (!x || !alive.current || saving.current) return; setBusy(true); try { set({ [k]: (await send(x, { max: k === 'photo' ? 512 : 1800 })).id }); } catch (e) { toast((e as Error).message); } setBusy(false); };
  return <Dialog quiet={!!g} title={page ? g ? t('Editar página') : t('Nova página') : g ? t('Editar comunidade') : t('Nova comunidade')} onClose={leave} foot={<><Button onClick={leave}>{t(pending ? 'Sair' : 'Cancelar')}</Button><Button type="submit" form="grupo" variant={g ? 'yes' : 'primary'} disabled={busy || pending} progress={pending || null}>{pending ? t(g ? 'A guardar…' : 'A criar…') : g ? t('Guardar') : t('Criar')}</Button></>}><form id="grupo" onSubmit={(e: FormEvent) => { e.preventDefault(); if (!alive.current || saving.current || busy) return; saving.current = true; setError(''); if (g) save.mutate({ id: g.id, ...f }, bad); else make.mutate(f, bad); }}><fieldset disabled={pending} style={{ minWidth: 0 }}><Stack gap={16}>
    {page && <><Segments label={t('De que é a página')} value={pageOf(f) ?? 'artista'} options={[['artista', t('Artista')], ['clube', t('Clube')], ['projeto', t('Projeto')]] satisfies [PageKind, string][]} onChange={(k) => set({ topic: PAGES[k] })} /><Text kind="muted">{t('Só a equipa publica. Quem segue comenta e recebe as novidades. Cria só a página de um projeto em que participas.')}</Text></>}
    <Mold square name={f.name} line={f.about || f.topic} tone={f.tone} floor={f.floor} photo={f.photo} cover={f.cover} busy={busy} onPick={(k) => void up(k)} onChange={set} />
    <Field label={t('Nome')} required minLength={3} maxLength={60} value={f.name} onChange={(e) => set({ name: e.target.value })} /><Area label={t('Sobre o que é')} maxLength={500} value={f.about} onChange={(e) => set({ about: e.target.value })} />{!page && <Field label={t('Tema')} maxLength={30} value={f.topic} onChange={(e) => set({ topic: e.target.value })} />}
    {!page && <>
    <Field label="Pergunta à entrada" hint="Ao preencher, a equipa aprova cada resposta." maxLength={160} value={f.question} onChange={e=>set({question:e.target.value})}/>
    <Field label="Expressões bloqueadas" hint="Separa as palavras ou expressões com vírgulas." maxLength={300} value={f.excluded} onChange={e=>set({excluded:e.target.value})}/>
    <Select label={t('Privacidade')} value={f.privacy} onChange={(privacy) => set({ privacy, ...(privacy !== 'publico' && { askJoin: true }) })} hint={{ publico: t('Toda a gente a encontra e pode ler.'), privado: t('Toda a gente a encontra, mas só lê quem lá está.'), secreto: t('Só sabe que existe quem for convidado.') }[f.privacy]} options={[['publico', t('Pública')], ['privado', t('Privada')], ['secreto', t('Secreta')]]} />
    <Switch label={t('Aprovar quem quer entrar')} checked={f.askJoin || f.privacy !== 'publico'} disabled={f.privacy !== 'publico'} onChange={(askJoin) => set({ askJoin })} /><Switch label={t('Aprovar as publicações antes de aparecerem')} checked={f.askPost} onChange={(askPost) => set({ askPost })} /></>}<Words label={t('Regras')} hint={t('Uma de cada vez. Carrega em Enter para juntar.')} value={f.rules} max={12} length={200} onChange={(rules) => set({ rules })} /><Area label={t('Boas-vindas')} hint={t('Quem entra lê isto antes de tudo o resto.')} maxLength={300} value={f.welcome ?? ''} onChange={(e) => set({ welcome: e.target.value })} /></Stack></fieldset><div role="status">{pending && t('A aguardar confirmação. O pedido continua mesmo que saias.')}</div><Wrong>{error}</Wrong>
  </form></Dialog>;
}
