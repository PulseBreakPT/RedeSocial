// Criar ou editar uma comunidade. Só se descarrega quando se abre.
import * as stylex from '@stylexjs/stylex';
import { Check, ChevronDown, Plus } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { PAGES, pageOf, type PageKind } from '../../core/paginas';
import type { Group } from '../../core/types';
import type { In } from '../api/backend';
import { useDo } from '../api/queries';
import { t } from '../lib/i18n';
import { pick, send } from '../lib/media';
import { kept, useKeep } from '../lib/view';
import { fullDate } from '../lib/util';
import { Area, Avatar, Button, Field, Heading, Icon, PAPERS } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Line, Select, Stack, Switch, Text, Wrong } from '../ui/kit';
import { Photo } from '../ui/media';
import { Segments } from '../ui/Segments';
import { Words } from '../ui/WordsField';
import { toast } from '../ui/toast';
import { Abrir } from './comunidade/Abrir';
import { IDEIAS, ideiaDe, REGRAS } from './comunidade/ideias';
import { Porta } from './comunidade/Porta';
import { Regras } from './comunidade/Regras';
import { coverStyle, groupCover } from './coverArt';
import { Mold } from './FloorPicker';
import { INK } from './ink';
import { PRIVACY } from './people';
import './janelas.css';
import './comunidade/criar.css';

