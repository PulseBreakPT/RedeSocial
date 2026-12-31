// Editar o perfil e ver o que nele foi mudando. Só se descarrega quando se abre.
import * as stylex from '@stylexjs/stylex';
import { Eye, Pencil, Plus, X } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import type { Me } from '../../core/types';
import type { In } from '../api/backend';
import { useDo, useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { pick, send } from '../lib/media';
import { ago } from '../lib/util';
import { Area, Button, Field, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { ask } from '../ui/ask';
import { Chips, Line, Row, Stack, Text, Wrong } from '../ui/kit';
import { toast } from '../ui/toast';
import { CityField } from './CityField';
import { sureToShow } from './cuidado';
import { pickFace } from './FaceCrop';
import { Mold } from './FloorPicker';
import { HooksEditor } from './people-extras';
import { INK } from './ink';
import { Previa, seenBy } from './pessoas/Previa';

const s = stylex.create({ form: { display: 'grid', gap: 16, borderWidth: 0, padding: 0, margin: 0, minWidth: 0 }, grow: { flexGrow: 1 }, top: { marginBottom: 16 }, away: { display: 'none' } });
const FIELD: Record<string, string> = { name: 'Nome', handle: 'Nome de utilizador', bio: 'Sobre ti', work: 'Trabalho', city: 'Cidade', pronouns: 'Pronomes', photo: 'Fotografia', cover: 'Capa' };
/** O que mudei no perfil, e o que lá estava antes. Só o próprio vê. */
export function Changes({ onClose }: { onClose: () => void }) { const { data, error } = useGet('getMyChanges'); return <Dialog title={t('O que foste mudando no perfil')} onClose={onClose}><Stack><Text kind="muted">{t('Só tu vês esta lista.')}</Text>{error ? <Text>{error.message}</Text> : data && !data.length ? <Text>{t('Ainda está tudo como no primeiro dia.')}</Text> : <ul>{data?.map((k, i) => <Row key={i} flat title={t(FIELD[k.what] ?? k.what)} sub={`${ago(k.at)}${k.what === 'photo' || k.what === 'cover' ? '' : `, ${k.was ? t('antes: {v}', { v: k.was }) : t('antes não tinha nada')}`}`} />)}</ul>}</Stack></Dialog>; }
/** O nome de cada parte do formulário, com quem a vê quando não é toda a gente. */
const Part = ({ name, note }: { name: string; note?: string | undefined }) => <div className="ps-parte" style={INK}><h3>{name}</h3>{note && <small>{note}</small>}</div>;
export function EditProfile({ me, onClose }: { me: Me; onClose: () => void }) {
  // Quem ainda não escolheu capa fica com a que tem: abrir e guardar não muda nada por sua conta.
  const [first] = useState<In<'updateProfile'>>(() => ({ name: me.name, handle: me.handle, bio: me.bio, work: me.work ?? '', city: me.city ?? '', pronouns: me.pronouns ?? '', links: me.links, hooks: me.hooks, photo: me.photo ?? '', cover: me.cover ?? '', tone: me.tone, ...(me.floor !== undefined && { floor: me.floor }) })), [f, setF] = useState(first), [look, setLook] = useState(false), form = useRef<HTMLFormElement>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false), [stage, setStage] = useState<'checking' | 'saving' | null>(null), saving = useRef(false), set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x })), links = f.links ?? [], changed = JSON.stringify(f) !== JSON.stringify(first), only = (k: Parameters<typeof seenBy>[1]) => { const v = seenBy(me, k); return v ? { hint: t('Vê: {who}', { who: v }) } : {}; };
  const leave = async () => { if (saving.current || (changed && await ask({ title: t('Sair sem guardar?'), text: t('O que mudaste no perfil perde-se.'), yes: t('Sair sem guardar'), no: t('Continuar a editar'), bad: true }) === false)) return false; onClose(); return true; };
  const save = useDo('updateProfile', { quiet: true, ok: t('O teu perfil já está como querias.'), also: ['people', 'posts', 'reels', 'chats'], done: onClose }), up = async (k: 'photo' | 'cover', max: number) => { const file = k === 'photo' ? await pickFace() : (await pick('image/*'))[0]; if (!file) return; setBusy(true); try { set({ [k]: (await send(file, { max })).id }); } catch (e) { toast((e as Error).message); } setBusy(false); };
  return (
    <Dialog quiet title={t('Editar perfil')} onRequestClose={() => void leave()} onClose={onClose} foot={<><Button data-cancela onClick={() => void leave()}>{t('Cancelar')}</Button><Button onClick={() => { if (look && !form.current?.checkValidity()) setLook(false); }} type="submit" form="perfil" variant="primary" disabled={busy || stage !== null || save.isPending}>{t('Guardar')}</Button></>}>
      <form ref={form} id="perfil" onSubmit={async (e: FormEvent) => {
        e.preventDefault();
        if (saving.current || busy) return;
        saving.current = true;
        setStage('checking'); setError('');
        try {
          if (f.bio !== me.bio && !await sureToShow(f.bio ?? '', t('Guardar na mesma'))) return;
          setStage('saving');
          await save.mutateAsync({ ...f, hooks: (f.hooks ?? []).filter((h) => h.a.trim()), links: links.filter((l) => l.url.trim()).map((l) => ({ label: l.label.trim(), url: /^https?:/.test(l.url) ? l.url : `https://${l.url}` })) });
        } catch (x) { setError((x as Error).message); }
        finally { saving.current = false; setStage(null); }
      }}>
        <div {...stylex.props(s.top)}><Chips label={t('Editar ou ver')} value={look ? 'ver' : 'editar'} onChange={(k) => setLook(k === 'ver')} options={[['editar', t('Editar'), Pencil], ['ver', t('Ver como fica'), Eye]]} /></div>{look && <Previa me={me} f={f} leave={leave} />}
        <fieldset hidden={look} disabled={stage !== null} {...stylex.props(s.form, look && s.away)}>
        <Mold name={f.name ?? ''} line={f.bio || `@${f.handle}`} tone={f.tone} floor={f.floor} photo={f.photo} cover={f.cover} busy={busy} onPick={(k) => void up(k, k === 'photo' ? 640 : 1800)} onChange={set} />
        <Field label={t('Nome')} required maxLength={60} value={f.name} onChange={(e) => set({ name: e.target.value })} />
        <Field label={t('Nome de utilizador')} required maxLength={20} pattern="[a-z0-9_.]{3,20}" hint={t('Letras sem acentos, números, ponto ou traço em baixo.')} value={f.handle} onChange={(e) => set({ handle: e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, '') })} />
        <Area label={t('Sobre ti')} maxLength={200} value={f.bio} onChange={(e) => set({ bio: e.target.value })} /><Text kind="small">{(f.bio?.length ?? 0) > 120 ? t('{n} de 200', { n: f.bio!.length }) : t('Aparece em cima da capa. Uma frase curta lê-se melhor.')}</Text>
        <Field {...only('pronomes')} label={t('Pronomes')} maxLength={30} placeholder={t('ela, ele, elu…')} value={f.pronouns} onChange={(e) => set({ pronouns: e.target.value })} />
        <Part name={t('O que fazes e de onde és')} note={[...new Set([seenBy(me, 'trabalho'), seenBy(me, 'cidade')])].filter(Boolean).join(', ') || undefined} /><Field label={t('Trabalho')} maxLength={60} value={f.work} onChange={(e) => set({ work: e.target.value })} /><CityField label={t('Cidade')} value={f.city ?? ''} onChange={(city) => set({ city })} />
        <Part name={t('Ligações')} note={links.length ? seenBy(me, 'ligacoes') : t('Um sítio teu, uma página, o que quiseres')} />
        {links.map((l, i) => <Line key={i} gap={8} end><Field label={t('Nome da ligação')} maxLength={40} value={l.label} style={s.grow} onChange={(e) => set({ links: links.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)) })} /><Field label={t('Endereço')} maxLength={300} value={l.url} style={s.grow} onChange={(e) => set({ links: links.map((x, k) => (k === i ? { ...x, url: e.target.value } : x)) })} /><IconButton label={t('Tirar ligação')} icon={X} onClick={() => set({ links: links.filter((_, k) => k !== i) })} /></Line>)}
        {links.length < 5 && <Button small variant="text" icon={Plus} onClick={() => set({ links: [...links, { label: '', url: '' }] })}>{t('Juntar ligação')}</Button>}
        <Part name={t('Frases tuas')} /><HooksEditor value={f.hooks ?? []} onChange={(hooks) => set({ hooks })} />
        <Wrong>{error && t(error)}</Wrong>
        </fieldset>
        <div role="status" style={stage ? undefined : { position: 'absolute' }}>{stage && <Text kind="muted">{stage === 'checking' ? t('A verificar as alterações…') : t('A guardar o teu perfil…')}</Text>}</div>
      </form>
    </Dialog>
  );
}
