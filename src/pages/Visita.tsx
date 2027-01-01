// Responder a um encontro ou entrar numa chamada sem conta, pela ligação que alguém abriu de propósito.
import './open.css';
import './visita.css';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, CalendarPlus, Globe, KeyRound, Link2Off, MapPin, Mic, MicOff, MonitorUp, PhoneOff, UsersRound, Video, VideoOff, type LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { VisitCall, VisitEvent } from '../../core/visita';
import { auth } from '../api/backend';
import { useAuth } from '../api/queries';
import { paper } from '../features/paper';
import { Splash } from '../layout/Splash';
import { ics } from '../lib/ics';
import { locale, t } from '../lib/i18n';
import { clock, download, firstName, fullDate, plural } from '../lib/util';
import { enterVisit, keepPass, passOf, quitVisit, turn, visitRoom, type Pass, type VisitRoom } from '../lib/visita';
import { Mark } from '../ui/Mark';
import { Avatar, Button, Field, Go, Icon } from '../ui/controls';
import { CheckRow, Chips, Select, Wrong } from '../ui/kit';

const Shell = ({ to, children }: { to?: string | undefined; children: ReactNode }) => { const go = useNavigate(), { data: s } = useAuth(); return <div className="v-tudo"><header className="v-topo"><Go to={s?.me ? '/' : '/entrar'} aria-label="Lusorae"><Mark size={32} /><strong>Lusorae</strong></Go>{s?.me ? to && <Button onClick={() => void go(to)}>{t('Abrir com a minha conta')}</Button> : <Button onClick={() => void go('/entrar', { state: { from: location.pathname } })}>{t('Entrar')}</Button>}</header>{children}</div>; };
const Fact = ({ icon, title, children }: { icon: LucideIcon; title: ReactNode; children?: ReactNode }) => <li><i><Icon as={icon} size={20} /></i><span><b>{title}</b>{children && <small>{children}</small>}</span></li>;
const Who = ({ name, set }: { name: string; set: (v: string) => void }) => <Field label={t('O teu nome')} autoComplete="name" maxLength={40} required minLength={2} value={name} onChange={(e) => set(e.target.value)} />;
const Privacy = ({ children }: { children: ReactNode }) => <p className="v-nota">{children} <Go to="/privacidade">{t('Política de privacidade')}</Go></p>;

