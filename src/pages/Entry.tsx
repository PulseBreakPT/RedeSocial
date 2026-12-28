import { TERMS } from '../../core/termsVersion';
import { BirthDay } from '../ui/When';
import * as stylex from '@stylexjs/stylex';
import { Fingerprint, MessageCircle, Heart } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { auth, DEMO } from '../api/backend';
import { authQuery, queryClient, useAuth, useAuthDo } from '../api/queries';
import { BRAND } from '../brand';
import { LAW } from '../legal/links';
import { t } from '../lib/i18n';
import { firstName, fold, inThrees, tidyPhone } from '../lib/util';
import { ONLINE_SAFETY_REMINDER } from '../legal/onlineSafety';
import { kept, useKeep } from '../lib/view';
import { deckTheme } from '../theme/themes';
import { bp, c, ease, font } from '../theme/tokens.stylex';
import { answer, usePending } from '../ui/ask';
import { Avatar, Button, Field, Icon } from '../ui/controls';
import { CheckRow, Chips, Line, Progress, Row, Stack, Text, Wrong } from '../ui/kit';
import { Mark } from '../ui/Mark';
import { ModalHost } from '../ui/modal';
import { toast, useToast } from '../ui/toast';
import './entry.css';

/** Não oferecer um meio de criação de conta que o servidor não consegue confirmar. */
export function RegistrationContact({sms,value,onChange}:{sms:boolean;value:string;onChange:(value:string)=>void}) {
  return <Field label={sms?t('Email ou telemóvel'):t('Email')} type={sms?'text':'email'} autoComplete="email" required maxLength={200} value={value} onChange={e=>onChange(e.target.value)} onBlur={()=>{if(sms)onChange(tidyPhone(value));}} />;
}

// A pergunta de confirmação só precisa do diálogo quando há uma pergunta ativa.
function EntryAskHost() {
  const pending = usePending();
  const [Host, setHost] = useState<React.ComponentType | null>(null);
  useEffect(() => {
    if (!pending || Host) return;
    let active = true;
    void import('../ui/AskHost').then(({ AskHost }) => { if (active) setHost(() => AskHost); }, () => {
      if (active) { answer(pending, false); toast(t('Não foi possível abrir a confirmação. Tenta outra vez.')); }
    });
    return () => { active = false; };
  }, [pending, Host]);
  return pending && Host ? <Host /> : null;
}

