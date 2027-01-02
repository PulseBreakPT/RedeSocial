import {remotePath} from '../api/reviewScope';
import lua from '../art/marca/simbolo-noite.svg?no-inline';
import sol from '../art/marca/simbolo-dia.svg?no-inline';
import { TERMS, TERMS_DATE } from '../../core/termsVersion';
import { CITY_HINT } from '../lib/cityHint';
import { BirthDay } from '../ui/When';
import * as stylex from '@stylexjs/stylex';
import { Fingerprint, ShieldCheck } from 'lucide-react';
import { Suspense, lazy, useEffect, useId, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { auth, DEMO, type AuthOut } from '../api/backend';
import { authQuery, queryClient, useAuth, useAuthDo } from '../api/queries';
import { BRAND } from '../brand';
import { LAW } from '../legal/links';
import { t } from '../lib/i18n';
import { firstName, fold, inThrees, tidyPhone } from '../lib/util';
import { ONLINE_SAFETY_REMINDER } from '../legal/onlineSafety';
import { kept, useKeep } from '../lib/view';
import { saving, tone } from '../lib/prefs';
import { bp, c } from '../theme/tokens.stylex';
import { answer, usePending } from '../ui/ask';
import { Avatar, Button, Field, Icon } from '../ui/controls';
import { CheckRow, Chips, Line, Progress, Row, Stack, Text, Wrong } from '../ui/kit';
import { Mark, Wordmark } from '../ui/Mark';
import { ModalHost } from '../ui/modal';
import { toast, useToast } from '../ui/toast';
import { feel } from '../lib/touch';
import { still } from '../ui/motion';
import { PARTIDO, VISTO, type Ponto } from '../features/pecas/ponto';
import { Splash } from '../layout/Splash';
import { Onda } from './Onda';
import type { Lado } from './onda-contas';
import { Agua } from '../ui/Agua';
import './entry.css';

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

const s = stylex.create({
  law: { color: c.link, fontWeight: 600, textDecorationLine: 'underline', textUnderlineOffset: 3 }, small: { display: 'inline-flex', alignItems: 'center', minHeight: 32, fontSize: 13, color: { default: c.muted, ':hover': c.ink } },
  page: { minHeight: '100dvh', display: 'grid', gridTemplateColumns: { default: 'minmax(0, 1.15fr) minmax(440px, 1fr)', [bp.compact]: 'minmax(0, 1fr)' }, gridTemplateRows: { default: '1fr', [bp.compact]: 'auto 1fr' }, backgroundColor: 'var(--m)' },
  sheet: { display: 'grid', alignContent: { default: 'center', [bp.compact]: 'start' }, justifyItems: 'center', padding: { default: 48, [bp.phone]: '16px 16px 24px' }, borderRadius: { default: '24px 0 0 24px', [bp.compact]: '24px 24px 0 0' }, backgroundColor: c.wash, color: c.ink }, form: { display: 'grid', gap: 16, width: '100%', maxWidth: 420 }, h2: { fontSize: { default: 39, [bp.phone]: 31 }, fontWeight: 700, letterSpacing: '-.05em', lineHeight: 1.1 }, submit: { minHeight: 56, fontSize: 16 },
  or: { display: 'flex', alignItems: 'center', gap: 8, color: c.muted, fontSize: 13, '::before': { content: '""', flexGrow: 1, height: 1, backgroundColor: c.rule }, '::after': { content: '""', flexGrow: 1, height: 1, backgroundColor: c.rule } }, social: { display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: 12, fontWeight: 600, fontSize: 16, backgroundColor: { default: c.paper, ':hover': c.hover }, boxShadow: `inset 0 0 0 1px ${c.field}`, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 }, note: { position: 'fixed', bottom: 24, left: '50%', translate: '-50% 0', maxWidth: 'calc(100vw - 32px)', paddingBlock: 8, paddingInline: 16, borderRadius: 16, backgroundColor: c.ink, color: c.paper, fontWeight: 600, boxShadow: c.float },
});
/** O dia do próximo sábado, para o encontro que se vê ao lado do formulário. */
const SAT = ((d) => { d.setDate(d.getDate() + ((6 - d.getDay()) || 7)); return d.getDate(); })(new Date());
const toHandle = (name: string) => fold(name).trim().split(/\s+/).slice(0, 2).join('.').replace(/[^a-z0-9_.]/g, '').slice(0, 20);
/** «Zé» ou «Ju» dão um nome de utilizador curto de mais: leva logo um fim, em vez de um erro lá no fundo. */
const NEW = `gente.${1000 + Math.floor(Math.random() * 9000)}`;
/** E quem escreve o nome noutro alfabeto também leva uma sugestão, que pode trocar. */
const offer = (name: string) => { const h = toHandle(name); return h ? h.length < 3 ? `${h}.pt` : h : /\p{L}/u.test(name) ? NEW : ''; };
/** A idade, assim que a data está completa. Sem data não se diz nada. */
const years = (birth: string) => { if (!/^\d{4}-\d\d-\d\d$/.test(birth)) return undefined; const [y, m, d] = birth.split('-').map(Number) as [number, number, number], now = new Date(); return now.getFullYear() - y - (now.getMonth() + 1 < m || now.getMonth() + 1 === m && now.getDate() < d ? 1 : 0); };
const TERMS_DAY = new Date(`${TERMS_DATE}T12:00`).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' });
/** Cada nome de utilizador começa com a sua cor; muda-se no perfil. */
const toTone = (handle: string) => [...handle].reduce((n, x) => n + x.charCodeAt(0), 0) % 6;
const FORCE = ['Fraca', 'Razoável', 'Boa', 'Forte'];
/** De 0 a 3. O que mais conta é o tamanho; o nome da pessoa lá dentro não ajuda. */
export function strength(p: string, handle: string) { if (p.length < 8 || (handle.length > 2 && p.toLowerCase().includes(handle.split(/[._]/)[0]!)) || new Set(p).size < 5 || /^(\d+|[a-z]+)$/i.test(p) && p.length < 12) return 0; const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((k) => k.test(p)).length; return Math.min(3, (p.length >= 16 ? 2 : p.length >= 11 ? 1 : 0) + (kinds >= 3 ? 1 : 0) + 1 - (kinds < 2 && p.length < 16 ? 1 : 0)); }
import type {Locality} from '../../core/localidades';
function CityField({value,onChange}:{value?:Locality;onChange:(p?:Locality,text?:string)=>void}) {
  const [Picker,setPicker]=useState<typeof import('./CityPicker').CityPicker>(), [status,setStatus]=useState(''), [query,setQuery]=useState(value?.name??''), id=useId(), pending=useRef(false), alive=useRef(true), initial=useRef<{query:string;focus:boolean;start:number|null;end:number|null}>(undefined);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  const load=()=>{if(pending.current)return;pending.current=true;setStatus('A carregar localidades…');void import('./CityPicker').then(({CityPicker})=>{if(!alive.current)return;const field=document.getElementById(id) as HTMLInputElement|null;initial.current={query:field?.value??query,focus:document.activeElement===field,start:field?.selectionStart??null,end:field?.selectionEnd??null};setPicker(()=>CityPicker);},()=>{pending.current=false;if(alive.current)setStatus('Não foi possível carregar as localidades. Volta a escrever para tentar outra vez.');});};
  if(Picker)return <Picker value={value} onChange={onChange} initial={initial.current}/>;
  return <div><Field id={id} label="Cidade ou localidade (opcional)" aria-label="Cidade ou localidade (opcional)" role="combobox" autoComplete="off" maxLength={60} aria-autocomplete="list" aria-expanded={false} aria-describedby={`${id}-hint`} hintId={`${id}-hint`} hint={CITY_HINT} value={query} onFocus={load} onChange={e=>{onChange(undefined,e.target.value);setQuery(e.target.value);load();}}/>{status&&<Text kind="small"><span role="status">{status}</span></Text>}</div>;
}

const Casas = lazy(() => import('../features/pecas/Casas'));
type Step = 'entrar' | 'criar' | 'codigo' | 'pedir' | 'segundo' | 'recuperar';
const ERRORS: Record<string, string> = { social: 'Não deu para confirmar essa conta. Tenta outra vez.', semconta:'Não conseguimos entrar numa conta existente por este método. Tenta o método que usaste nessa conta.' };

// A sessão confirmada pelo servidor decide antes de se desenhar o formulário.
// O arranque no Android passa por /entrar, mesmo quando já existe sessão.
export default function Entry() {
  const { data: state, error, refetch } = useAuth(), [params] = useSearchParams(), location = useLocation();
  const other = params.get('apagar') === '1' || params.get('outra') === '1';
  if (!state) return <Splash error={error?.message} retry={() => void refetch()} />;
  if (state.me && !other) {
    const invite = params.get('convite'), from = (location.state as { from?: string } | null)?.from ?? (invite ? `/perfil/${invite}` : '/');
    return <><Splash /><Navigate to={from} replace /></>;
  }
  return <EntryForm state={state} />;
}

function EntryForm({ state }: { state: AuthOut<'state'> }) {
  const [params] = useSearchParams(), location = useLocation(), navigate = useNavigate(), flow = params.get('novo') ?? undefined, note = useToast(), invite = params.get('convite'), deleting=params.get('apagar')==='1';
  const registrationClosed = state.registrationClosed === true, [step, setStep] = useState<Step>(params.get('codigo') ? 'segundo' : deleting || registrationClosed ? 'entrar' : params.get('criar') || flow || DEMO || invite ? 'criar' : 'entrar'), [second, setSecond] = useState(params.get('codigo') ?? ''), [error, setError] = useState(ERRORS[params.get('erro') ?? ''] ?? ''), [busy, setBusy] = useState(false), [ponto, setPonto] = useState<Ponto>(), from = deleting?'/apagar-conta':(location.state as { from?: string } | null)?.from ?? (invite ? `/perfil/${invite}` : '/');
  // O formulário da conta nova fica do outro lado. Só se troca com o ecrã tapado pela mancha.
  const [lado, setLado] = useState<Lado>(step === 'criar' && !registrationClosed ? 'dir' : 'esq'), heading = useRef<HTMLHeadingElement>(null), previousStep = useRef(step);
  const passwordHintId = useId();
  useEffect(() => {
    if (previousStep.current !== step) { previousStep.current = step; heading.current?.focus(); }
  }, [step]);
  const [f, setF] = useState({ name: params.get('nome') ?? '', handle: undefined as string | undefined, birth: '', contact: '', password: '', who: '', code: '', ...(step==='criar' && !flow && kept.read<{ name: string; handle: string; birth: string; contact: string }>('registo')) }), set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x })), user = f.handle ?? offer(f.name), swap = useAuthDo('switchTo', { done: () => void enter() });
  useEffect(() => { document.title = `${t('Entrar')} | ${BRAND}`; }, []);
  // A água da entrada vem depois, e só para quem tem rede e aparelho de sobra.
  const page = useRef<HTMLDivElement>(null); useEffect(() => { if (saving() || typeof ResizeObserver === 'undefined') return; let end: (() => void) | undefined, on = true; void import('./entrada-agua').then((k) => { if (on && page.current) end = k.entrada(page.current); }, () => {}); return () => { on = false; end?.(); }; }, []);
  useEffect(()=>{const root=document.getElementById('root');if(!root)return;const observer=new MutationObserver(check);function check(){if(root?.querySelector('[data-dica]')){observer.disconnect();void import('../ui/tip').then(m=>m.startTips(true)).catch(()=>{});}}observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['data-dica']});check();return()=>observer.disconnect();},[]);
  // Ler os Termos a meio não apaga o que já se escreveu. A palavra-passe nunca se guarda.
  useKeep('registo', { name: f.name, handle: f.handle, birth: f.birth, contact: f.contact }, step==='criar' && !registrationClosed);
  async function enter() { kept.drop('registo'); queryClient.removeQueries({ predicate: (k) => k.queryKey[0] !== 'auth' }); await queryClient.fetchQuery({ ...authQuery, staleTime: 0 }); void navigate(from, { replace: true }); }
  const [acceptedTerms,setAcceptedTerms] = useState(false);
  const [city,setCity]=useState<Locality>(), [town,setTown]=useState(''), [allSafety,setAllSafety]=useState(false);
  useEffect(()=>{if(registrationClosed){setCity(undefined);setTown('');}},[registrationClosed]);
  const [seen, setSeen] = useState(false), [said, setSaid] = useState<{ handle: string; free: boolean; ideas: string[] }>(), force = strength(f.password, user), least = DEMO ? 8 : 15, terms = useRef<HTMLDivElement>(null);
  useEffect(() => { if (registrationClosed || step !== 'criar' || !/^[a-z0-9_.]{3,20}$/.test(user)) return; let on = true; const k = setTimeout(() => void auth('tryHandle', { handle: user }).then((r) => { if (on) setSaid({ handle: user, ...r }); }, () => {}), 350); return () => { on = false; clearTimeout(k); }; }, [user, step, registrationClosed]);
  const m = state.methods, minAge = m.adultBetaOnly ? 18 : 13, old = years(f.birth), sent = (location.state as { from?: string } | null)?.from ?? '', came = sent.startsWith('/p/') ? 'Entra para veres a publicação que te enviaram.' : /^\/perfil\/./.test(sent) ? 'Entra para veres o perfil que te enviaram.' : /^\/grupos\/./.test(sent) ? 'Entra para veres a comunidade que te enviaram.' : '', called = invite && /^[a-z0-9_.]{3,20}$/.test(invite) ? t('@{handle} chamou-te. Cria a conta e já se encontram.', { handle: invite }) : '';
  const run = async (fn: () => Promise<unknown>, code = false) => {
    if (ponto) return; setBusy(true); setError(''); if (code) setPonto('ver');
    try { const r = await fn() as { need?: string; flow?: string; user?: string } | undefined; if (r?.need === 'codigo') { setSecond(r.flow!); set({ code: '' }); setStep('segundo'); } else if (r?.user) { if (code) { setPonto('certo'); feel('certo'); if (!still()) await new Promise((ok) => setTimeout(ok, VISTO)); } await enter(); } setPonto(undefined); }
    // Só se parte e se esvazia o que está mesmo errado: sem rede, o código continua lá para tentar outra vez.
    catch (e) { const why = (e as Error).message; setError(t(why)); if (code && /código/i.test(why)) { setPonto('erro'); feel('erro'); setTimeout(() => { set({ code: '' }); setPonto(undefined); }, still() ? 0 : PARTIDO); } else setPonto(undefined); }
    setBusy(false);
  };
  const go = (k: Step) => () => {
    setError('');set({code:''});
    if(step==='criar'&&k!=='criar'){
      kept.drop('registo');set({name:'',handle:undefined,birth:'',contact:'',password:''});setAcceptedTerms(false);setCity(undefined);setTown('');
    }else if(k==='criar'&&step!=='criar'&&!flow){
      // A ida aos textos legais pode ter preservado um rascunho válido.
      // Não copiar dados expirados para o formulário de uma futura pessoa.
      set({name:'',handle:undefined,birth:'',contact:'',password:'',...kept.read<{name:string;handle:string;birth:string;contact:string}>('registo')});setAcceptedTerms(false);
    }
    setStep(k);
  }, words = <Field label={t('Código')} inputMode="numeric" autoComplete="one-time-code" required maxLength={20} value={f.code} onChange={(e) => set({ code: inThrees(e.target.value) })} />, boxes = (send: boolean) => <Suspense fallback={<div style={{ height: 92 }} />}><Casas key={step} label={t('Código')} value={f.code} onChange={(v) => set({ code: v })} send={send} ponto={ponto} /></Suspense>;
  const to = <Field label={t('Email ou telemóvel')} autoComplete="username" required maxLength={200} value={f.who} onChange={(e) => set({ who: e.target.value })} onBlur={() => set({ who: tidyPhone(f.who) })} />, pass = (label: string, fresh: boolean) => <div className="x-senha">
    <Field label={label} aria-label={label} aria-describedby={fresh ? passwordHintId : undefined} hintId={fresh ? passwordHintId : undefined} type={seen ? 'text' : 'password'} autoComplete={fresh ? 'new-password' : 'current-password'} required={!DEMO || !fresh} minLength={fresh ? DEMO ? 8 : 15 : 1} maxLength={200} value={f.password} hint={fresh ? DEMO ? t('Nesta demonstração não é obrigatória. Pelo menos 8 caracteres.') : t('Pelo menos 15 caracteres. Três ou quatro palavras juntas chegam.') : undefined} onChange={(e) => set({ password: e.target.value })} />
    <button type="button" aria-label={seen ? t('Esconder') : t('Mostrar')} aria-pressed={seen} onClick={() => setSeen(!seen)}>
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <path d="M1.8 12C4.1 7.5 7.5 5 12 5s7.9 2.5 10.2 7c-2.3 4.5-5.7 7-10.2 7S4.1 16.5 1.8 12Z" />
        <circle cx="12" cy="12" r="3" />{seen && <path d="M3 3l18 18" />}
      </svg>
    </button>
    {fresh && f.password && <Line gap={8}><span style={{ width: 90 }}><Progress value={(force + 1) / 4} label={t('Força da palavra-passe')} /></span><Text as="span" kind="small">{f.password.length < least ? t('Mais {n} e já chega', { n: least - f.password.length }) : t(FORCE[force]!)}</Text></Line>}
  </div>;
  const [saved, setSaved] = useState(false), [wait, setWait] = useState(0); useEffect(() => { if (!wait) return; const k = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(k); }, [wait]);
  // O botão nunca fica apagado sem explicação: diz o que falta e leva lá. Sem o visto, o pedido não sai.
  const agree = (e: MouseEvent<HTMLButtonElement>) => { if (step !== 'criar' || acceptedTerms || !e.currentTarget.form!.checkValidity()) return; e.preventDefault(); setError(t('Só falta aceitares os Termos e as Regras.')); terms.current?.querySelector('input')?.focus(); };
  const again = <Line gap={8} wrap><Button type="button" small disabled={busy || wait > 0} onClick={() => void run(send)}>{wait ? t('Enviar outra vez daqui a {n} s', { n: wait }) : t('Enviar outra vez')}</Button><Button type="button" small variant="text" onClick={go('pedir')}>{t('Mudar o contacto')}</Button></Line>;
  const send = async () => { await auth('sendCode', { to: f.who, why: step === 'recuperar' ? 'recuperar' : 'entrar' }); toast(t('Se esse contacto estiver confirmado numa conta, tentaremos enviar um código.')); setWait(45); };
  const FORMS: Record<Step, { title: string; sub?: string; yes: string; body: React.ReactNode; go: () => Promise<unknown> }> = {
    entrar: { title: t('Que bom ver-te outra vez'), yes: t('Entrar'), go: () => auth('login', { who: f.who, password: f.password }), body: <><Field label={t('Email, telemóvel ou nome de utilizador')} autoComplete="username webauthn" autoCapitalize="none" required maxLength={200} value={f.who} onChange={(e) => set({ who: e.target.value })} onBlur={() => set({ who: tidyPhone(f.who) })} />{pass(t('Palavra-passe'), false)}</> },
    criar: { title: flow ? t('Está quase') : t('Cria a tua conta'), sub: m.adultBetaOnly ? t('A beta inicial é reservada a pessoas com 18 anos ou mais.') : t('Diz-nos quem és para criares a conta.'), yes: t('Criar conta'), go: () => auth('register', { name: f.name, handle: user, birth: f.birth, tone: toTone(user), ...(acceptedTerms && {termsVersion:TERMS}), ...(f.contact.trim() && { contact: f.contact.trim() }), ...(f.password && { password: f.password }), ...(flow && { flow }), ...(city ? {localityId:city.id} : town.trim() && {city:town.trim()}) }).then((r) => { toast(t('Já cá estás, {name}. Fica à vontade.', { name: firstName(f.name.trim()) })); try { sessionStorage.setItem('largo:cara', '1'); } catch { /* fica para o perfil */ } return r; }), body: <>
      <Field label={t('Nome')} name="name" autoComplete="name" required minLength={2} maxLength={60} value={f.name} onChange={(e) => set({ name: e.target.value })} /><Field label={t('Nome de utilizador')} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={20} value={user} hint={said?.handle === user ? said.free ? t('@{handle} está livre.', { handle: user }) : t('@{handle} já tem dono.', { handle: user }) : t('É o teu @, para te encontrarem. 3 a 20 letras sem acentos, números, ponto ou _')} pattern="[a-z0-9_.]{3,20}" title={t('Escreve entre 3 e 20 letras sem acentos, números, ponto ou _')} onChange={(e) => set({ handle: e.target.value.toLowerCase() })} />{said?.handle === user && said.ideas.length > 0 && <Chips label={t('Nomes livres')} value={undefined} onChange={(handle) => set({ handle })} options={said.ideas.map((h) => [h, `@${h}`] as const)} />}
      <BirthDay label={t('Data de nascimento')} value={f.birth} hint={old !== undefined && old < minAge ? t('Ainda não dá: só a partir dos {n} anos.', { n: minAge }) : t('A partir dos {n} anos. Serve para te proteger; a data completa não aparece no perfil.', { n: minAge })} onChange={(birth) => set({ birth })} />
      {step==='criar'&&!registrationClosed&&<CityField value={city} onChange={(p,text='')=>{setCity(p);setTown(text);}}/>}
      {!flow && <>{!DEMO && <Field label={t('Email ou telemóvel')} autoComplete="email" required maxLength={200} value={f.contact} onChange={(e) => set({ contact: e.target.value })} onBlur={() => set({ contact: tidyPhone(f.contact) })} />}{pass(t('Palavra-passe'), true)}</>}</> },
    pedir: { title: t('Entrar com um código'), sub: t('Usa um email ou telemóvel já confirmado na tua conta. O código tem seis números.'), yes: t('Enviar código'), go: async () => { await send(); setStep('codigo'); }, body: to },
    codigo: { title: t('Confirma que és tu'), sub: t('Se {to} estiver confirmado numa conta, tentaremos enviar um código. Vale dez minutos.', { to: f.who }), yes: t('Entrar'), go: () => auth('loginCode', { to: f.who, code: f.code }), body: <>{boxes(true)}{again}</> },
    segundo: { title: t('Verificação em dois passos'), sub: t('Só para termos a certeza de que és tu. Abre a tua aplicação de códigos, ou usa um código de recuperação.'), yes: t('Continuar'), go: () => auth('second', { flow: second, code: f.code }), body: <>{saved ? words : boxes(true)}<Button type="button" small variant="text" onClick={() => { set({ code: '' }); setSaved(!saved); }}>{saved ? t('Usar o código da aplicação') : t('Usar um código de recuperação')}</Button></> },
    recuperar: { title: t('Recuperar a palavra-passe'), sub: t('Usa um email ou telemóvel já confirmado na tua conta.'), yes: t('Mudar e entrar'), go: () => auth('reset', { to: f.who, code: f.code, password: f.password }), body: <>{to}<Text kind="small">{t('Se ainda tens uma sessão aberta, não saias: em Definições > Segurança > Palavra-passe e contactos, escolhe «Juntar ou confirmar contacto».')}</Text><Button type="button" disabled={busy || !f.who || wait > 0} onClick={() => void run(send)}>{wait ? t('Enviar outra vez daqui a {n} s', { n: wait }) : t('Enviar código')}</Button>{boxes(false)}{pass(t('Nova palavra-passe'), true)}</> },
  };
  const now = FORMS[step], closedForm = registrationClosed && step === 'criar', login = step === 'entrar' || step === 'criar' && !closedForm, social = login && (!flow || registrationClosed) && (m.google || m.apple || m.passkeys && step === 'entrar');
  return (
    <div ref={page} {...stylex.props(s.page)} data-lado={lado}>
      <div className="x-palco" data-leve={saving() || undefined}>
        <Agua />
        <div className="x-assinatura">{saving() ? <Mark size={44} /> : <img data-marca src={tone() === 'dark' ? lua : sol} width={44} height={44} alt="" />}<Wordmark /></div>
        <h1><span className="x-veu"><span>Uma conversa </span></span><em className="x-veu"><span>puxa outra.</span></em></h1>
        <p className="x-diz">{t('A rede social dos portugueses, cá dentro e lá fora. Sem anúncios, sem lojas, só gente.')}</p>
        {/* Só decora: uma conversa que acaba em encontro marcado. */}
        <div className="en-cena" aria-hidden="true">{[['M', 'Quem vem jantar no sábado?', 0], ['', 'Eu. Levo a sobremesa.', 1], ['R', 'Já somos seis.', 0]].map(([who, k, me]) => <p key={k} data-eu={me || undefined}>{who && <i>{who}</i>}<span>{k}</span></p>)}
          <div className="en-marcado"><b><small>sáb.</small>{SAT}</b><span><strong>Jantar de sábado</strong><small>Às 20:00, vão 6 pessoas</small></span><em>Vou</em></div></div>
      </div>
      <main {...stylex.props(s.sheet)}><Onda lado={step === 'criar' && !registrationClosed ? 'dir' : 'esq'} onTapado={setLado} /><Stack gap={16} style={s.form}>
        {login && !deleting && !registrationClosed && !flow && <div role="group" aria-label={t('Tens conta?')} className="en-modo">{([['criar', t('Conta nova')], ['entrar', t('Já tenho conta')]] as const).map(([k, name]) => <button key={k} type="button" aria-pressed={step === k} onClick={() => { if (step !== k) go(k)(); }}>{name}</button>)}</div>}
        {DEMO && step === 'criar' && !closedForm && <p className="en-demo"><strong>{t('Isto é uma demonstração.')}</strong> {t('As pessoas que vais ver são inventadas e já fazem de tuas amigas. O que escreveres fica só neste navegador.')}</p>}
        {(came || called && step === 'criar') && !deleting && <Text><span role="status">{came ? t(came) : called}</span></Text>}
        {login && !deleting && state.accounts.length > 0 && <div><Text kind="strong">{t('Quem costuma entrar aqui')}</Text><ul>{state.accounts.map((a) => <Row key={a.id} flat lead={<Avatar who={a} size={40} />} title={a.name} sub={`@${a.handle}`} onClick={() => swap.mutate({ user: a.id })} />)}</ul></div>}
        {registrationClosed && !deleting && (step === 'entrar' || closedForm) && <Text kind="muted"><span role="status">{t('As inscrições estão temporariamente fechadas.')}</span></Text>}
        {!closedForm && <form onSubmit={(e: FormEvent) => { e.preventDefault(); void run(now.go, (step === 'codigo' || step === 'segundo' && !saved || step === 'recuperar') && f.code.length === 6); }}><Stack gap={16}><div><h2 ref={heading} tabIndex={-1} {...stylex.props(s.h2)}>{now.title}</h2>{now.sub && <Text kind="muted">{now.sub}</Text>}</div>{now.body}{step === 'criar' && !DEMO && <Text kind="small">{t('A conta começa privada. O nome e o nome de utilizador permitem encontrar-te; os teus dados opcionais do perfil, presença e contactos ficam limitados. Podes mudar a visibilidade nas Definições de privacidade.')}</Text>}{step === 'criar' && <div ref={terms}><Stack gap={12}><div className="en-seguro"><Icon as={ShieldCheck} size={22} /><div><Text kind="strong">{t('Em segurança na Internet')}</Text>{/* A um menor, e a quem ainda não disse a idade, mostra-se sempre tudo. */}{old === undefined || old < 18 || allSafety ? <p>{t(ONLINE_SAFETY_REMINDER)}</p> : <p>{t('Não partilhes códigos, a morada nem imagens íntimas, e desconfia de quem te pressiona.')} <button type="button" aria-expanded={false} onClick={() => setAllSafety(true)}>{t('Ler o aviso todo')}</button></p>}</div></div><Text kind="small">{t('Lê os')} <Link to="/termos" {...stylex.props(s.law)}>{t('Termos')}</Link> {t('e as')} <Link to="/regras" {...stylex.props(s.law)}>{t('Regras da comunidade')}</Link> {t('de {day}.', { day: TERMS_DAY })} {t('Consulta a')} <Link to="/privacidade" {...stylex.props(s.law)}>{t('Política de privacidade')}</Link> {t('para saber como tratamos os teus dados.')}</Text><CheckRow label={t('Aceito os Termos e as Regras da comunidade.')} checked={acceptedTerms} onChange={(on) => { setAcceptedTerms(on); setError(''); }} /></Stack></div>}<Wrong>{error}</Wrong><div className="x-entra"><Button type="submit" variant="primary" full style={s.submit} disabled={busy} onClick={agree}>{busy ? t('É só um instante…') : now.yes}</Button></div></Stack></form>}
        {social && <><span {...stylex.props(s.or)}>{t('ou')}</span><Stack gap={8}>{m.google && <a href={remotePath(`/api/oauth/google${deleting?'?apagar=1':''}`)} {...stylex.props(s.social)}>{t('Continuar com Google')}</a>}{m.apple && <a href={remotePath(`/api/oauth/apple${deleting?'?apagar=1':''}`)} {...stylex.props(s.social)}>{t('Continuar com Apple')}</a>}{m.passkeys && step === 'entrar' && <><Button icon={Fingerprint} full disabled={busy} onClick={() => void run(async () => (await import('../lib/passkey')).passkeyLogin())}>{t('Entrar com chave de acesso')}</Button><Text kind="small">{t('Usa a impressão digital, a cara ou o PIN deste aparelho, se já a criaste nas Definições.')}</Text></>}</Stack></>}
        <div className="x-alternativas"><Stack gap={4}>{step === 'entrar' ? <>{!deleting && !registrationClosed && <Button full onClick={go('criar')}>{t('Criar conta')}</Button>}{(m.email || m.sms) && <><Button variant="text" onClick={go('pedir')}>{t('Entrar com um código')}</Button><Button variant="text" onClick={go('recuperar')}>{t('Esqueci-me da palavra-passe')}</Button></>}</> : step === 'criar' && !flow && !registrationClosed ? null : <Button full variant={step === 'criar' ? 'secondary' : 'text'} onClick={go('entrar')}>{step === 'criar' ? t('Já tenho conta') : t('Voltar')}</Button>}</Stack></div>
        <nav aria-label={t('Informação e ajuda')}><Line gap={8} wrap>{LAW().map(([to, name]) => <Link key={to} to={to} {...stylex.props(s.small)}>{name}</Link>)}</Line></nav>
      </Stack></main>
      <ModalHost /><EntryAskHost /><div role="status" aria-live="polite">{note && <div key={note.key} {...stylex.props(s.note)}>{note.text}</div>}</div>
    </div>
  );
}