type Form = In<'createGroup'>;
/** Um valor que já lá estava e não está na lista continua a poder ver-se. */
const choices = (list: [number, string][], now = 0) => (list.some(([n]) => n === now) ? list : [...list, [now, String(now)] as [number, string]]).map(([n, name]) => [String(n), name] as const);
const STEPS = ['O assunto', 'Quem entra', 'A casa'] as const, DRAFT = 'comunidade-nova';
/** Como vai aparecer aos outros, enquanto se escreve. */
function Preview({ f }: { f: Form }) {
  return <div role="img" aria-label={t('Como vai aparecer: {name}', { name: f.name || t('ainda sem nome') })} data-mar="capa" className={`g-previa ${stylex.props(PAPERS[f.tone] ?? PAPERS[0]).className}`} style={f.cover ? undefined : coverStyle(f.floor ?? -1, true, true)}>{f.cover && <Photo id={f.cover} />}<Avatar who={{ name: f.name || '?', tone: f.tone, ...(f.photo && { photo: f.photo }) }} size={48} square /><span><b>{f.name.trim() || t('O nome fica aqui')}</b><small>{[t(PRIVACY[f.privacy]), f.topic.trim()].filter(Boolean).join(', ')}</small></span></div>;
}
export function GroupForm({ g, name, done, onClose, page = !!g && !!pageOf(g) }: { name: string; /** Página de artista, clube ou projeto: só a equipa publica, os outros seguem. */ page?: boolean; g?: Group | undefined; done?: ((id: string) => void) | undefined; onClose: () => void }) {
  const saving = useRef(false), alive = useRef(true), guided = !g && !page, [old] = useState(() => (guided && !name ? kept.read<Form>(DRAFT) : {}));
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const leave = () => { if (!alive.current) return; alive.current = false; onClose(); };
  const blank: Form = { ...(!page && { opens: g?.opens ?? 'publicacoes' }), questions: g?.questions ?? [], ...(g && !page && { nameless: !!g.nameless, auto: g.auto ?? {}, combos: g.combos ?? [], watch: g.watch ?? '' }), excluded: g?.excluded ?? '', name: g?.name ?? name, about: g?.about ?? '', topic: g?.topic ?? (page ? PAGES.artista : ''), privacy: g?.opening ? 'publico' : g?.privacy ?? 'publico', rules: g?.rules ?? [], askJoin: g?.askJoin ?? false, askPost: g?.askPost ?? false, welcome: g?.welcome ?? '', tone: g?.tone ?? 0, ...(g?.floor !== undefined && { floor: g.floor }), ...(g?.photo && { photo: g.photo }), ...(g?.cover && { cover: g.cover }) };
  const [f, setF] = useState<Form>({ ...blank, ...old }), [error, setError] = useState(''), [busy, setBusy] = useState(false), [step, setStep] = useState(0), set = (x: Partial<Form>) => { if (alive.current && !saving.current) setF((o) => ({ ...o, ...x })); };
  // Fechar sem querer não deita fora o que já se escreveu. Fica só nesta visita.
  useKeep(DRAFT, f, guided && (!!f.name || !!f.about || !!f.topic));
  const make = useDo('createGroup', { quiet: true, done: (r) => { kept.drop(DRAFT); if (alive.current) { leave(); done?.(r.id); } } }), save = useDo('updateGroup', { quiet: true, also: ['posts', 'chats'], ok: t('Guardado.'), done: leave }), bad = { onError: (e: Error) => { saving.current = false; if (alive.current) setError(t(e.message)); } }, pending = make.isPending || save.isPending;
  const up = async (k: 'photo' | 'cover') => { if (!alive.current || saving.current) return; const [x] = await pick('image/*'); if (!x || !alive.current || saving.current) return; setBusy(true); try { set({ [k]: (await send(x, { max: k === 'photo' ? 512 : 1800 })).id }); } catch (e) { toast((e as Error).message); } setBusy(false); };
  // Ao mudar de passo, a folha volta ao cimo e o leitor de ecrã ouve o título novo.
  const title = useRef<HTMLHeadingElement>(null), was = useRef(0), side = step < was.current ? '-16px' : '16px';
  useLayoutEffect(() => { if (was.current === step) return; was.current = step; const el = title.current; el?.focus({ preventScroll: true }); for (let k = el?.parentElement; k; k = k.parentElement) if (k.scrollTop) { k.scrollTop = 0; break; } }, [step]);
  const last = !guided || step === STEPS.length - 1, idea = ideiaDe(f.topic), offer = [...(idea?.rules ?? []), ...REGRAS].filter((k, i, l) => l.indexOf(k) === i);
  const submit = (e: FormEvent) => { e.preventDefault(); if (!alive.current || saving.current || busy) return; if (!last) return setStep(step + 1); saving.current = true; setError(''); const clean = { ...f, questions: asked.map((k) => k.trim()).filter(Boolean) }; if (g) save.mutate({ id: g.id, ...clean }, bad); else make.mutate(clean, bad); };
  const choose = (topic: string) => { const next = ideiaDe(topic)!, mine = !f.about.trim() || IDEIAS.some((k) => k.about === f.about); set({ topic, floor: groupCover(next.capa ?? topic), ...(mine && { about: next.about }), rules: f.rules.filter((r) => !idea?.rules.includes(r)) }); };

  const asked = f.questions ?? [], rule = f.auto ?? {}, auto = (x: Partial<NonNullable<Form['auto']>>) => set({ auto: { ...rule, ...x } });
  const mold = <Mold square name={f.name} line={f.about || f.topic} tone={f.tone} floor={f.floor} photo={f.photo} cover={f.cover} busy={busy} onPick={(k) => void up(k)} onChange={set} />;
  const who = <><Field label={t('Nome')} required minLength={3} maxLength={60} value={f.name} onChange={(e) => set({ name: e.target.value })} /><Area label={t('Sobre o que é')} maxLength={500} value={f.about} onChange={(e) => set({ about: e.target.value })} /></>;
  const topic = <Field label={guided ? t('Outro assunto') : t('Tema')} maxLength={30} value={guided && idea ? '' : f.topic} onChange={(e) => set({ topic: e.target.value })} />;
  const door = <><Porta value={f.privacy} ask={f.askJoin || !!f.questions?.length} onChange={(privacy) => set({ privacy, askJoin: privacy !== 'publico' || (g?.privacy === 'publico' && g.askJoin) })} />
    {g && g.privacy !== 'publico' && f.privacy === 'publico' && <Text kind="small">{g.opening ? t('Passa a pública a {when}. Se escolheres outra opção, fica como está.', { when: fullDate(g.opening) }) : t('Avisamos toda a gente e abre daqui a três dias. O que já lá está continua só para quem lá está agora.')}</Text>}
    {f.privacy === 'publico' && <Switch label={t('Aprovar quem quer entrar')} checked={f.askJoin} onChange={(askJoin) => set({ askJoin })} />}
    {f.privacy !== 'secreto' && <Stack gap={8}>{[...asked, ...(asked.length < 3 ? [''] : [])].map((q, i) => <Field key={i} label={i ? t('Pergunta {n} (opcional)', { n: i + 1 }) : t('Pergunta à entrada')} maxLength={160} value={q} onChange={(e) => set({ questions: Object.assign([...asked], { [i]: e.target.value }) })} onBlur={() => set({ questions: asked.filter((k) => k.trim()) })} />)}<Text kind="small">{t('Até três. Quem quer entrar responde, e a equipa lê antes de aceitar.')}</Text></Stack>}
    {g && !g.circle && (f.askJoin || f.privacy !== 'publico' || asked.length > 0) && <Switch label={t('Entra logo quem já tem cá amigos')} checked={!!rule.friends} onChange={(friends) => auto({ friends })} />}</>;
  const watch = <>{g && !g.circle && <><Switch label={t('Deixar publicar sem nome')} hint={t('Os membros não veem quem foi. Quem modera vê sempre.')} checked={!!f.nameless} onChange={(nameless) => set({ nameless })} />
    <Switch label={t('Ver antes a primeira publicação de cada pessoa')} checked={!!rule.first} onChange={(first) => auto({ first })} />
    <Switch label={t('Ver antes o que leva ligações')} checked={!!rule.links} onChange={(links) => auto({ links })} />
    <Select label={t('Contas novas esperam pela equipa')} hint={t('Ao entrar e ao publicar.')} value={String(rule.fresh ?? 0)} onChange={(v) => auto({ fresh: Number(v) })} options={choices([[0, t('Não')], [7, t('Com menos de 7 dias')], [30, t('Com menos de 30 dias')], [90, t('Com menos de 90 dias')]], rule.fresh)} />
    <Select label={t('Publicações de cada pessoa em 24 horas')} value={String(rule.cap ?? 0)} onChange={(v) => auto({ cap: Number(v) })} options={choices([[0, t('Sem limite')], ...[1, 2, 3, 5, 10].map((n) => [n, String(n)] as [number, string])], rule.cap)} /></>}<Switch label={t('Aprovar as publicações antes de aparecerem')} checked={f.askPost} onChange={(askPost) => set({ askPost })} /><Field label={t('Expressões bloqueadas')} hint={t('Separa as palavras ou expressões com vírgulas.')} maxLength={300} value={f.excluded} onChange={(e) => set({ excluded: e.target.value })} />{g && !g.circle && <><Field label={t('Expressões a vigiar')} hint={t('Não travam nada. A equipa recebe um aviso e vê com calma.')} maxLength={300} value={f.watch ?? ''} onChange={(e) => set({ watch: e.target.value })} /><Switch label={t('Etiquetas que aparecem sozinhas')} hint={t('Quem chegou há pouco e quem mais participa. O que sai sem nome não conta.')} checked={!!rule.badges} onChange={(badges) => auto({ badges })} /><Regras value={f.combos ?? []} onChange={(combos) => set({ combos })} /></>}</>;
  const rules = <>{guided && <div className="g-junta" role="group" aria-label={t('Regras já escritas')}>{offer.map((r) => { const on = f.rules.includes(r); return <button key={r} type="button" aria-pressed={on} onClick={() => set({ rules: on ? f.rules.filter((k) => k !== r) : [...f.rules, r].slice(0, 12) })}><Icon as={on ? Check : Plus} size={18} />{t(r)}</button>; })}</div>}<Words label={guided ? t('Uma regra tua') : t('Regras')} hint={t('Uma de cada vez. Carrega em Enter para juntar.')} value={guided ? f.rules.filter((r) => !offer.includes(r)) : f.rules} max={12} length={200} onChange={(mine) => set({ rules: guided ? [...f.rules.filter((r) => offer.includes(r)), ...mine].slice(0, 12) : mine })} /></>;
  const hello = <><Area label={t('Boas-vindas')} hint={t('Quem entra lê isto antes de tudo o resto.')} maxLength={300} value={f.welcome ?? ''} onChange={(e) => set({ welcome: e.target.value })} />{guided && idea && !f.welcome?.trim() && <Line gap={8} between><Text as="span" kind="muted">«{t(idea.welcome)}»</Text><Button small onClick={() => set({ welcome: idea.welcome })}>{t('Usar')}</Button></Line>}</>;
  const entry = <Abrir value={f.opens ?? 'publicacoes'} onChange={(opens) => set({ opens })} />;
  const Part = ({ name: k, children }: { name: string; children: ReactNode }) => <Stack gap={12}><Heading small>{k}</Heading>{children}</Stack>;

  const body = guided ? <Stack gap={12}>
    <ol className="g-rumo" style={INK} aria-label={t('Passos')}>{STEPS.map((k, i) => <li key={k}><button type="button" disabled={i > step} aria-current={i === step ? 'step' : undefined} data-feito={i < step || undefined} onClick={() => setStep(i)}>{t(k)}</button></li>)}</ol>
    {step < 2 && <Preview f={f} />}
    <div key={step} className="g-passo" style={{ ...INK, '--vem': side } as CSSProperties}>
      <h3 ref={title} tabIndex={-1}>{t(['À volta de quê?', 'Quem pode entrar?', 'Põe-na a teu gosto'][step]!)}</h3>
      <Text kind="muted">{t(['Escolhe um assunto e dá-lhe um nome. O resto propomos nós.', 'Vê o que muda em cada uma. Podes mudar de ideias mais tarde.', 'Nada disto é obrigatório. Podes criar já e acabar depois.'][step]!)}</Text>
      {step === 0 ? <><div role="group" aria-label={t('Assunto')} className="j-ideias">{IDEIAS.map((k) => <button key={k.topic} type="button" aria-pressed={k.topic === f.topic} onClick={() => choose(k.topic)}><Icon as={k.icon} size={24} />{t(k.topic)}</button>)}</div>{topic}{who}</>
        : step === 1 ? door
          : <>{mold}{entry}<Stack gap={8}><Text kind="strong">{t('Regras da casa')}</Text>{rules}</Stack>{hello}<details className="g-mais"><summary>{t('Vigiar o que se publica')}<Icon as={ChevronDown} /></summary><Stack gap={12}>{watch}</Stack></details></>}
    </div>
  </Stack> : page ? <Stack gap={12}><Segments label={t('De que é a página')} value={pageOf(f) ?? 'artista'} options={[['artista', t('Artista')], ['clube', t('Clube')], ['projeto', t('Projeto')]] satisfies [PageKind, string][]} onChange={(k) => set({ topic: PAGES[k] })} /><Text kind="muted">{t('Só a equipa publica. Quem segue comenta e recebe as novidades. Cria só a página de um projeto em que participas.')}</Text>{mold}{who}{rules}{hello}</Stack>
    : <Stack gap={24}><Stack gap={12}>{mold}{who}{topic}</Stack>{!g?.circle && Part({ name: t('Quem entra'), children: door })}{Part({ name: t('A casa'), children: <>{entry}{rules}{hello}</> })}{Part({ name: t('O que se publica'), children: watch })}</Stack>;
  return <Dialog quiet={guided || !!g || !!f.name} title={page ? g ? t('Editar página') : t('Nova página') : g ? t('Editar comunidade') : t('Nova comunidade')} onClose={leave} foot={<>{guided && step > 0 && !pending ? <Button onClick={() => setStep(step - 1)}>{t('Voltar')}</Button> : <Button data-cancela={pending ? undefined : ''} onClick={leave}>{t(pending ? 'Sair' : 'Cancelar')}</Button>}<Button type="submit" form="grupo" variant="primary" disabled={busy || pending} progress={pending || null}>{pending ? t(g ? 'A guardar…' : 'A criar…') : g ? t('Guardar') : !last ? t('Continuar') : guided ? t('Criar comunidade') : t('Criar')}</Button></>}><form id="grupo" onSubmit={submit}><fieldset disabled={pending} style={{ minWidth: 0 }}>{body}</fieldset><div role="status">{pending && t('A aguardar confirmação. O pedido continua mesmo que saias.')}</div><Wrong>{error}</Wrong></form></Dialog>;
}