const land = stylex.keyframes({ from: { opacity: 0, translate: '0 18px' } });
const s = stylex.create({
  law: { color: c.link, fontWeight: 600, textDecorationLine: 'underline', textUnderlineOffset: 3 }, small: { display: 'inline-flex', alignItems: 'center', minHeight: 32, fontSize: 13, color: { default: c.muted, ':hover': c.ink } },
  page: { minHeight: '100dvh', display: 'grid', gridTemplateColumns: { default: 'minmax(0, 1.15fr) minmax(440px, 1fr)', [bp.compact]: 'minmax(0, 1fr)' }, gridTemplateRows: { default: '1fr', [bp.compact]: 'auto 1fr' }, backgroundColor: 'var(--m)' },
  stage: { position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 40, padding: { default: 48, [bp.compact]: 28, [bp.phone]: '22px 20px' }, color: c.ink },
  brand: { display: 'flex', alignItems: 'center', gap: 12, fontFamily: font.big, fontWeight: 700, fontSize: { default: 31, [bp.phone]: 31 }, letterSpacing: '-.05em', lineHeight: 1 }, h1: { fontSize: { default: 61, [bp.compact]: 49, [bp.phone]: 31 }, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-.05em', textWrap: 'balance', maxWidth: '12ch' },
  show: { display: { default: 'grid', [bp.compact]: 'none' }, gridTemplateColumns: 'minmax(0, 0.62fr) minmax(0, 1fr)', gap: 16, maxWidth: 640 }, col: { display: 'grid', alignContent: 'end', gap: 12 },
  piece: { animationName: land, animationDuration: '620ms', animationTimingFunction: ease.out, animationFillMode: 'backwards' }, after: (ms: string) => ({ animationDelay: ms }),
  story: { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 24, aspectRatio: '4/5', padding: 16, borderRadius: 24, backgroundColor: c.deck2, boxShadow: `inset 0 0 0 1px ${c.deck3}` }, ring: { width: 'fit-content', padding: 2, borderRadius: '50%', borderWidth: 2, borderStyle: 'solid', borderColor: c.solid }, storyText: { fontFamily: font.big, fontSize: 20, fontWeight: 700, lineHeight: 1.2, letterSpacing: '-.04em' },
  post: { display: 'grid', gap: 12, padding: 16, borderRadius: 24, backgroundColor: 'light-dark(#ffffff, #f7f4f4)', color: '#1f1b1c' }, by: { display: 'flex', alignItems: 'center', gap: 12, fontSize: 14, fontWeight: 700, lineHeight: 1.25 }, when: { display: 'block', fontSize: 12, fontWeight: 400, color: '#5f5a5d' }, postText: { fontFamily: font.big, fontSize: 20, fontWeight: 600, lineHeight: 1.3, letterSpacing: '-.03em' }, foot: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, color: '#5f5a5d' }, liked: { color: '#d42a55' }, talk: { marginLeft: 10 },
  notice: { display: 'flex', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, backgroundColor: c.deck2, fontSize: 13, lineHeight: 1.35 },
  bubble: { width: 'fit-content', maxWidth: '92%', paddingBlock: 10, paddingInline: 16, borderRadius: 16, fontSize: 16, lineHeight: 1.4 }, left: { borderBottomLeftRadius: 6, backgroundColor: c.deck3 }, right: { justifySelf: 'end', borderBottomRightRadius: 6, backgroundColor: c.solid, color: c.onSolid },
  sheet: { display: 'grid', alignContent: { default: 'center', [bp.compact]: 'start' }, justifyItems: 'center', padding: { default: 48, [bp.phone]: '28px 20px 40px' }, borderRadius: { default: '24px 0 0 24px', [bp.compact]: '24px 24px 0 0' }, backgroundColor: c.wash, color: c.ink }, form: { display: 'grid', gap: 24, width: '100%', maxWidth: 420 }, h2: { fontSize: 31, fontWeight: 700, letterSpacing: '-.035em', lineHeight: 1.15 }, submit: { minHeight: 48, fontSize: 16 },
  or: { display: 'flex', alignItems: 'center', gap: 12, color: c.muted, fontSize: 13, '::before': { content: '""', flexGrow: 1, height: 1, backgroundColor: c.rule }, '::after': { content: '""', flexGrow: 1, height: 1, backgroundColor: c.rule } }, social: { display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: 12, fontWeight: 600, fontSize: 16, backgroundColor: { default: c.paper, ':hover': c.hover }, boxShadow: `inset 0 0 0 1px ${c.field}`, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 }, note: { position: 'fixed', bottom: 24, left: '50%', translate: '-50% 0', maxWidth: 'calc(100vw - 32px)', paddingBlock: 12, paddingInline: 18, borderRadius: 16, backgroundColor: c.ink, color: c.paper, fontWeight: 600, boxShadow: c.float },
});
const toHandle = (name: string) => fold(name).trim().split(/\s+/).slice(0, 2).join('.').replace(/[^a-z0-9_.]/g, '').slice(0, 20);
/** Cada nome de utilizador começa com a sua cor; muda-se no perfil. */
const toTone = (handle: string) => [...handle].reduce((n, x) => n + x.charCodeAt(0), 0) % 6;
/** No telemóvel não cabe a rede toda: ficam as caras de quem está. */
const Faces = () => <div aria-hidden className="x-caras">{['Inês Valadares', 'Rui Barroso', 'Beatriz Sá', 'Tomás Leal', 'Marta Pinho', 'Nuno Reis'].map((name, i) => <span key={name}><Avatar who={{ name, tone: (i * 2 + 3) % 6 }} size={48} /></span>)}</div>;
/** Um bocadinho da rede: uma história, uma publicação, um aviso e uma conversa. */
const Show = () => <div aria-hidden {...stylex.props(s.show)}>
  <div {...stylex.props(s.col)}>
    <div {...stylex.props(s.piece, s.after('120ms'), s.story)}><span {...stylex.props(s.by)}><span {...stylex.props(s.ring)}><Avatar who={{ name: 'Rui Barroso', tone: 1 }} size={40} /></span>Rui</span><span {...stylex.props(s.storyText)}>{t('Teste de som às 18h. Se ouvirem um apito, sou eu.')}</span></div>
    <div {...stylex.props(s.piece, s.after('360ms'), s.notice)}><Avatar who={{ name: 'Beatriz Sá', tone: 3 }} size={32} /><span><strong>Beatriz</strong> {t('aceitou o teu pedido de amizade')}</span></div>
  </div>
  <div {...stylex.props(s.col)}>
    <div {...stylex.props(s.piece, s.after('240ms'), s.post)}><span {...stylex.props(s.by)}><Avatar who={{ name: 'Inês Valadares', tone: 3 }} size={40} /><span>Inês Valadares<span {...stylex.props(s.when)}>{t('há 14 min')}</span></span></span><span {...stylex.props(s.postText)}>{t('Entreguei hoje o projeto da casa de 38 m². O truque foi desistir do corredor.')}</span><span {...stylex.props(s.foot)}><Icon as={Heart} size={18} filled style={s.liked} />24<Icon as={MessageCircle} size={18} style={s.talk} />9</span></div>
    {[t('Jantamos na quinta?'), t('O Tomás também vem')].map((x, i) => <span key={x} {...stylex.props(s.piece, s.after(`${480 + i * 90}ms`), s.bubble, s.left)}>{x}</span>)}<span {...stylex.props(s.piece, s.after('760ms'), s.bubble, s.right)}>{t('Eu trato da sobremesa')}</span>
  </div>
