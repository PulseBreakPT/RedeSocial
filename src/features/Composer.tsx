import * as stylex from '@stylexjs/stylex';
import { useQuery } from '@tanstack/react-query';
import { ChartNoAxesColumn, Globe, ImagePlus, Plus, UsersRound, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { q, useMe, useSend } from '../api/queries';
import { createPost } from '../api/server';
import type { Audience } from '../api/types';
import { closeComposer, openComposer, type ComposerStart } from '../layout/composer-state';
import { firstName, readPhoto } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { Avatar, Button, Card, Field, IconButton, inputStyle, Segments } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { toast } from '../ui/toast';

const MAX = 1000;
const s = stylex.create({
  form: { display: 'grid', gap: 16 },
  who: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  name: { fontWeight: 700, flexGrow: 1 },
  text: { minHeight: { default: 140, [bp.phone]: 104 }, resize: 'none', borderColor: 'transparent', paddingBlock: 0, paddingInline: 0, fontSize: 19, lineHeight: 1.5, boxShadow: 'none', fieldSizing: 'content', maxHeight: '40dvh' },
  photoBox: { position: 'relative' },
  photo: { width: '100%', maxHeight: 320, objectFit: 'cover', borderRadius: 14 },
  remove: { position: 'absolute', top: 10, right: 10, backgroundColor: { default: '#1f1b1cd9', ':hover': '#1f1b1c' }, color: '#ffffff' },
  options: { display: 'grid', gap: 10 },
  option: { display: 'flex', alignItems: 'end', gap: 6 },
  grow: { flexGrow: 1 },
  foot: { display: 'flex', alignItems: 'center', gap: 4, paddingTop: 12, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule },
  spacer: { flexGrow: 1 },
  left: { color: c.muted, fontSize: 13, marginRight: 10 },
  error: { color: c.danger, fontSize: 14, fontWeight: 600 },
  // Convite para publicar, no topo do feed
  invite: { display: 'grid', gap: 10, padding: { default: 20, [bp.phone]: 14 }, paddingBottom: { default: 10, [bp.phone]: 8 } },
  row: { display: 'flex', alignItems: 'center', gap: 12 },
  calm: { color: c.second },
  ask: { flexGrow: 1, minHeight: 46, paddingInline: 18, borderRadius: 23, backgroundColor: { default: c.inset, ':hover': c.hover }, color: c.muted, fontSize: 16, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 },
  quick: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 4, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule, paddingTop: 6 },
});

const DRAFT = 'largo:rascunho';
const draft = { read: () => { try { return sessionStorage.getItem(DRAFT) ?? ''; } catch { return ''; } }, write: (t: string) => { try { sessionStorage.setItem(DRAFT, t); } catch { /* o rascunho perde-se */ } } };

export function ComposerInvite({ groupId, prompt }: { groupId?: string; prompt?: string }) {
  const me = useMe();
  return (
    <Card label="Criar publicação" style={s.invite}>
      <div {...stylex.props(s.row)}>
        <Avatar who={me} size={44} />
        <button type="button" onClick={() => openComposer('texto', groupId)} {...stylex.props(s.ask)}>{prompt ?? `Em que estás a pensar, ${firstName(me.name)}?`}</button>
      </div>
      <div {...stylex.props(s.quick)}>
        <Button variant="text" tint icon={ImagePlus} style={s.calm} onClick={() => openComposer('foto', groupId)}>Fotografia</Button>
        <Button variant="text" tint icon={ChartNoAxesColumn} style={s.calm} onClick={() => openComposer('sondagem', groupId)}>Sondagem</Button>
      </div>
    </Card>
  );
}

export function Composer({ groupId, start }: { groupId?: string; start: ComposerStart }) {
  const me = useMe(), { data: groups } = useQuery(q.groups), group = groups?.find((g) => g.id === groupId);
  const [text, setText] = useState(draft.read), [audience, setAudience] = useState<Audience>('publico');
  const [photo, setPhoto] = useState<string>(), [options, setOptions] = useState<string[] | null>(start === 'sondagem' ? ['', ''] : null);
  const send = useSend(createPost, 'posts'), file = useRef<HTMLInputElement>(null), id = useId();
  useEffect(() => draft.write(text), [text]);

  const choose = async (f?: File) => {
    if (!f) return;
    try { setPhoto(await readPhoto(f)); setOptions(null); } catch (e) { toast((e as Error).message); }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    send.mutate({ text, photo, options: options ?? undefined, audience, groupId }, {
      onSuccess: () => { draft.write(''); closeComposer(); toast('Publicado.'); },
      onError: () => {}, // o erro aparece junto ao botão
    });
  };
  const ready = (text.trim() || photo) && (!options || options.filter((o) => o.trim()).length >= 2);
  return (
    <Dialog title={group ? `Publicar em ${group.name}` : 'Criar publicação'} onClose={closeComposer}>
      <form onSubmit={submit} {...stylex.props(s.form)}>
        <div {...stylex.props(s.who)}>
          <Avatar who={me} size={44} /><span {...stylex.props(s.name)}>{me.name}</span>
          {!groupId && <Segments label="Quem pode ver" value={audience} onChange={setAudience} options={[['publico', 'Público', Globe], ['amigos', 'Amigos', UsersRound]]} />}
        </div>
        <label htmlFor={id} hidden>Texto da publicação</label>
        <textarea id={id} autoFocus value={text} maxLength={MAX} onChange={(e) => setText(e.target.value)} placeholder={options ? 'Faz a tua pergunta' : 'Em que estás a pensar?'} {...stylex.props(inputStyle, s.text)} />
        {photo && <div {...stylex.props(s.photoBox)}><img src={photo} alt="Fotografia escolhida" {...stylex.props(s.photo)} /><IconButton label="Retirar fotografia" icon={X} style={s.remove} onClick={() => setPhoto(undefined)} /></div>}
        {start === 'foto' && !photo && !options && <Button icon={ImagePlus} onClick={() => file.current?.click()}>Escolher fotografia</Button>}
        {options && (
          <div {...stylex.props(s.options)}>
            {options.map((o, i) => (
              <div key={i} {...stylex.props(s.option)}>
                <Field label={`Opção ${i + 1}`} value={o} maxLength={60} style={s.grow} onChange={(e) => setOptions(options.map((x, k) => (k === i ? e.target.value : x)))} />
                {options.length > 2 && <IconButton label={`Retirar opção ${i + 1}`} icon={X} onClick={() => setOptions(options.filter((_, k) => k !== i))} />}
              </div>
            ))}
            {options.length < 4 && <Button small variant="text" icon={Plus} onClick={() => setOptions([...options, ''])}>Juntar opção</Button>}
          </div>
        )}
        {send.error && <p role="alert" {...stylex.props(s.error)}>{send.error.message}</p>}
        <div {...stylex.props(s.foot)}>
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ''; }} />
          <IconButton label="Juntar fotografia" icon={ImagePlus} onClick={() => file.current?.click()} />
          <IconButton label={options ? 'Retirar sondagem' : 'Juntar sondagem'} icon={ChartNoAxesColumn} aria-pressed={!!options} onClick={() => { setOptions(options ? null : ['', '']); setPhoto(undefined); }} />
          <span {...stylex.props(s.spacer)} />
          {text.length > MAX - 150 && <span {...stylex.props(s.left)}>{MAX - text.length}</span>}
          <Button type="submit" variant="primary" disabled={!ready || send.isPending}>{send.isPending ? 'A publicar…' : 'Publicar'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
