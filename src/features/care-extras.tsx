import {REVIEW_PREFIX_BUILD} from '../api/reviewScope';
import {REVIEW_RESERVED} from '../../core/reviewPrefix';
// Cuidar de si e dos outros: afastar alguém por uns dias, sossego, mais tempo, revisão da privacidade, notas à espera, dados e aplicação.
import { BellOff, Clock3, EyeOff, Moon, ShieldCheck, Sunrise, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Me, Person, Settings as S } from '../../core/types';
import { DEMO, type In } from '../api/backend';
import { useDo, useGet, useMe } from '../api/queries';
import { locale, t } from '../lib/i18n';
import { discard, outbox, retry } from '../lib/outbox';
import { lightVideo, prefsSaved, saving, setPrefs, usePrefs } from '../lib/prefs';
import { install, installed } from '../lib/pwa';
import { ago, bytes, clock, firstName, plural, sameDay } from '../lib/util';
import { ask } from '../ui/ask';
import { Button, Card, Go, GoButton, Heading, Icon } from '../ui/controls';
import { Secao } from '../ui/Linhas';
import { Segments } from '../ui/Segments';
import { Dialog } from '../ui/Dialog';
import { Chips, Line, Pad, Progress, Stack, Tag, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import { Tidy } from './people-extras';

const Block = Secao;
export const until = (at: number) => new Date(at).toLocaleString(locale, at - Date.now() > 6 * 864e5 ? { day: 'numeric', month: 'long' } : sameDay(at, Date.now()) ? { hour: '2-digit', minute: '2-digit' } : { weekday: 'long', hour: '2-digit', minute: '2-digit' });

// ---------- afastar alguém ----------
type Long = '1' | '7' | '30' | '0';
const HOW = [['silencia', VolumeX, 'Silenciar', 'Deixas de ver o que publica e as mensagens não tocam. Continuam ligados e não fica a saber.'], ['restringe', EyeOff, 'Restringir', 'Os comentários que te fizer só essa pessoa os vê, e as mensagens não te avisam. Bom para quando não queres cortar de vez.']] as const;
export const openKeepAway = (who: Pick<Person, 'id' | 'name'>, gone?: () => void) => show((close) => <KeepAway who={who} gone={gone} onClose={close} />);
function KeepAway({ who, gone, onClose }: { who: Pick<Person, 'id' | 'name'>; gone: (() => void) | undefined; onClose: () => void }) {
  const { data: p } = useGet('getProfile', { who: who.id }), [days, setDays] = useState<Long>('7'), link = useDo('setLink', { also: ['posts', 'chats'] }), block = useDo('block', { also: ['posts', 'chats'] }), name = firstName(who.name), on = { silencia: !!p?.muted, restringe: !!p?.restricted };
  return <Dialog title={t('Afastar {name}', { name })} onClose={onClose}><Stack gap={16}>
    <Stack gap={8}><Text kind="strong">{t('Durante quanto tempo?')}</Text><Chips label={t('Durante quanto tempo?')} value={days} onChange={setDays} options={[['1', t('Um dia')], ['7', t('Uma semana')], ['30', t('Um mês')], ['0', t('Até eu mudar')]]} /></Stack>
    {HOW.map(([kind, As, label, why]) => <Line key={kind} between gap={12}><Line gap={8}><As size={20} aria-hidden style={{ flexShrink: 0 }} /><div><Text kind="strong">{t(label)}</Text><Text kind="muted">{on[kind] ? kind === 'silencia' && p?.mutedUntil ? t('Silenciado até {when}.', { when: until(p.mutedUntil) }) : t('Está ligado.') : t(why)}</Text></div></Line><span style={{ flexShrink: 0 }}><Button small disabled={!p || link.isPending} variant={on[kind] ? undefined : 'primary'} onClick={() => link.mutate({ who: who.id, kind, on: !on[kind], ...(!on[kind] && days !== '0' && { days: Number(days) }) }, { onSuccess: () => { toast(on[kind] ? t('Voltou tudo ao normal com {name}.', { name }) : days === '0' ? t('Feito. {name} não fica a saber.', { name }) : t('Feito. Volta ao normal sozinho daqui a {n}.', { n: plural(Number(days), 'dia', 'dias') })); } })}>{on[kind] ? t('Desligar') : t(label)}</Button></span></Line>)}
    <Line between gap={12}><Line gap={8}><ShieldCheck size={20} aria-hidden style={{ flexShrink: 0 }} /><div><Text kind="strong">{t('Bloquear')}</Text><Text kind="muted">{t('Deixam de se ver, de se seguir e de poder falar. Não fica a saber.')}</Text></div></Line><span style={{ flexShrink: 0 }}><Button small variant="danger" disabled={block.isPending} onClick={() => block.mutate({ who: who.id, on: true }, { onSuccess: () => { toast(t('Já não se veem um ao outro.'), { action: { label: t('Voltar atrás'), run: () => block.mutate({ who: who.id, on: false }) } }); onClose(); gone?.(); } })}>{t('Bloquear')}</Button></span></Line>
    <Text kind="small">{t('Se te sentires em perigo, liga 112. Para o resto, podes denunciar e uma pessoa vai ver.')}</Text>
  </Stack></Dialog>;
}

// ---------- sossego ----------
const morning = () => { const d = new Date(); if (d.getHours() >= 8) d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); return +d; };
export function Quiet({ s }: { s: S }) {
  const set = useDo('updateSettings', { quiet: true }), on = (s.sossego ?? 0) > Date.now(), go = (at: number) => () => set.mutate({ sossego: at }), [, tick] = useState(0);
  useEffect(() => { if (!on) return; const k = setTimeout(() => tick((n) => n + 1), Math.min(2 ** 31 - 1, s.sossego! - Date.now() + 500)); return () => clearTimeout(k); }, [on, s.sossego]);
  const ways = [[Date.now() + 36e5, 'Uma hora', Moon], [Date.now() + 3 * 36e5, 'Três horas', Clock3], [morning(), 'Até às 8 da manhã', Sunrise]] as const;
  return <Card label={t('Sossego')} data-peca="preto"><Pad><Stack gap={12}><div><Heading>{t('Sossego')}</Heading><Text kind="muted">{on ? t('Nada toca nem vibra até {when}. Tudo o que chegar fica à tua espera.', { when: until(s.sossego!) }) : t('Nada toca nem vibra durante um bocado. As mensagens chegam na mesma, sem barulho.')}</Text></div>{on ? <div><Button icon={BellOff} disabled={set.isPending} onClick={go(0)}>{t('Acabar já')}</Button></div> : <div className="q-sossego">{ways.map(([at, name, As]) => <button key={name} type="button" aria-label={t(name)} disabled={set.isPending} onClick={() => go(name === 'Uma hora' ? Date.now() + 36e5 : name === 'Três horas' ? Date.now() + 3 * 36e5 : morning())()}><Icon as={As} size={24} /><b>{t(name)}</b><small>{As === Sunrise ? (sameDay(at, Date.now()) ? t('hoje') : t('amanhã')) : t('até às {hora}', { hora: clock(at) })}</small></button>)}</div>}<div role="status" style={set.isPending ? undefined : { position: 'absolute' }}>{set.isPending && <Text kind="muted">{t('A atualizar o sossego…')}</Text>}</div>{set.isError && <div role="alert"><Text kind="muted">{t('Não foi possível atualizar o sossego. Tenta novamente.')}</Text></div>}</Stack></Pad></Card>;
}
/** Quanto mudou em relação aos sete dias anteriores. */
export function Compared({ week, before }: { week: { secs: number }[]; before: number }) {
  const now = week.reduce((a, d) => a + d.secs, 0), diff = Math.round((now - before) / 60); if (before < 600) return null;
  return <Text kind="muted">{Math.abs(diff) < 5 ? t('Quase o mesmo que nos sete dias anteriores.') : diff < 0 ? t('Menos {n} min do que nos sete dias anteriores.', { n: -diff }) : t('Mais {n} min do que nos sete dias anteriores.', { n: diff })}</Text>;
}