</div>;
const FORCE = ['Fraca', 'Razoável', 'Boa', 'Forte'];
/** De 0 a 3. O que mais conta é o tamanho; o nome da pessoa lá dentro não ajuda. */
export function strength(p: string, handle: string) { if (p.length < 8 || (handle.length > 2 && p.toLowerCase().includes(handle.split(/[._]/)[0]!)) || new Set(p).size < 5 || /^(\d+|[a-z]+)$/i.test(p) && p.length < 12) return 0; const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((k) => k.test(p)).length; return Math.min(3, (p.length >= 16 ? 2 : p.length >= 11 ? 1 : 0) + (kinds >= 3 ? 1 : 0) + 1 - (kinds < 2 && p.length < 16 ? 1 : 0)); }
type Step = 'entrar' | 'criar' | 'codigo' | 'pedir' | 'segundo' | 'recuperar';
const ERRORS: Record<string, string> = { social: 'Não deu para confirmar essa conta. Tenta outra vez.', semconta:'Não conseguimos entrar numa conta existente por este método. Tenta o método que usaste nessa conta.' };

export default function Entry() {
  const { data: state } = useAuth(), [params] = useSearchParams(), location = useLocation(), navigate = useNavigate(), flow = params.get('novo') ?? undefined, note = useToast(), invite = params.get('convite'), deleting=params.get('apagar')==='1';
  const [step, setStep] = useState<Step>(params.get('codigo') ? 'segundo' : deleting?'entrar':flow || DEMO || invite ? 'criar' : 'entrar'), [second, setSecond] = useState(params.get('codigo') ?? ''), [error, setError] = useState(ERRORS[params.get('erro') ?? ''] ?? ''), [busy, setBusy] = useState(false), other = deleting||params.get('outra') === '1', from = deleting?'/apagar-conta':(location.state as { from?: string } | null)?.from ?? (invite ? `/perfil/${invite}` : '/');
  const [f, setF] = useState({ name: params.get('nome') ?? '', handle: undefined as string | undefined, birth: '', contact: '', password: '', who: '', code: '', ...(step==='criar' && !flow && kept.read<{ name: string; handle: string; birth: string; contact: string }>('registo')) }), set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x })), user = f.handle ?? toHandle(f.name), swap = useAuthDo('switchTo', { done: () => void enter() });
  useEffect(() => { document.title = `${t('Entrar')} | ${BRAND}`; }, []);
  // Ler os Termos a meio não apaga o que já se escreveu. A palavra-passe nunca se guarda.
  useKeep('registo', { name: f.name, handle: f.handle, birth: f.birth, contact: f.contact }, step==='criar');
  async function enter() { kept.drop('registo'); queryClient.removeQueries({ predicate: (k) => k.queryKey[0] !== 'auth' }); await queryClient.fetchQuery({ ...authQuery, staleTime: 0 }); void navigate(from, { replace: true }); }
  useEffect(() => { if (state?.me && !other) void navigate(from, { replace: true }); }, [state?.me]);
  const [acceptedTerms,setAcceptedTerms] = useState(false);
  const [seen, setSeen] = useState(false), [said, setSaid] = useState<{ handle: string; free: boolean; ideas: string[] }>(), force = strength(f.password, user);
  useEffect(() => { if (step !== 'criar' || !/^[a-z0-9_.]{3,20}$/.test(user)) return; let on = true; const k = setTimeout(() => void auth('tryHandle', { handle: user }).then((r) => { if (on) setSaid({ handle: user, ...r }); }, () => {}), 350); return () => { on = false; clearTimeout(k); }; }, [user, step]);
  if (!state) return null; const m = state.methods;
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); setError(''); try { const r = await fn() as { need?: string; flow?: string; user?: string } | undefined; if (r?.need === 'codigo') { setSecond(r.flow!); set({ code: '' }); setStep('segundo'); } else if (r?.user) await enter(); } catch (e) { setError(t((e as Error).message)); } setBusy(false); };
  const go = (k: Step) => () => {
    setError('');set({code:''});
    if(step==='criar'&&k!=='criar'){
      kept.drop('registo');set({name:'',handle:undefined,birth:'',contact:'',password:''});setAcceptedTerms(false);
    }else if(k==='criar'&&step!=='criar'&&!flow){
      // A ida aos textos legais pode ter preservado um rascunho válido.
      // Não copiar dados expirados para o formulário de uma futura pessoa.
      set({name:'',handle:undefined,birth:'',contact:'',password:'',...kept.read<{name:string;handle:string;birth:string;contact:string}>('registo')});setAcceptedTerms(false);
    }
    setStep(k);
  }, code = <Field label={t('Código')} inputMode="numeric" autoComplete="one-time-code" required maxLength={20} value={f.code} onChange={(e) => set({ code: inThrees(e.target.value) })} />;
  const to = <Field label={t('Email ou telemóvel')} autoComplete="username" required maxLength={200} value={f.who} onChange={(e) => set({ who: e.target.value })} onBlur={() => set({ who: tidyPhone(f.who) })} />, pass = (label: string, fresh: boolean) => <div><Field label={label} type={seen ? 'text' : 'password'} autoComplete={fresh ? 'new-password' : 'current-password'} required={!DEMO || !fresh} minLength={fresh ? DEMO ? 8 : 15 : 1} maxLength={200} value={f.password} hint={fresh ? DEMO ? t('Nesta demonstração não é obrigatória. Pelo menos 8 caracteres.') : t('Pelo menos 15 caracteres.') : undefined} onChange={(e) => set({ password: e.target.value })} /><Line between gap={12}>{fresh && f.password ? <Line gap={12}><span style={{ width: 90 }}><Progress value={(force + 1) / 4} label={t('Força da palavra-passe')} /></span><Text as="span" kind="small">{t(FORCE[force]!)}</Text></Line> : <span />}<Button small variant="text" aria-pressed={seen} onClick={() => setSeen(!seen)}>{seen ? t('Esconder') : t('Mostrar')}</Button></Line></div>;
  const [wait, setWait] = useState(0); useEffect(() => { if (!wait) return; const k = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(k); }, [wait]);
  const again = <Line gap={8} wrap><Button type="button" small disabled={busy || wait > 0} onClick={() => void run(send)}>{wait ? t('Enviar outra vez daqui a {n} s', { n: wait }) : t('Enviar outra vez')}</Button><Button type="button" small variant="text" onClick={go('pedir')}>{t('Mudar o contacto')}</Button></Line>;
  const send = async () => { await auth('sendCode', { to: f.who, why: step === 'recuperar' ? 'recuperar' : 'entrar' }); toast(t('Se existir uma conta com esse contacto, o código vai a caminho.')); setWait(45); };
  const FORMS: Record<Step, { title: string; sub?: string; yes: string; body: React.ReactNode; go: () => Promise<unknown> }> = {
    entrar: { title: t('Que bom ver-te outra vez'), yes: t('Entrar'), go: () => auth('login', { who: f.who, password: f.password }), body: <><Field label={t('Email, telemóvel ou nome de utilizador')} autoComplete="username webauthn" autoCapitalize="none" required maxLength={200} value={f.who} onChange={(e) => set({ who: e.target.value })} onBlur={() => set({ who: tidyPhone(f.who) })} />{pass(t('Palavra-passe'), false)}</> },
    criar: { title: flow ? t('Estás quase em casa') : t('Puxa uma cadeira'), sub: m.adultBetaOnly ? t('A beta inicial é reservada a pessoas com 18 anos ou mais.') : t('Diz-nos quem és para criares a conta.'), yes: t('Criar conta'), go: () => auth('register', { name: f.name, handle: user, birth: f.birth, tone: toTone(user), ...(acceptedTerms && {termsVersion:TERMS}), ...(f.contact.trim() && { contact: f.contact.trim() }), ...(f.password && { password: f.password }), ...(flow && { flow }) }).then((r) => { toast(t('Já cá estás, {name}. Fica à vontade.', { name: firstName(f.name.trim()) })); return r; }), body: <>
      <Field label={t('Nome')} name="name" autoComplete="name" required minLength={2} maxLength={60} value={f.name} onChange={(e) => set({ name: e.target.value })} /><Field label={t('Nome de utilizador')} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={20} value={user} hint={said?.handle === user ? said.free ? t('@{handle} está livre.', { handle: user }) : t('@{handle} já tem dono.', { handle: user }) : t('3 a 20 letras sem acentos, números, ponto ou _')} onChange={(e) => set({ handle: e.target.value.toLowerCase() })} />{said?.handle === user && said.ideas.length > 0 && <Chips label={t('Nomes livres')} value={undefined} onChange={(handle) => set({ handle })} options={said.ideas.map((h) => [h, `@${h}`] as const)} />}
      <BirthDay label={t('Data de nascimento')} value={f.birth} hint={t('Usamos a data para as proteções da conta. A data completa não aparece no perfil.')} onChange={(birth) => set({ birth })} />
      {!flow && <>{!DEMO && <RegistrationContact sms={m.sms} value={f.contact} onChange={contact=>set({contact})} />}{pass(t('Palavra-passe'), true)}</>}</> },
    pedir: { title: t('Entrar com um código'), sub: t('Mandamos-te um código de seis números e já está.'), yes: t('Enviar código'), go: async () => { await send(); setStep('codigo'); }, body: to },
    codigo: { title: t('Confirma que és tu'), sub: t('Mandámos-te um código para {to}. Vale dez minutos.', { to: f.who }), yes: t('Entrar'), go: () => auth('loginCode', { to: f.who, code: f.code }), body: <>{code}{again}</> },
    segundo: { title: t('Verificação em dois passos'), sub: t('Só para termos a certeza de que és tu. Abre a tua aplicação de códigos, ou usa um código de recuperação.'), yes: t('Continuar'), go: () => auth('second', { flow: second, code: f.code }), body: code },
    recuperar: { title: t('Recuperar a palavra-passe'), yes: t('Mudar e entrar'), go: () => auth('reset', { to: f.who, code: f.code, password: f.password }), body: <>{to}<Button type="button" disabled={busy || !f.who || wait > 0} onClick={() => void run(send)}>{wait ? t('Enviar outra vez daqui a {n} s', { n: wait }) : t('Enviar código')}</Button>{code}{pass(t('Nova palavra-passe'), true)}</> },
  };
  const now = FORMS[step], login = step === 'entrar' || step === 'criar', social = login && !flow && (m.google || m.apple || m.passkeys);
  return (
    <div {...stylex.props(s.page)}>
      <div data-moldura data-mar="capa" className={`x-palco ${stylex.props(deckTheme, s.stage).className}`}><span {...stylex.props(s.brand)}><Mark size={40} />{BRAND}</span><h1 {...stylex.props(s.h1)}>{t('Entra, a\u00a0casa é\u00a0tua.')}</h1><Faces /><Show /></div>
      <main {...stylex.props(s.sheet)}><Stack gap={24} style={s.form}>
        {login && !deleting && state.accounts.length > 0 && <div><Text kind="strong">{t('Quem costuma entrar aqui')}</Text><ul>{state.accounts.map((a) => <Row key={a.id} flat lead={<Avatar who={a} size={40} />} title={a.name} sub={`@${a.handle}`} onClick={() => swap.mutate({ user: a.id })} />)}</ul></div>}
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); void run(now.go); }}><Stack gap={24}><div><h2 {...stylex.props(s.h2)}>{now.title}</h2>{now.sub && <Text kind="muted">{now.sub}</Text>}</div>{now.body}{step === 'criar' && !DEMO && <Text kind="small">{t('A conta começa privada. O nome e o nome de utilizador permitem encontrar-te; os teus dados opcionais do perfil, presença e contactos ficam limitados. Podes mudar a visibilidade nas Definições de privacidade.')}</Text>}{step === 'criar' && <Stack gap={8}><Text kind="strong">{t('Em segurança na Internet')}</Text><Text>{t(ONLINE_SAFETY_REMINDER)}</Text><Text kind="small">{t('Lê os')} <Link to="/termos" {...stylex.props(s.law)}>{t('Termos')}</Link> {t('e as')} <Link to="/regras" {...stylex.props(s.law)}>{t('Regras da comunidade')}</Link> ({TERMS}). {t('Consulta a')} <Link to="/privacidade" {...stylex.props(s.law)}>{t('Política de privacidade')}</Link> {t('para saber como tratamos os teus dados.')}</Text><CheckRow label={t('Aceito os Termos e as Regras da comunidade.')} checked={acceptedTerms} onChange={setAcceptedTerms} /></Stack>}<Wrong>{error}</Wrong><div className="x-entra"><Button type="submit" variant="primary" full style={s.submit} disabled={busy || (step==='criar' && !DEMO && !acceptedTerms)}>{busy ? t('É só um instante…') : now.yes}</Button></div></Stack></form>
        {social && <><span {...stylex.props(s.or)}>{t('ou')}</span><Stack gap={12}>{m.google && <a href={`/api/oauth/google${deleting?'?apagar=1':''}`} {...stylex.props(s.social)}>{t('Continuar com Google')}</a>}{m.apple && <a href={`/api/oauth/apple${deleting?'?apagar=1':''}`} {...stylex.props(s.social)}>{t('Continuar com Apple')}</a>}{m.passkeys && <Button icon={Fingerprint} full disabled={busy} onClick={() => void run(async () => (await import('../lib/passkey')).passkeyLogin())}>{t('Entrar com chave de acesso')}</Button>}</Stack></>}
        <Stack gap={4}>{step === 'entrar' ? <>{!deleting&&<Button variant="text" onClick={go('criar')}>{t('Criar conta')}</Button>}{(m.email || m.sms) && <><Button variant="text" onClick={go('pedir')}>{t('Entrar com um código')}</Button><Button variant="text" onClick={go('recuperar')}>{t('Esqueci-me da palavra-passe')}</Button></>}</> : <Button variant="text" onClick={go('entrar')}>{step === 'criar' ? t('Já sou de cá, quero entrar') : t('Voltar')}</Button>}</Stack>
        {login && <Text kind="muted">{t('Aqui não há publicidade nem contas de empresa. Há gente com quem combinar um café.')}</Text>}
        {DEMO && step === 'criar' && <Text kind="small">{t('Isto é uma demonstração, sem servidor. O teu perfil fica só neste navegador e as outras pessoas são fictícias.')}</Text>}
        <nav aria-label={t('Informação e ajuda')}><Line gap={12} wrap>{LAW().map(([to, name]) => <Link key={to} to={to} {...stylex.props(s.small)}>{name}</Link>)}</Line></nav>
      </Stack></main>
      <ModalHost /><EntryAskHost /><div role="status" aria-live="polite">{note && <div key={note.key} {...stylex.props(s.note)}>{note.text}</div>}</div>
    </div>
  );
}
