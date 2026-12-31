// Um caso da moderação: o que foi denunciado, o que se sabe e a decisão, com o efeito de cada medida à vista antes de a tomar.
import { AlarmClock, CalendarDays, CircleSlash2, Clapperboard, EyeOff, FileText, Hash, MessageCircle, MessageSquare, MessageSquareWarning, Radio, ShieldOff, Trash2, UserRound, UserRoundX, UsersRound, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { In, Out } from '../../api/backend';
import { useDo, useMe } from '../../api/queries';
import { t } from '../../lib/i18n';
import { ago, minutes } from '../../lib/util';
import { Area, Button, Card, Go, GoButton, Icon } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Line, Pad, Row, Stack, Tag, Text } from '../../ui/kit';
import { show } from '../../ui/modal';
import { INK } from '../ink';
import { REASON } from '../Report';
import './caso.css';

export type Do = In<'decide'>['do'];
export type Case = Out<'getReports'>[number];
export const reason = (r: string) => t(REASON[r as keyof typeof REASON] ?? r);
export const PHASE: Record<string, string> = { triagem: 'Em triagem', investigacao: 'Em investigação', informacao: 'Aguardar informação', revisao: 'Em revisão', resolvido: 'Resolvido' };
const STEPS = ['triagem', 'investigacao', 'informacao', 'revisao'];
const ONE: Record<Case['what'], [string, LucideIcon]> = { publicacao: ['Publicação de {name}', FileText], comentario: ['Comentário de {name}', MessageSquare], historia: ['História de {name}', Clapperboard], mensagem: ['Mensagem denunciada de {name}', MessageCircle], grupo: ['Comunidade de {name}', UsersRound], evento: ['Encontro de {name}', CalendarDays], canal: ['Canal de {name}', Hash], sala: ['Sala de {name}', Radio], pessoa: ['Conta de {name}', UserRound] };
const WHY: Partial<Record<Do, string[]>> = { avisar: ['O que escreveste magoa quem lê. Pedimos-te que tenhas isso em conta.', 'Repetir a mesma mensagem muitas vezes incomoda os outros.'], sensivel: ['Pode chocar quem não está à espera. Fica visível, com aviso.'], remover: ['Ataca uma pessoa ou um grupo, e isso não é permitido aqui.', 'Mostra dados ou imagens de alguém sem autorização.', 'Parece uma burla e pode prejudicar outras pessoas.'], suspender7: ['Voltaste a quebrar as regras depois de um aviso.'], suspender30: ['Quebraste as regras várias vezes, mesmo depois de avisos.'], encerrar: ['Esta conta faz-se passar por outra pessoa.'] };
/** O que retirar significa em cada sítio. As mensagens e as salas não se recuperam. */
const GONE: Record<Case['what'], string> = { publicacao: 'Deixa de aparecer. Pode ser restaurada.', comentario: 'Deixa de aparecer. Pode ser restaurado.', historia: 'Deixa de aparecer. Pode ser restaurada.', mensagem: 'É apagada para toda a gente e não se recupera.', grupo: 'Fica em pausa até a equipa a reabrir.', evento: 'O encontro fica cancelado. Pode ser restaurado.', canal: 'O canal fecha. Pode ser reaberto.', sala: 'Termina já, para toda a gente, e não se retoma.', pessoa: '' };
const forGood = (v: Do, what: Case['what']) => v === 'encerrar' || (v === 'remover' && ['mensagem', 'sala'].includes(what));
/** As medidas que cabem neste caso, da mais leve para a mais pesada. */
export const medidas = (what: Case['what'], admin: boolean): [Do, string, string, LucideIcon][] => [
  ['nada', t('Sem aplicar medida'), t('Fecha o caso. Só quem denunciou é avisado.'), CircleSlash2],
  ['avisar', t('Avisar'), t('Recebe um aviso com a explicação. Nada é retirado.'), MessageSquareWarning],
  ...(what === 'publicacao' ? [['sensivel', t('Marcar como sensível'), t('Continua publicada, com um aviso por cima.'), EyeOff] as [Do, string, string, LucideIcon]] : []),
  ...(what !== 'pessoa' ? [['remover', t(what === 'grupo' ? 'Pôr comunidade em pausa' : what === 'sala' ? 'Interromper sala' : 'Remover o conteúdo'), t(GONE[what]), Trash2] as [Do, string, string, LucideIcon]] : []),
  ['suspender7', t('Suspender 7 dias'), t('Não entra na conta durante uma semana.'), AlarmClock], ['suspender30', t('Suspender 30 dias'), t('Não entra na conta durante um mês.'), AlarmClock],
  ...(admin ? [['encerrar', t('Encerrar a conta'), t('Só depois da revisão de outra pessoa da administração.'), UserRoundX] as [Do, string, string, LucideIcon]] : []),
];
export function Decide({ r, start = 'nada', onClose }: { r: Pick<Case, 'id' | 'what' | 'owner'>; start?: Do; onClose: () => void }) {
  const me = useMe(), [v, setV] = useState<Do>(start), [why, setWhy] = useState(''), go = useDo('decide', { ok: t('Decisão registada.'), also: ['posts'], done: onClose }), left = 5 - why.trim().length, ready = WHY[v]?.map((k) => t(k)) ?? [];
  // Trocar de medida leva a frase pronta da anterior, nunca o que a pessoa escreveu.
  const choose = (k: Do) => { if (WHY[v]?.some((x) => t(x) === why)) setWhy(''); setV(k); };
  return <Dialog quiet title={t('Decidir')} onClose={onClose} foot={<Button variant={forGood(v, r.what) ? 'danger' : 'yes'} disabled={go.isPending || left > 0} onClick={() => go.mutate({ id: r.id, do: v, why: why.trim() })}>{t('Confirmar')}</Button>}><Stack gap={16}>
    <fieldset className="g-medidas" style={INK}><legend>{t('Decisão')}</legend>{medidas(r.what, me.role === 'admin').map(([k, name, does, icon]) => <label key={k} data-grave={forGood(k, r.what) || undefined}><input type="radio" name="medida" value={k} checked={v === k} onChange={() => choose(k)} /><Icon as={icon} size={20} /><span><b>{name}</b><small>{does}</small></span></label>)}</fieldset>
    {forGood(v, r.what) && <Text kind="strong">{t('Atenção: esta intervenção é grave. Uma mensagem apagada ou uma sala terminada não pode ser recriada. O encerramento necessita de segunda revisão quando há outra pessoa da administração.')}</Text>}
    <Stack gap={8}>{ready.length > 0 && <div className="g-frases" role="group" aria-label={t('Frases prontas')} style={INK}>{ready.map((k) => <button key={k} type="button" aria-pressed={why === k} onClick={() => setWhy(why === k ? '' : k)}>{k}</button>)}</div>}
      <Area label={t('Explicação')} hint={t('Explica os factos e a regra aplicável, mesmo sem medida. Não identifiques quem denunciou nem incluas dados privados.')} maxLength={500} value={why} onChange={(e) => setWhy(e.target.value)} /></Stack>
    <div className="g-vai" style={INK} aria-live="polite"><small>{v === 'nada' ? t('O que fica escrito para quem denunciou') : t('O que {name} vai ler, e de que pode recorrer', { name: r.owner.name })}</small><p>{why.trim() || t('A tua explicação aparece aqui.')}</p></div>
  </Stack></Dialog>;
}
/** O prazo dito como as pessoas dizem: quanto falta, ou há quanto passou. */
export const prazo = (due: number, now = Date.now()) => { const m = Math.round(Math.abs(due - now) / 6e4), say = m < 1440 ? minutes(Math.max(1, m)) : t('{n} dias', { n: Math.round(m / 1440) }); return due < now ? t('Prazo passou há {n}', { n: say }) : t('Faltam {n}', { n: say }); };
/** Porque não posso decidir, em vez de um botão apagado sem mais. */
export function travao(r: Pick<Case, 'on' | 'up' | 'owner' | 'by'>, me: { id: string; role: string }) {
  if (r.owner.id === me.id || r.by?.id === me.id) return t('Fazes parte deste caso. Decide outra pessoa da equipa.');
  if (me.role === 'admin') return ''; if (r.up) return t('Está com a administração.');
  return r.on && r.on.id !== me.id ? t('Está com {name}.', { name: r.on.name }) : '';
}
export function Caso({ r, open, menu }: { r: Case; open: boolean; menu: ReactNode }) {
  const me = useMe(), [title, icon] = ONE[r.what], stop = travao(r, me), late = open && r.due < Date.now(), hot = r.level === 3 || r.weight >= 60, start = (k?: Do) => show((close) => <Decide r={r} {...(k && { start: k })} onClose={close} />), quick = medidas(r.what, false).filter(([k]) => ['nada', 'avisar', 'remover'].includes(k));
  return <Card label={t('Caso {id}', { id: r.id })}><Pad><Stack gap={12}>
    <div className="g-caso-topo" style={INK}><i data-alto={hot || undefined}><Icon as={icon} size={20} /></i><span className="g-caso-nome"><b>{t(title, { name: r.owner.name })}</b><small>{reason(r.reason)}, {ago(r.at)}</small></span>{open && <em data-tarde={late || undefined}>{prazo(r.due)}</em>}{menu}</div>
    {open && <ol className="mo-fases" aria-label={t('Fase: {name}', { name: t(PHASE[r.phase] ?? r.phase) })}>{STEPS.map((k, i) => <li key={k} aria-hidden data-feita={i <= STEPS.indexOf(r.phase) || undefined}>{t(PHASE[k]!)}</li>)}</ol>}
    <Line gap={8} wrap>{hot && <Tag blue>{t('Gravidade alta')}</Tag>}{r.auto && <Tag>{t('Sinal automático, por confirmar')}</Tag>}{r.up && <Tag blue>{t('Na administração')}</Tag>}{r.again && <Tag>{t('Segunda revisão')}</Tag>}{r.on && <Tag>{r.on.id === me.id ? t('É teu') : t('Com {name}', { name: r.on.name })}</Tag>}{r.history > 0 && <Tag>{t('Decisões anteriores: {n}', { n: r.history })}</Tag>}</Line>
    <blockquote className="g-prova" style={INK}><small>{t('O que foi denunciado')}</small><p>{r.proof}</p>{r.href && <GoButton small to={r.href}>{t('Ver no sítio')}</GoButton>}</blockquote>
    {(r.note || !!r.talk?.length) && <div className="g-relato" style={INK}>{r.note && <p><small>{r.by ? t('{name} contou', { name: r.by.name }) : r.outside ? t('{name} contou', { name: r.outside.name ?? t('Alguém anónimo') }) : t('Relato original')}</small>{r.note}</p>}{r.talk?.map((k, i) => <p key={i} data-equipa={k.by === 'equipa' || undefined}><small>{k.by === 'equipa' ? t('Perguntámos:') : t('Respondeu:')}</small>{k.text}</p>)}</div>}
    {!open && <div className="g-vai" style={INK}><small>{t('Decisão: {what}', { what: medidas(r.what, true).find(([k]) => k === r.decision)?.[1] ?? r.decision ?? '' })}</small>{r.decisionWhy && <p>{r.decisionWhy}</p>}</div>}
    {!!r.related.length && <details><summary>{t('Casos relacionados: {n}', { n: r.related.length })}</summary><ul>{r.related.map((c) => <Row key={c.id} flat title={c.id} sub={`${reason(c.reason)}, ${c.state}`} />)}</ul></details>}
    <Line gap={8} between wrap>{open ? stop ? <Text as="span" kind="muted"><Icon as={ShieldOff} size={16} /> {stop}</Text> : <Line gap={8} wrap><Button variant="primary" onClick={() => start()}>{t('Decidir')}</Button>{quick.map(([k, name]) => <Button key={k} small onClick={() => start(k)}>{name}</Button>)}</Line> : <span />}
      <Text as="span" kind="small"><Go to={`/perfil/${r.owner.handle}`}>@{r.owner.handle}</Go>, {r.id}</Text></Line>
  </Stack></Pad></Card>;
}