// ---------- mais tempo ----------
export const openAskTime = () => show((close) => <AskTime onClose={close} />);
function AskTime({ onClose }: { onClose: () => void }) { const [v, setV] = useState<'15' | '30' | '60'>('15'), go = useDo('askTime', { ok: t('O pedido já vai a caminho.'), done: onClose }); return <Dialog title={t('Pedir mais tempo')} onClose={onClose} foot={<Button variant="primary" disabled={go.isPending} onClick={() => go.mutate({ mins: Number(v) })}>{t('Pedir')}</Button>}><Stack><Text>{t('Quem supervisiona a tua conta recebe o pedido e decide.')}</Text><Chips label={t('Quanto tempo')} value={v} onChange={setV} options={[['15', t('15 minutos')], ['30', t('Meia hora')], ['60', t('Uma hora')]]} /></Stack></Dialog>; }
export function GiveTime({ child, name, asked }: { child: string; name: string; asked: number }) { const go = useDo('giveTime'), give = (mins: number) => () => go.mutate({ child, mins }, { onSuccess: () => toast(mins ? t('{name} tem mais {n} minutos.', { name, n: mins }) : t('Hoje não.')) }); return <Stack gap={8}><Text kind="strong">{t('{name} pede mais {n} minutos.', { name, n: asked })}</Text><Line gap={8} wrap><Button small variant="yes" disabled={go.isPending} onClick={give(asked)}>{t('Dar {n} minutos', { n: asked })}</Button>{asked > 15 && <Button small disabled={go.isPending} onClick={give(15)}>{t('Só 15')}</Button>}<Button variant="secondary" small disabled={go.isPending} onClick={give(0)}>{t('Hoje não')}</Button></Line></Stack>; }