function EventVisit({ token, first }: { token: string; first: VisitEvent }) {
  const [e, setE] = useState(first), [pass, setPass] = useState<Pass>(() => passOf(token)), [state, setState] = useState<'vou' | 'talvez'>(first.mine?.state ?? 'vou'), [n, setN] = useState(String(first.mine?.n ?? 0)), [adult, setAdult] = useState(!!first.mine), [busy, setBusy] = useState(false), [wrong, setWrong] = useState(''), [edit, setEdit] = useState(!first.mine), d = new Date(e.at), shut = e.cancelled || e.over;
  const send = async (to: 'vou' | 'talvez' | 'nao') => { setBusy(true); setWrong(''); try { const next = await auth('visitAnswer', { token, key: pass.key, name: pass.name.trim(), state: to, n: to === 'vou' ? Number(n) : 0, adult }) as VisitEvent; if (to !== 'nao') keepPass(token, { ...pass, name: pass.name.trim() }); setE({ ...next, ...(e.to && { to: e.to }) }); setEdit(to === 'nao'); } catch (x) { setWrong((x as Error).message); } finally { setBusy(false); } };
  return <Shell to={e.to}><main className="v-meio"><article className="v-ficha">
    <div className={`v-capa ${paper(e.tone).paper}`}><time dateTime={d.toISOString()}><b>{d.getDate()}</b>{d.toLocaleDateString(locale, { month: 'short' }).replace('.', '')}</time><div><small>{t('{name} convidou-te', { name: e.by })}</small><h1>{e.name}</h1></div></div>
    {e.about && <p>{e.about}</p>}
    <ul className="v-factos"><Fact icon={CalendarDays} title={d.toLocaleString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}>{clock(e.at)} – {new Date(e.end).toDateString() === d.toDateString() ? clock(e.end) : fullDate(e.end)}</Fact>
      <Fact icon={MapPin} title={e.place ?? t('O sítio aparece quando disseres que vais')}>{e.place && <a href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(e.place)}`} target="_blank" rel="noopener noreferrer">{t('Ver no mapa')}</a>}</Fact>
      {e.url && <Fact icon={Globe} title={t('Também se vê à distância')}><a href={e.url} target="_blank" rel="noopener noreferrer nofollow">{e.url.replace(/^https?:\/\//, '')}</a></Fact>}{e.access && <Fact icon={KeyRound} title={t('Como chegar lá')}>{e.access}</Fact>}
      <Fact icon={UsersRound} title={plural(e.going, 'pessoa vai', 'pessoas vão')}>{e.free !== undefined && plural(e.free, 'lugar livre', 'lugares livres')}</Fact></ul>
  </article>
    {shut ? <section className="v-ficha v-responde"><h2>{e.cancelled ? t('Este encontro foi cancelado') : t('Este encontro já passou')}</h2></section> : e.mine && !edit ? <section className="v-ficha v-responde" role="status"><h2>{e.mine.state === 'vou' ? t('Está combinado, {name}', { name: firstName(e.mine.name) }) : t('Ficaste como talvez, {name}', { name: firstName(e.mine.name) })}</h2>{e.mine.n > 0 && <p>{t('Levas {n}', { n: plural(e.mine.n, 'pessoa', 'pessoas') })}</p>}<div className="v-botoes">{e.mine.state === 'vou' && <Button variant="primary" icon={CalendarPlus} onClick={() => download(`${e.name}.ics`, ics({ id: e.id, at: e.at, until: e.end, name: e.name, place: e.place ?? '' }))}>{t('Guardar na agenda')}</Button>}<Button onClick={() => setEdit(true)}>{t('Mudar a resposta')}</Button><Button disabled={busy} onClick={() => void send('nao')}>{t('Já não vou')}</Button></div><Wrong>{wrong}</Wrong></section>
      : <form className="v-ficha v-responde" onSubmit={(x: FormEvent) => { x.preventDefault(); void send(state); }}><h2>{t('Vais?')}</h2><Chips label={t('A tua resposta')} value={state} onChange={setState} options={[['vou', t('Vou')], ['talvez', t('Talvez')]]} /><Who name={pass.name} set={(name) => setPass({ ...pass, name })} />
        {state === 'vou' && e.plus > 0 && <Select label={t('Quem vai contigo')} value={n} onChange={setN} options={[['0', t('Vou só eu')], ...Array.from({ length: e.plus }, (_, k) => [String(k + 1), t('Mais {n}', { n: plural(k + 1, 'pessoa', 'pessoas') })] as const)]} />}
        <CheckRow label={t('Tenho 18 anos ou mais')} checked={adult} onChange={setAdult} /><Wrong>{wrong}</Wrong><Button type="submit" variant="primary" full disabled={busy || !adult || pass.name.trim().length < 2}>{t('Responder')}</Button></form>}
    <Privacy>{t('O teu nome e a resposta só os vê quem organiza. Apagam-se sete dias depois do encontro.')}</Privacy>
  </main></Shell>;
}

function Film({ stream, mirror, whole }: { stream: MediaStream; mirror?: boolean; whole?: boolean }) { const ref = useRef<HTMLVideoElement>(null); useEffect(() => { const v = ref.current!; v.srcObject = stream; void v.play().catch(() => {}); }, [stream]); return <video ref={ref} autoPlay muted playsInline data-espelho={mirror || undefined} data-inteiro={whole || undefined} />; }
function Sound({ stream }: { stream: MediaStream }) { const ref = useRef<HTMLAudioElement>(null); useEffect(() => { const a = ref.current!, go = () => void a.play().catch(() => {}); a.srcObject = stream; go(); addEventListener('pointerdown', go, { once: true }); return () => removeEventListener('pointerdown', go); }, [stream]); return <audio ref={ref} autoPlay />; }
const Turn = ({ on, yes, no, icon, off, run }: { on: boolean; yes: string; no: string; icon: LucideIcon; off: LucideIcon; run: () => void }) => <button type="button" aria-label={on ? yes : no} aria-pressed={on} onClick={run}><Icon as={on ? icon : off} size={24} /></button>;
function Inside({ r, name, title }: { r: VisitRoom; name: string; title: string }) {
  const screen = r.members.find((m) => m.share), shared = screen && r.seen[screen.peer]?.streams.find((x) => x.id === screen.share), camOf = (m: VisitRoom['members'][number]) => r.seen[m.peer]?.streams.find((x) => x.id !== m.share), n = r.members.length + 1;
  const face = (key: string, who: string, tone: number, cam: MediaStream | undefined, mic: boolean, note?: string, mirror?: boolean) => <div key={key} className={`v-cara ${paper(tone).paper}`}>{cam ? <Film stream={cam} mirror={!!mirror} /> : <Avatar who={{ id: key, name: who, tone }} size={96} />}<span>{!mic && <Icon as={MicOff} size={14} />}{who}{note && `, ${note}`}</span></div>;
  return <div className="v-chamada"><header><strong>{title}</strong><small role="status">{r.offline ? t('Sem rede. A tentar voltar…') : plural(n, 'pessoa', 'pessoas')}</small></header>
    {r.members.map((m) => (r.seen[m.peer]?.streams ?? []).filter((x) => x.getAudioTracks().length).map((x) => <Sound key={x.id} stream={x} />))}
    <div className="v-palco" data-ecra={!!screen || undefined} data-n={n}>{screen && <div className="v-cara v-partilha">{shared ? <Film stream={shared} whole /> : <Icon as={MonitorUp} size={48} />}<span>{t('Ecrã de {name}', { name: firstName(screen.name) })}</span></div>}{r.members.map((m) => face(m.peer, firstName(m.name), m.tone, m.cam ? camOf(m) : undefined, m.mic, r.seen[m.peer]?.state === 'connected' || m.peer.startsWith('demo-') ? undefined : t('a ligar…')))}{face(r.peer, `${firstName(name)} (${t('tu')})`, 0, r.video ? r.cam : undefined, r.mic, undefined, true)}</div>
    <div className="v-comandos"><Turn on={r.mic} yes={t('Desligar o microfone')} no={t('Ligar o microfone')} icon={Mic} off={MicOff} run={() => void turn('mic', !r.mic)} /><Turn on={r.video} yes={t('Desligar a câmara')} no={t('Ligar a câmara')} icon={Video} off={VideoOff} run={() => void turn('cam', !r.video)} /><button type="button" data-sair aria-label={t('Sair da chamada')} onClick={quitVisit}><Icon as={PhoneOff} size={24} /></button></div></div>;
}
const WAIT = { 'a-entrar': ['A preparar…', 'O navegador pode pedir para usar o microfone e a câmara.'], ninguem: ['Ainda não está lá ninguém', 'Fica por aqui. Assim que alguém entrar, batemos à porta por ti.'], espera: ['Já batemos à porta', 'Quem abriu a chamada está a ver o teu nome e vai deixar-te entrar.'], fechada: ['A porta está fechada', 'Quem abriu a chamada não está a receber mais ninguém por agora.'], cheia: ['Há muita gente à porta', 'Espera um pouco. Tentamos outra vez por ti.'] } as const;
function CallVisit({ token, c, again }: { token: string; c: VisitCall; /** Quantos lá estão pode ter mudado. */ again: () => void }) {
  const r = visitRoom.use(), [pass, setPass] = useState<Pass>(() => passOf(token)), [adult, setAdult] = useState(false), [want, setWant] = useState({ mic: true, cam: c.video }), over = r?.state === 'acabou' || r?.state === 'recusada';
  const idle = !r || over, been = useRef(false); useEffect(() => { if (!idle) been.current = true; else if (been.current) { been.current = false; again(); } }, [idle, again]);
  useEffect(() => () => { quitVisit(); visitRoom.set(null); }, [token]);
  if (r?.state === 'dentro') return <Inside r={r} name={pass.name} title={c.title} />;
  const start = () => { const p = { ...pass, name: pass.name.trim() }; keepPass(token, p); void enterVisit(token, p, want); };
  if (r && !over) { const [a, b] = WAIT[r.state as keyof typeof WAIT]; return <Shell><main className="v-vazio" role="status"><span className="v-pulsa"><Avatar who={{ id: token, name: pass.name, tone: 0 }} size={96} /></span><h1>{r.offline ? t('Estás sem rede') : t(a)}</h1><p>{r.offline ? t('Continuamos a tentar.') : t(b)}</p>{r.error && <p>{r.error}</p>}<Button onClick={quitVisit}>{t('Desistir')}</Button></main></Shell>; }
  if (over) return <Shell to={c.to}><main className="v-vazio"><Icon as={PhoneOff} size={40} /><h1>{r!.state === 'recusada' ? t('Não te deixaram entrar') : t('A chamada acabou')}</h1><p>{r!.error ?? (r!.state === 'recusada' ? t('Fala com quem te enviou a ligação.') : t('A ligação pode voltar a ser usada. Se combinaram outra hora, guarda-a.'))}</p>{r!.state === 'acabou' && <Button onClick={() => visitRoom.set(null)}>{t('Voltar ao convite')}</Button>}</main></Shell>;
  return <Shell to={c.to}><main className="v-meio"><form className="v-ficha v-responde" onSubmit={(e) => { e.preventDefault(); start(); }}><small>{t('{name} convidou-te para conversar', { name: c.by })}</small><h1>{c.title}</h1><p>{c.locked ? t('A porta está fechada por agora.') : c.n ? plural(c.n, 'pessoa lá dentro', 'pessoas lá dentro') : t('Ainda ninguém entrou')}</p>
    <Who name={pass.name} set={(name) => setPass({ ...pass, name })} /><CheckRow label={t('Entrar com o microfone ligado')} checked={want.mic} onChange={(mic) => setWant({ ...want, mic })} /><CheckRow label={t('Entrar com a câmara ligada')} checked={want.cam} onChange={(cam) => setWant({ ...want, cam })} /><CheckRow label={t('Tenho 18 anos ou mais')} checked={adult} onChange={setAdult} />
    <Button type="submit" variant="yes" full icon={c.video ? Video : Mic} disabled={!adult || pass.name.trim().length < 2 || typeof RTCPeerConnection === 'undefined'}>{t('Bater à porta')}</Button></form>
    <Privacy>{t('O teu nome só existe durante a chamada. O som e a imagem vão diretos entre os participantes, que podem ver o teu endereço de rede.')}</Privacy></main></Shell>;
}
export default function Visita() {
  const { token = '' } = useParams(), { data, error, refetch } = useQuery({ queryKey: ['visita', token], queryFn: () => auth('visit', { token, key: passOf(token).key }), retry: false, staleTime: Infinity, gcTime: 0 }), again = useCallback(() => void refetch(), [refetch]), lost = !!error && (error as { offline?: boolean }).offline;
  useEffect(() => { const old = document.title; document.title = data ? `${data.kind === 'encontro' ? data.name : data.title} · Lusorae` : 'Lusorae'; return () => { document.title = old; }; }, [data]);
  if (error) return <Shell><main className="v-vazio"><Icon as={Link2Off} size={40} /><h1>{lost ? t('Estás sem rede') : t('Esta ligação já não está aberta')}</h1><p>{lost ? t('Vê a ligação e tenta outra vez.') : t('Pede outra a quem te convidou.')}</p>{lost && <Button variant="primary" onClick={() => void refetch()}>{t('Tentar outra vez')}</Button>}</main></Shell>;
  if (!data) return <Splash />; return data.kind === 'encontro' ? <EventVisit key={token} token={token} first={data} /> : <CallVisit key={token} token={token} c={data} again={again} />;
}
