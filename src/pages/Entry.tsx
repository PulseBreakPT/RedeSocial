import * as stylex from '@stylexjs/stylex';
import { Fingerprint } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { auth, DEMO } from '../api/backend';
import { authQuery, queryClient, useAuth, useAuthDo } from '../api/queries';
import { BRAND } from '../brand';
import { t } from '../lib/i18n';
import { passkeyLogin } from '../lib/passkey';
import { fold } from '../lib/util';
import { deckTheme } from '../theme/themes';
import { bp, c, font } from '../theme/tokens.stylex';
import { AskHost } from '../ui/AskHost';
import { Avatar, Button, Field } from '../ui/controls';
import { Row, Stack, Text, Wrong } from '../ui/kit';
import { ModalHost } from '../ui/modal';
import { toast, useToast } from '../ui/toast';

const s = stylex.create({
  page: { minHeight: '100dvh', display: 'grid', gridTemplateColumns: { default: 'minmax(0, 1.15fr) minmax(440px, 1fr)', [bp.compact]: 'minmax(0, 1fr)' }, gridTemplateRows: { default: 'auto', [bp.compact]: 'auto 1fr' }, backgroundColor: c.deck },
  stage: { position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 40, padding: { default: 48, [bp.compact]: 28, [bp.phone]: '22px 20px' }, color: c.ink },
  brand: { fontFamily: font.big, fontWeight: 800, fontSize: { default: 34, [bp.phone]: 28 }, letterSpacing: '-.05em', lineHeight: 1 }, h1: { fontSize: { default: 'clamp(44px, 5vw, 76px)', [bp.compact]: 44, [bp.phone]: 34 }, fontWeight: 800, lineHeight: 1.02, letterSpacing: '-.05em', textWrap: 'balance', maxWidth: '12ch' },
  chat: { display: { default: 'grid', [bp.compact]: 'none' }, gap: 10, maxWidth: 520 }, bubble: { width: 'fit-content', maxWidth: '86%', paddingBlock: 13, paddingInline: 18, borderRadius: 22, fontSize: 18, lineHeight: 1.4 }, left: { borderBottomLeftRadius: 6, backgroundColor: c.deck3 }, right: { justifySelf: 'end', borderBottomRightRadius: 6, backgroundColor: c.solid, color: c.onSolid },
  sheet: { display: 'grid', alignContent: { default: 'center', [bp.compact]: 'start' }, justifyItems: 'center', padding: { default: 48, [bp.phone]: '28px 20px 40px' }, borderRadius: { default: '28px 0 0 28px', [bp.compact]: '22px 22px 0 0' }, backgroundColor: c.wash, color: c.ink }, form: { display: 'grid', gap: 18, width: '100%', maxWidth: 420 }, h2: { fontSize: 28, fontWeight: 800, letterSpacing: '-.035em', lineHeight: 1.15 }, submit: { minHeight: 50, fontSize: 16 },
  or: { display: 'flex', alignItems: 'center', gap: 12, color: c.muted, fontSize: 13, '::before': { content: '""', flexGrow: 1, height: 1, backgroundColor: c.rule }, '::after': { content: '""', flexGrow: 1, height: 1, backgroundColor: c.rule } }, social: { display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 46, borderRadius: 12, fontWeight: 650, fontSize: 15, backgroundColor: { default: c.paper, ':hover': c.hover }, boxShadow: `inset 0 0 0 1px ${c.field}`, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 }, note: { position: 'fixed', bottom: 24, left: '50%', translate: '-50% 0', maxWidth: 'calc(100vw - 32px)', paddingBlock: 13, paddingInline: 18, borderRadius: 14, backgroundColor: c.ink, color: c.paper, fontWeight: 600, boxShadow: c.float },
});
const toHandle = (name: string) => fold(name).trim().split(/\s+/).slice(0, 2).join('.').replace(/[^a-z0-9_.]/g, '').slice(0, 20);
/** Cada nome de utilizador começa com a sua cor; muda-se no perfil. */
const toTone = (handle: string) => [...handle].reduce((n, x) => n + x.charCodeAt(0), 0) % 6;
type Step = 'entrar' | 'criar' | 'codigo' | 'pedir' | 'segundo' | 'recuperar';
const ERRORS: Record<string, string> = { social: 'Não foi possível confirmar essa conta. Tenta outra vez.' };