// ---------- revisão da privacidade ----------
type Set = Omit<In<'updateSettings'>, 'avisos'>;
const all = (v: S['mensagens']) => ({ verAmigos: v, mensagens: v, mencoes: v, comentarios: v, convites: v }) as const;
const PRESETS: [string, string, string, Set][] = [
  ['aberta', 'Aberta', 'Toda a gente te encontra, comenta e escreve. Boa para conhecer pessoas.', { privado: false, online: true, ...all('todos'), pedidos: 'todos' }],
  ['amigos', 'Entre amigos', 'Só os amigos veem o que publicas e te escrevem. Quem te conhece ainda te pode pedir amizade.', { privado: true, online: true, ...all('amigos') }],
  ['reservada', 'Reservada', 'Como entre amigos, sem mostrar quando estás por cá, a tua lista de amigos, as tuas novidades nem onde estás.', { privado: true, online: false, ...all('amigos'), verAmigos: 'ninguem', mapa: 'ninguem', aniversario: 'ninguem', novidades: false }],
];
/** O que vale uma definição que ainda ninguém mexeu. */
const held = (s: S, k: string) => s[k as keyof S] ?? (k === 'novidades' ? s.verAmigos !== 'ninguem' : 'ninguem');
export function Checkup({ me }: { me: Me }) {
  const s = me.settings, set = useDo('updateSettings', { also: ['posts'] }), list = PRESETS.filter(([k]) => !me.minor || k !== 'aberta'), now = [...list].reverse().find(([, , , v]) => Object.entries(v).every(([k, x]) => held(s, k) === x));
  const pick = (k: string) => { const v = PRESETS.find((p) => p[0] === k)![3], old = Object.fromEntries(Object.keys(v).map((n) => [n, held(s, n)])) as Set; set.mutate(v, { onSuccess: () => toast(t('Já está. Podes acertar cada coisa em baixo.'), { action: { label: t('Voltar atrás'), run: () => set.mutate(old) } }) }); };
  return <Block title={t('Privacidade à tua medida')} sub={t('Diz-nos como queres estar por cá e acertamos tudo de uma vez.')}><Chips label={t('Como queres estar')} value={now?.[0]} onChange={pick} options={list.map(([k, n]) => [k, t(n)] as const)} /><Text>{now ? t(now[2]) : t('Tens uma mistura feita por ti. Se escolheres uma destas, as opções em baixo mudam.')}</Text><Line gap={8} wrap><GoButton small to={`/perfil/${me.handle}?como=publico`}>{t('Ver como me veem')}</GoButton><Button small onClick={() => show((close) => <Tidy onClose={close} />)}>{t('Limitar publicações antigas')}</Button></Line></Block>;
}

