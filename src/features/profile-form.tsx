// Editar o perfil e ver o que nele foi mudando. Só se descarrega quando se abre.
import * as stylex from '@stylexjs/stylex';
import { Plus, X } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import type { Me } from '../../core/types';
import type { In } from '../api/backend';
import { useDo, useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { pick, send } from '../lib/media';
import { absolute, ago } from '../lib/util';
import { Area, Button, Field, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { defaultCover } from './coverArt';
import { Line, Row, Stack, Text, Wrong } from '../ui/kit';
import { toast } from '../ui/toast';
import { CityField } from './CityField';
import { sureToShow } from './cuidado';
import { pickFace } from './FaceCrop';
import { Mold } from './FloorPicker';
import { HooksEditor } from './people-extras';

const s = stylex.create({ form: { display: 'grid', gap: 16, borderWidth: 0, padding: 0, margin: 0, minWidth: 0 }, grow: { flexGrow: 1 } });
const FIELD: Record<string, string> = { name: 'Nome', handle: 'Nome de utilizador', bio: 'Sobre ti', work: 'Trabalho', city: 'Cidade', pronouns: 'Pronomes', photo: 'Fotografia', cover: 'Capa' };
/** O que mudei no perfil, e o que lá estava antes. Só o próprio vê. */
export function Changes({ onClose }: { onClose: () => void }) { const { data, error } = useGet('getMyChanges'); return <Dialog title={t('O que foste mudando no perfil')} onClose={onClose}><Stack><Text kind="muted">{t('Só tu vês esta lista.')}</Text>{error ? <Text>{error.message}</Text> : data && !data.length ? <Text>{t('Ainda está tudo como no primeiro dia.')}</Text> : <ul>{data?.map((k, i) => <Row key={i} flat title={t(FIELD[k.what] ?? k.what)} sub={`${ago(k.at)}${k.what === 'photo' || k.what === 'cover' ? '' : `, ${k.was ? t('antes: {v}', { v: k.was }) : t('antes não tinha nada')}`}`} />)}</ul>}</Stack></Dialog>; }
export function EditProfile({ me, onClose }: { me: Me; onClose: () => void }) {
  const [f, setF] = useState<In<'updateProfile'>>({ name: me.name, handle: me.handle, bio: me.bio, work: me.work ?? '', city: me.city ?? '', pronouns: me.pronouns ?? '', links: me.links, hooks: me.hooks, photo: me.photo ?? '', cover: me.cover ?? '', tone: me.tone, floor: me.floor ?? defaultCover() }), [error, setError] = useState(''), [busy, setBusy] = useState(false), [stage, setStage] = useState<'checking' | 'saving' | null>(null), saving = useRef(false), set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x })), links = f.links ?? [];
  const save = useDo('updateProfile', { quiet: true, ok: t('O teu perfil já está como querias.'), also: ['people', 'posts', 'reels', 'chats'], done: onClose }), up = async (k: 'photo' | 'cover', max: number) => { const file = k === 'photo' ? await pickFace() : (await pick('image/*'))[0]; if (!file) return; setBusy(true); try { set({ [k]: (await send(file, { max })).id }); } catch (e) { toast((e as Error).message); } setBusy(false); };
  return (
    <Dialog quiet title={t('Editar perfil')} onClose={onClose} foot={<><Button onClick={onClose}>{t('Cancelar')}</Button><Button type="submit" form="perfil" variant="yes" disabled={busy || stage !== null || save.isPending}>{t('Guardar')}</Button></>}>
      <form id="perfil" onSubmit={async (e: FormEvent) => {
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
        <fieldset disabled={stage !== null} {...stylex.props(s.form)}>
        <Mold name={f.name ?? ''} line={f.bio || `@${f.handle}`} tone={f.tone} floor={f.floor} photo={f.photo} cover={f.cover} busy={busy} onPick={(k) => void up(k, k === 'photo' ? 640 : 1800)} onChange={set} />
        <Field label={t('Nome')} required maxLength={60} value={f.name} onChange={(e) => set({ name: e.target.value })} />
        <Field label={t('Nome de utilizador')} required maxLength={20} pattern="[a-z0-9_.]{3,20}" hint={absolute(`/perfil/${f.handle}`)} value={f.handle} onChange={(e) => set({ handle: e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, '') })} />
        <Area label={t('Sobre ti')} maxLength={200} value={f.bio} onChange={(e) => set({ bio: e.target.value })} />
        <Field label={t('Pronomes')} maxLength={30} placeholder={t('ela, ele, elu…')} value={f.pronouns} onChange={(e) => set({ pronouns: e.target.value })} /><Field label={t('Trabalho')} maxLength={60} value={f.work} onChange={(e) => set({ work: e.target.value })} /><CityField label={t('Cidade')} value={f.city ?? ''} onChange={(city) => set({ city })} />
        {links.map((l, i) => <Line key={i} gap={8} end><Field label={t('Nome da ligação')} maxLength={40} value={l.label} style={s.grow} onChange={(e) => set({ links: links.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)) })} /><Field label={t('Endereço')} maxLength={300} value={l.url} style={s.grow} onChange={(e) => set({ links: links.map((x, k) => (k === i ? { ...x, url: e.target.value } : x)) })} /><IconButton label={t('Tirar ligação')} icon={X} onClick={() => set({ links: links.filter((_, k) => k !== i) })} /></Line>)}
        {links.length < 5 && <Button small variant="text" icon={Plus} onClick={() => set({ links: [...links, { label: '', url: '' }] })}>{t('Juntar ligação')}</Button>}
        <HooksEditor value={f.hooks ?? []} onChange={(hooks) => set({ hooks })} />
        <Wrong>{error && t(error)}</Wrong>
        </fieldset>
        <div role="status" style={stage ? undefined : { position: 'absolute' }}>{stage && <Text kind="muted">{stage === 'checking' ? t('A verificar as alterações…') : t('A guardar o teu perfil…')}</Text>}</div>
      </form>
    </Dialog>
  );
}
