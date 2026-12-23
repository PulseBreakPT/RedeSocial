import * as stylex from '@stylexjs/stylex';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router';
import { q, useSend } from '../api/queries';
import { signUp } from '../api/server';
import { BRAND } from '../brand';
import { fold } from '../lib/util';
import { deckTheme } from '../theme/themes';
import { bp, c, font } from '../theme/tokens.stylex';
import { Button, Field } from '../ui/controls';

const s = stylex.create({
  page: { minHeight: '100dvh', display: 'grid', gridTemplateColumns: { default: 'minmax(0, 1.15fr) minmax(440px, 1fr)', [bp.compact]: 'minmax(0, 1fr)' }, gridTemplateRows: { default: 'auto', [bp.compact]: 'auto 1fr' }, backgroundColor: c.deck },
  stage: { position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 40, padding: { default: 48, [bp.compact]: 28, [bp.phone]: '22px 20px' }, color: c.ink },
  brand: { fontFamily: font.big, fontWeight: 800, fontSize: { default: 34, [bp.phone]: 28 }, letterSpacing: '-.05em', lineHeight: 1 },
  h1: { fontSize: { default: 'clamp(44px, 5vw, 76px)', [bp.compact]: 44, [bp.phone]: 34 }, fontWeight: 800, lineHeight: 1.02, letterSpacing: '-.05em', textWrap: 'balance', maxWidth: '12ch' },
  chat: { display: { default: 'grid', [bp.compact]: 'none' }, gap: 10, maxWidth: 520 },
  bubble: { width: 'fit-content', maxWidth: '86%', paddingBlock: 13, paddingInline: 18, borderRadius: 22, fontSize: 18, lineHeight: 1.4 },
  left: { borderBottomLeftRadius: 6, backgroundColor: c.deck3 }, right: { justifySelf: 'end', borderBottomRightRadius: 6, backgroundColor: c.solid, color: c.onSolid },
  sheet: { display: 'grid', alignContent: { default: 'center', [bp.compact]: 'start' }, justifyItems: 'center', padding: { default: 48, [bp.phone]: '28px 20px 40px' }, borderRadius: { default: '28px 0 0 28px', [bp.compact]: '22px 22px 0 0' }, backgroundColor: c.wash, color: c.ink },
  form: { display: 'grid', gap: 20, width: '100%', maxWidth: 420 },
  h2: { fontSize: 28, fontWeight: 800, letterSpacing: '-.035em', lineHeight: 1.15 },
  sub: { marginTop: 8, color: c.muted, textWrap: 'pretty' },
  submit: { minHeight: 50, fontSize: 16 },
  error: { color: c.danger, fontWeight: 600, fontSize: 14 },
  note: { color: c.muted, fontSize: 14, textWrap: 'pretty' },
});

const toHandle = (name: string) => fold(name).trim().split(/\s+/).slice(0, 2).join('.').replace(/[^a-z0-9_.]/g, '').slice(0, 20);

/** Cada nome de utilizador começa com a sua cor; muda-se no perfil. */
const toTone = (handle: string) => [...handle].reduce((t, x) => t + x.charCodeAt(0), 0) % 6;

export default function Entry() {
  const { data: me } = useQuery(q.me), from = (useLocation().state as { from?: string } | null)?.from ?? '/';
  const client = useQueryClient(), join = useSend(signUp);
  const [name, setName] = useState(''), [handle, setHandle] = useState<string>();
  useEffect(() => { document.title = `Entrar · ${BRAND}`; }, []);
  if (me) return <Navigate to={from} replace />;

  const user = handle ?? toHandle(name);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    join.mutate({ name, handle: user, tone: toTone(user) }, { onSuccess: (p) => client.setQueryData(q.me.queryKey, p), onError: () => {} });
  };
  return (
    <div {...stylex.props(s.page)}>
      <div {...stylex.props(deckTheme, s.stage)}>
        <span {...stylex.props(s.brand)}>{BRAND}</span>
        <h1 {...stylex.props(s.h1)}>Fala com quem te conhece.</h1>
        <div aria-hidden {...stylex.props(s.chat)}>
          <span {...stylex.props(s.bubble, s.left)}>Jantamos na quinta?</span>
          <span {...stylex.props(s.bubble, s.left)}>O Tomás também vem</span>
          <span {...stylex.props(s.bubble, s.right)}>Eu trato da sobremesa</span>
        </div>
      </div>
      <main {...stylex.props(s.sheet)}>
        <form onSubmit={submit} {...stylex.props(s.form)}>
          <div><h2 {...stylex.props(s.h2)}>Cria o teu perfil</h2><p {...stylex.props(s.sub)}>Publica, conta histórias, junta-te a grupos e conversa.</p></div>
          <Field label="Nome" name="name" autoComplete="name" required minLength={2} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          <Field label="Nome de utilizador" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={20} value={user} hint="3 a 20 letras sem acentos, números, ponto ou _" onChange={(e) => setHandle(e.target.value.toLowerCase())} />
          {join.error && <p role="alert" {...stylex.props(s.error)}>{join.error.message}</p>}
          <Button type="submit" variant="primary" full style={s.submit} disabled={join.isPending}>{join.isPending ? 'A preparar…' : 'Entrar'}</Button>
          <p {...stylex.props(s.note)}>Esta é uma demonstração sem servidor. Não pedimos email nem palavra-passe: o perfil fica só neste navegador e as outras pessoas são fictícias.</p>
        </form>
      </main>
    </div>
  );
}