// ---------- notas à espera de opinião ----------
export function OpenNotes() {
  const { data } = useGet('getOpenNotes'), rate = useDo('rateNote', { also: ['posts'], ok: t('Obrigado, a tua opinião conta.') });
  return <Block title={t('Notas que precisam da tua opinião')} sub={t('Alguém juntou contexto a estas publicações. Diz se ajuda a perceber melhor, concordes ou não com quem publicou.')}>{data?.length ? data.map((n) => <Stack key={n.id} gap={8}><Text kind="muted"><Go to={`/p/${n.post.id}`}><strong>{n.post.who.name}</strong></Go>: {n.post.text}</Text><Text>{n.text}</Text><Text kind="small"><a href={n.source} target="_blank" rel="noopener noreferrer nofollow">{host(n.source)}</a></Text><Line gap={8}><Button small variant="yes" disabled={rate.isPending} onClick={() => rate.mutate({ id: n.id, on: true })}>{t('É útil')}</Button><Button small variant="secondary" disabled={rate.isPending} onClick={() => rate.mutate({ id: n.id, on: false })}>{t('Não ajuda')}</Button></Line></Stack>) : data && <Text kind="muted">{t('Para já, nenhuma.')}</Text>}</Block>;
}
export const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

// ---------- os teus dados, para ler ----------
type Out = Record<string, unknown>; type Row = { at?: number; text?: string; author?: string; user?: string };
const safe = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[k]!);
/** Uma página que se abre em qualquer navegador, sem rede e sem programas. */
export function toPage(d: Out) {
  const rows = (k: string) => ((d[k] ?? []) as Row[]).filter((r) => r.text?.trim()).sort((a, b) => (b.at ?? 0) - (a.at ?? 0)), names = (k: string) => ((d[k] ?? []) as (string | undefined)[]).filter(Boolean), out: string[] = [];
  const part = (title: string, body: string, n?: number) => { if (body) out.push(`<section><h2>${safe(title)}${n === undefined ? '' : ` <small>${n}</small>`}</h2>${body}</section>`); };
  const texts = (title: string, k: string) => { const l = rows(k); part(title, l.map((r) => `<article>${r.at ? `<time>${safe(new Date(r.at).toLocaleString(locale, { dateStyle: 'long', timeStyle: 'short' }))}</time>` : ''}<p>${safe(r.text)}</p></article>`).join(''), l.length); }, people = (title: string, k: string) => { const l = names(k); part(title, l.length ? `<p>${l.map((h) => `@${safe(h)}`).join(', ')}</p>` : '', l.length); };
  const c = d.conta as { name?: string; handle?: string; bio?: string; city?: string; birth?: string } | undefined;
  if (c) part(t('Perfil'), `<p><strong>${safe(c.name)}</strong>, @${safe(c.handle)}</p>${c.bio ? `<p>${safe(c.bio)}</p>` : ''}${c.city ? `<p>${safe(c.city)}</p>` : ''}`);
  texts(t('Publicações'), 'publicacoes'); texts(t('Histórias'), 'historias'); texts(t('Comentários'), 'comentarios'); texts(t('Notas de contexto'), 'notasDeContexto'); texts(t('Mensagens que escreveste'), 'mensagens'); texts(t('Comentários que escreveste nas salas'), 'comentariosDeSalas'); people(t('Amigos'), 'amigos'); people(t('Segues'), 'segue'); people(t('Seguem-te'), 'seguidores');
  const details = Object.entries(d).filter(([k,v])=>k!=='feitoEm'&&v!==undefined);
  const appendix=details.length?`<section><h2>${safe(t('Dados completos das partes escolhidas'))}</h2><p>${safe(t('Abre cada categoria para consultar os campos, incluindo os que não constam do resumo. Guarda este ficheiro num local privado.'))}</p>${details.map(([key,value])=>`<details><summary>${safe(key)}</summary><pre>${safe(JSON.stringify(value,null,2))}</pre></details>`).join('')}</section>`:'';
  return `<!doctype html><html lang="${locale}"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width"><title>${safe(t('Os teus dados no Lusorae'))}</title><style>body{max-width:42rem;margin:0 auto;padding:2rem 1.2rem 4rem;font:1.05rem/1.6 system-ui,sans-serif;color:#14171f;background:#fff}h1{font-size:1.9rem;line-height:1.2}h2{margin:2.5rem 0 .8rem;font-size:1.3rem}small{color:#565b68;font-weight:400}article{padding:.8rem 0;border-top:1px solid #e4dfdf}time{color:#565b68;font-size:.9rem}p{margin:.2rem 0;white-space:pre-wrap;overflow-wrap:anywhere}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:.85rem}details{margin:.7rem 0}summary{cursor:pointer;font-weight:600}@media(prefers-color-scheme:dark){body{background:#12141a;color:#f3eeee}small,time{color:#b3abad}article{border-color:#2e323d}}</style><h1>${safe(t('Os teus dados no Lusorae'))}</h1><p><small>${safe(new Date(String(d.feitoEm)).toLocaleString(locale, { dateStyle: 'long', timeStyle: 'short' }))}</small></p>${out.join('') || (!appendix?`<p>${safe(t('Não há nada para mostrar nas partes que escolheste.'))}</p>`:'')}${appendix}</html>`;
}