export default function Entry() {
  const { data: state } = useAuth(), [params] = useSearchParams(), location = useLocation(), navigate = useNavigate(), flow = params.get('novo') ?? undefined, note = useToast(), invite = params.get('convite');
  const [step, setStep] = useState<Step>(params.get('codigo') ? 'segundo' : flow || DEMO || invite ? 'criar' : 'entrar'), [second, setSecond] = useState(params.get('codigo') ?? ''), [error, setError] = useState(ERRORS[params.get('erro') ?? ''] ?? ''), [busy, setBusy] = useState(false), other = params.get('outra') === '1', from = (location.state as { from?: string } | null)?.from ?? (invite ? `/perfil/${invite}` : '/');
  const [f, setF] = useState({ name: params.get('nome') ?? '', handle: undefined as string | undefined, birth: '', contact: '', password: '', who: '', code: '' }), set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x })), user = f.handle ?? toHandle(f.name), swap = useAuthDo('switchTo', { done: () => void enter() });
  useEffect(() => { document.title = `${t('Entrar')} · ${BRAND}`; }, []);
  async function enter() { queryClient.removeQueries({ predicate: (k) => k.queryKey[0] !== 'auth' }); await queryClient.fetchQuery({ ...authQuery, staleTime: 0 }); void navigate(from, { replace: true }); }
  useEffect(() => { if (state?.me && !other) void navigate(from, { replace: true }); }, [state?.me]);
  if (!state) return null; const m = state.methods;
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); setError(''); try { const r = await fn() as { need?: string; flow?: string; user?: string } | undefined; if (r?.need === 'codigo') { setSecond(r.flow!); set({ code: '' }); setStep('segundo'); } else if (r?.user) await enter(); } catch (e) { setError(t((e as Error).message)); } setBusy(false); };
  const go = (k: Step) => () => { setError(''); set({ code: '' }); setStep(k); }, code = <Field label={t('Código')} inputMode="numeric" autoComplete="one-time-code" required maxLength={20} value={f.code} onChange={(e) => set({ code: e.target.value })} />;
  const to = <Field label={t('Email ou telemóvel')} autoComplete="username" required maxLength={200} value={f.who} onChange={(e) => set({ who: e.target.value })} />, pass = (label: string, fresh: boolean) => <Field label={label} type="password" autoComplete={fresh ? 'new-password' : 'current-password'} required={!DEMO || !fresh} minLength={fresh ? 8 : 1} maxLength={200} value={f.password} hint={fresh ? DEMO ? t('Opcional nesta demonstração. Pelo menos 8 caracteres.') : t('Pelo menos 8 caracteres.') : undefined} onChange={(e) => set({ password: e.target.value })} />;
  const send = async () => { await auth('sendCode', { to: f.who, why: step === 'recuperar' ? 'recuperar' : 'entrar' }); toast(t('Se existir uma conta com esse contacto, o código vai a caminho.')); };
  const FORMS: Record<Step, { title: string; sub?: string; yes: string; body: React.ReactNode; go: () => Promise<unknown> }> = {
    entrar: { title: t('Entra na tua conta'), yes: t('Entrar'), go: () => auth('login', { who: f.who, password: f.password }), body: <><Field label={t('Email, telemóvel ou nome de utilizador')} autoComplete="username webauthn" autoCapitalize="none" required maxLength={200} value={f.who} onChange={(e) => set({ who: e.target.value })} />{pass(t('Palavra-passe'), false)}</> },
    criar: { title: flow ? t('Falta pouco') : t('Cria o teu perfil'), sub: t('Publica, conta histórias, junta-te a comunidades e conversa.'), yes: t('Criar conta'), go: () => auth('register', { name: f.name, handle: user, birth: f.birth, tone: toTone(user), ...(f.contact.trim() && { contact: f.contact.trim() }), ...(f.password && { password: f.password }), ...(flow && { flow }) }), body: <>
      <Field label={t('Nome')} name="name" autoComplete="name" required minLength={2} maxLength={60} value={f.name} onChange={(e) => set({ name: e.target.value })} /><Field label={t('Nome de utilizador')} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={20} value={user} hint={t('3 a 20 letras sem acentos, números, ponto ou _')} onChange={(e) => set({ handle: e.target.value.toLowerCase() })} />
      <Field label={t('Data de nascimento')} type="date" autoComplete="bday" required max={new Date().toISOString().slice(0, 10)} value={f.birth} hint={t('Os amigos veem só o dia e o mês, nunca o ano. Podes esconder nas definições.')} onChange={(e) => set({ birth: e.target.value })} />
      {!flow && <>{!DEMO && <Field label={t('Email ou telemóvel')} autoComplete="email" required maxLength={200} value={f.contact} onChange={(e) => set({ contact: e.target.value })} />}{pass(t('Palavra-passe'), true)}</>}</> },
    pedir: { title: t('Entrar com um código'), sub: t('Enviamos-te um código de seis números.'), yes: t('Enviar código'), go: async () => { await send(); setStep('codigo'); }, body: to },
    codigo: { title: t('Escreve o código'), sub: t('Enviado para {to}. Vale dez minutos.', { to: f.who }), yes: t('Entrar'), go: () => auth('loginCode', { to: f.who, code: f.code }), body: code },
    segundo: { title: t('Verificação em dois passos'), sub: t('Abre a tua aplicação de códigos, ou usa um código de recuperação.'), yes: t('Continuar'), go: () => auth('second', { flow: second, code: f.code }), body: code },
    recuperar: { title: t('Recuperar a palavra-passe'), yes: t('Mudar e entrar'), go: () => auth('reset', { to: f.who, code: f.code, password: f.password }), body: <>{to}<Button disabled={busy || !f.who} onClick={() => void run(send)}>{t('Enviar código')}</Button>{code}{pass(t('Nova palavra-passe'), true)}</> },
  };
  const now = FORMS[step], login = step === 'entrar' || step === 'criar', social = login && !flow && (m.google || m.apple || m.passkeys);
  return (
    <div {...stylex.props(s.page)}>
      <div {...stylex.props(deckTheme, s.stage)}><span {...stylex.props(s.brand)}>{BRAND}</span><h1 {...stylex.props(s.h1)}>{t('Fala com quem te conhece.')}</h1><div aria-hidden {...stylex.props(s.chat)}><span {...stylex.props(s.bubble, s.left)}>{t('Jantamos na quinta?')}</span><span {...stylex.props(s.bubble, s.left)}>{t('O Tomás também vem')}</span><span {...stylex.props(s.bubble, s.right)}>{t('Eu trato da sobremesa')}</span></div></div>
      <main {...stylex.props(s.sheet)}><Stack gap={18} style={s.form}>
        {login && state.accounts.length > 0 && <div><Text kind="strong">{t('Contas neste dispositivo')}</Text>{state.accounts.map((a) => <Row key={a.id} flat lead={<Avatar who={a} size={40} />} title={a.name} sub={`@${a.handle}`} onClick={() => swap.mutate({ user: a.id })} />)}</div>}
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); void run(now.go); }}><Stack gap={18}><div><h2 {...stylex.props(s.h2)}>{now.title}</h2>{now.sub && <Text kind="muted">{now.sub}</Text>}</div>{now.body}<Wrong>{error}</Wrong><Button type="submit" variant="primary" full style={s.submit} disabled={busy}>{busy ? t('Um momento…') : now.yes}</Button></Stack></form>
        {social && <><span {...stylex.props(s.or)}>{t('ou')}</span><Stack gap={10}>{m.google && <a href="/api/oauth/google" {...stylex.props(s.social)}>{t('Continuar com Google')}</a>}{m.apple && <a href="/api/oauth/apple" {...stylex.props(s.social)}>{t('Continuar com Apple')}</a>}{m.passkeys && <Button icon={Fingerprint} full disabled={busy} onClick={() => void run(passkeyLogin)}>{t('Entrar com chave de acesso')}</Button>}</Stack></>}
        <Stack gap={4}>{step === 'entrar' ? <><Button variant="text" onClick={go('criar')}>{t('Criar conta')}</Button>{(m.email || m.sms) && <><Button variant="text" onClick={go('pedir')}>{t('Entrar com um código')}</Button><Button variant="text" onClick={go('recuperar')}>{t('Esqueci-me da palavra-passe')}</Button></>}</> : <Button variant="text" onClick={go('entrar')}>{step === 'criar' ? t('Já tenho conta') : t('Voltar')}</Button>}</Stack>
        {DEMO && step === 'criar' && <Text kind="small">{t('Esta é uma demonstração sem servidor. O perfil fica só neste navegador e as outras pessoas são fictícias.')}</Text>}
      </Stack></main>
      <ModalHost /><AskHost /><div role="status" aria-live="polite">{note && <div key={note.key} {...stylex.props(s.note)}>{note.text}</div>}</div>
    </div>
  );
}