// ---------- aplicação e rede ----------
const apple = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const spentNow = () => performance.getEntriesByType('resource').reduce((n, r) => n + ((r as PerformanceResourceTiming).transferSize || 0), 0) + ((performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.transferSize ?? 0);
export function AppAndNetwork() {
  const p = usePrefs(), can = install.use(), me = useMe(), wait = outbox.use().filter((w) => w.user === me.id), [room, setRoom] = useState<number>(), [spent] = useState(spentNow), steps = apple() ? [t('Abre o Lusorae no Safari.'), t('Toca em Partilhar, o quadrado com a seta para cima.'), t('Escolhe Adicionar ao ecrã principal.')] : [t('Abre o menu do navegador.'), t('Escolhe Instalar aplicação ou Adicionar ao ecrã principal.')];
  useEffect(() => { if(!REVIEW_PREFIX_BUILD)void navigator.storage?.estimate?.().then((e) => setRoom(e.usage), () => {}); }, []);
  const clear = async () => { if(REVIEW_PREFIX_BUILD)return; if (!await ask({ title: t('Ganhar espaço?'), text: t('Só apagamos cópias que servem para abrir mais depressa. Não perdes nada do que é teu.'), yes: t('Ganhar espaço') })) return; for (const k of await caches.keys()) await caches.delete(k); await (await navigator.serviceWorker?.getRegistration())?.unregister(); location.reload(); };
  return <>{REVIEW_PREFIX_BUILD?<Block title={t('Revisão')} sub={t('Ambiente sintético. A instalação e os avisos externos não são testados aqui.')}><Text>{t('Para terminar a sessão da conta de teste, usa Terminar sessão. Sair da revisão revoga a prova e retira os cookies de revisão deste navegador.')}</Text><form method="post" action={REVIEW_RESERVED+'exit'}><Button type="submit">{t('Sair da revisão')}</Button></form></Block>:<Block title={t('Instalar')} sub={installed() ? t('Já tens o Lusorae instalado neste aparelho.') : t('Abre como uma aplicação, com ícone próprio.')}>{!installed() && (can ? <div><Button variant="primary" onClick={() => void can.prompt()}>{t('Instalar o Lusorae')}</Button></div> : <ol style={{ paddingLeft: 16, listStyle: 'decimal' }}>{steps.map((k) => <li key={k}><Text>{k}</Text></li>)}</ol>)}</Block>}
    <Block title={t('Sem rede')} sub={t('As mensagens pendentes seguem quando a ligação voltar, enquanto mantiveres esta página e sessão abertas.')}>{wait.map((w) => <Line key={w.key} between wrap gap={8}><div><Text>{w.input.text || t('Ficheiro')}</Text><Text kind="small">{w.error ? t(w.error) : t('À espera de rede, {when}', { when: ago(w.at) })}</Text></div><Line gap={8}><Button small onClick={() => retry(w.key)}>{t('Tentar agora')}</Button><Button variant="danger" small onClick={() => discard(w.key)}>{t('Desistir')}</Button></Line></Line>)}{!wait.length && <Text kind="muted">{t('Já seguiu tudo.')}</Text>}{room !== undefined && <Line between wrap><Text>{t('Espaço usado neste aparelho: {n}', { n: bytes(room) })}</Text>{'caches' in window && <Button small onClick={() => void clear()}>{t('Ganhar espaço')}</Button>}</Line>}</Block>
    <Block title={t('Poupar dados')} sub={t('Os vídeos não arrancam sozinhos e as fotografias só vêm quando lhes tocas. Vale só neste aparelho.')}>{!prefsSaved() && <Line gap={8} wrap><div role="alert"><Text kind="muted">{t('Não foi possível guardar as preferências neste aparelho. As alterações mantêm-se nesta visita, mas podem perder-se ao fechar.')}</Text></div><Button small onClick={() => { setPrefs({}); if (prefsSaved()) toast(t('Preferências guardadas neste aparelho.')); }}>{t('Tentar guardar novamente')}</Button></Line>}<Segments label={t('Poupar dados')} value={p.saver} onChange={(saver) => setPrefs({ saver })} options={[['auto', t('Automático')], ['sim', t('Sempre')], ['nao', t('Nunca')]]} />{p.saver === 'auto' && <Text kind="muted">{saving(p) ? t('Este aparelho pede para poupar: está ligado.') : t('Liga-se quando o aparelho tiver a poupança de dados ativa.')}</Text>}
      <Stack gap={8}><Text kind="strong">{t('Fotografias que envias')}</Text><Segments label={t('Fotografias que envias')} value={p.send} onChange={(send) => setPrefs({ send })} options={[['alta', t('Boa qualidade')], ['leve', t('Mais leves')]]} /><Text kind="muted">{p.send === 'leve' ? t('Seguem mais pequenas: gastam cerca de um terço.') : t('Seguem nítidas, mesmo em ecrãs grandes.')}</Text></Stack>
      {!DEMO && <Stack gap={8}><Text kind="strong">{t('Vídeos que vês')}</Text><Segments label={t('Vídeos que vês')} value={p.video} onChange={(video) => setPrefs({ video })} options={[['auto', t('Conforme a rede')], ['melhor', t('Melhor qualidade')], ['leve', t('Mais leves')]]} /><Text kind="muted">{p.video === 'melhor' ? t('Vêm sempre como foram enviados.') : p.video === 'leve' ? t('Vêm numa cópia mais pequena, que gasta muito menos.') : lightVideo(p) ? t('A tua rede está fraca: por agora vêm mais leves.') : t('Com boa rede vêm nítidos. Com pouca, vêm mais leves.')}</Text></Stack>}
      {spent > 0 && <Text kind="small">{t('Gastaste cerca de {n} desde que abriste o Lusorae.', { n: bytes(spent) })}</Text>}</Block></>;
}

// ---------- atalhos ----------
const KEYS: [string, [string, string][]][] = [['Em qualquer sítio', [['N', 'Publicar'], ['/', 'Pesquisar'], ['Ctrl K', 'Procurar ou abrir qualquer coisa'], ['M', 'Mensagens'], ['H', 'Início'], ['A', 'Notificações'], ['?', 'Ver os atalhos']]], ['Nas publicações', [['J', 'Publicação seguinte'], ['K', 'Publicação anterior'], ['L', 'Gostar'], ['C', 'Comentar'], ['S', 'Guardar'], ['Enter', 'Abrir']]]];
export const openShortcuts = () => show((close) => <Dialog title={t('Atalhos do teclado')} onClose={close}><Stack gap={16}>{KEYS.map(([name, list]) => <Stack key={name} gap={8}><Text kind="strong">{t(name)}</Text>{list.map(([k, what]) => <Line key={k} between><Text>{t(what)}</Text><Tag>{k}</Tag></Line>)}</Stack>)}</Stack></Dialog>);
/** Quanto falta para uma nota poder aparecer. */
export const NoteProgress = ({ total, useful, state }: { total: number; useful: number; state: string }) => state !== 'em avaliação' ? <Text kind="small">{t('{n} de {total} acham útil', { n: useful, total })}</Text> : <Stack gap={8}><Progress value={total / 5} label={t('Opiniões recebidas')} /><Text kind="small">{total < 5 ? t('Tem {n} de 5 opiniões. Faltam {k}.', { n: total, k: 5 - total }) : t('Já tem opiniões que chegue, mas ainda não há acordo.')}</Text></Stack>;
