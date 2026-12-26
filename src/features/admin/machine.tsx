// Como está a máquina que serve o Largo. Números e sinais, nunca conteúdo nem chaves.
import { useQuery } from '@tanstack/react-query';
import { CircleCheck, CircleMinus, TriangleAlert } from 'lucide-react';
import { q } from '../../api/queries';
import { locale, t } from '../../lib/i18n';
import { bytes, clock, count, plural } from '../../lib/util';
import { Icon } from '../../ui/controls';
import { Row, Tag, Text } from '../../ui/kit';
import { RowsSkeleton } from '../../ui/Skeleton';
import { Failed } from '../PostList';
import { Bars, Facts, lasted, Panel, Trend } from './kit';

const KIND: Record<string, string> = { foto: 'Fotografias', video: 'Vídeos', audio: 'Som', ficheiro: 'Ficheiros' };
const TABLE: Record<string, string> = { users: 'Contas', edges: 'Ligações entre pessoas', posts: 'Publicações', comments: 'Comentários', reactions: 'Reações', messages: 'Mensagens', chats: 'Conversas', chatMembers: 'Lugares em conversas', groups: 'Comunidades', members: 'Lugares em comunidades', events: 'Encontros', rsvps: 'Respostas a encontros', stories: 'Histórias', storyViews: 'Histórias vistas', media: 'Ficheiros', notices: 'Notificações', views: 'Publicações vistas', reports: 'Denúncias', audit: 'Registo da equipa', usage: 'Tempo por dia', votes: 'Votos', saves: 'Guardados', albums: 'Álbuns', marks: 'Marcas', wishes: 'Parabéns', staffNotes: 'Notas da equipa' };
export function Machine({mode = 'health'}: {mode?: 'health' | 'performance'}) {
  const { data: d, error } = useQuery({ ...q('getSystem'), refetchInterval: 15_000 }); if (error && !d) return <Failed error={error} />; if (!d) return <RowsSkeleton />; const m = d.machine, min = m?.minutes, all = min?.reduce((k, v) => k + v.n, 0) ?? 0, bad = min?.reduce((k, v) => k + v.bad, 0) ?? 0, slow = min && all ? Math.round(min.reduce((k, v) => k + v.ms * v.n, 0) / all) : null, wrong = bad > 0 || d.waiting.late > 0, room = d.files.reduce((k, f) => k + f.size, 0);
  return <>
    <Panel title={mode === 'performance' ? t('Desempenho medido') : t('Estado')} sub={t('Visto às {when}. Atualiza-se sozinho.', { when: clock(d.now) })}>
      <p role="status" className="am-state"><span className={`${wrong ? 'am-bad' : 'am-ok'}`}><Icon as={wrong ? TriangleAlert : CircleCheck} size={26} /></span><span><Text as="strong" kind="strong">{wrong ? t('Há qualquer coisa que merece atenção') : t('Está tudo a correr bem')}</Text><Text as="span" kind="muted">{[bad > 0 && t('{n} na última hora', { n: plural(bad, 'pedido falhou', 'pedidos falharam') }), d.waiting.late > 0 && t('{n} já devia ter saído', { n: plural(d.waiting.late, 'coisa marcada', 'coisas marcadas') })].filter(Boolean).join(', ') || t('Sem falhas e sem nada atrasado.')}</Text></span></p>
      <Facts list={[[t('A funcionar há'), m ? lasted(d.now - m.since) : '—'], [t('Dados guardados em'), m?.store ?? '—'], ...(m?.memory ? [[t('Memória'), bytes(m.memory)] as const] : []), ...(m?.sockets !== undefined ? [[t('Ligações abertas'), count(m.sockets)] as const] : []), ...(slow !== null ? [[t('Tempo de resposta'), `${slow} ms`, t('em média, na última hora')] as const] : []), [t('Por gravar'), count(m?.queue ?? 0)]]} />
      {m?.kind === 'demonstração' && <Text kind="small">{t('Isto é a demonstração: corre toda neste navegador, por isso não há pedidos nem memória de servidor para medir.')}</Text>}
    </Panel>
    {min && <Panel title={t('Proteções de acesso')} sub={t('Contadores agregados da última hora, sem endereços IP nem conteúdo.')}><Facts list={[[t('Pedidos recusados'),count(min.reduce((n,k)=>n+(k.denied??0),0))],[t('Limites de pedidos atingidos'),count(min.reduce((n,k)=>n+(k.limited??0),0))]]}/><Text kind="muted">{t('Recusas podem ser erros normais. Um aumento súbito merece investigação.')}</Text></Panel>}
    {min && <Panel title={t('Pedidos por minuto')} sub={t('{n} na última hora', { n: plural(all, 'pedido', 'pedidos') })}><Trend low name={t('Pedidos')} now={min.map((k) => k.n)} label={(i) => new Date(d.now - (59 - i) * 6e4).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })} /></Panel>}
    {mode === 'health' && <div className="am-two">
      <div className="av-pile">
      <Panel title={t('Serviços')} sub={t('Ligam-se nas variáveis do servidor.')}><ul>{m?.services.map(([name, on]) => <Row key={name} flat title={t(name)}><Tag icon={on ? CircleCheck : CircleMinus}>{on ? t('Ligado') : t('Desligado')}</Tag></Row>)}</ul></Panel>
      <Panel title={t('Marcado para mais tarde')}><Facts list={[[t('Publicações'), count(d.waiting.posts)], [t('Mensagens'), count(d.waiting.messages)], [t('Avisos adiados'), count(d.waiting.notices)]]} /></Panel>
      <Panel title={t('Espaço dos ficheiros')} sub={room > 0 && bytes(room)}>{d.files.length ? <Bars list={d.files.map((f) => [`${t(KIND[f.kind] ?? f.kind)}: ${count(f.n)}`, f.size])} say={bytes} /> : <Text kind="muted">{t('Ainda ninguém enviou ficheiros.')}</Text>}</Panel>
      </div>
      <Panel title={t('O que está guardado')} sub={t('Quantas linhas de cada coisa')}><Bars list={d.tables.slice(0, 12).map((k) => [t(TABLE[k.name] ?? k.name), k.n])} /></Panel>
    </div>}
    {mode === 'performance' && <Panel title={t('Capacidade e atrasos')}><Facts list={[[t('Pedidos na última hora'), min ? count(all) : '—'], [t('Erros na última hora'), min ? count(bad) : '—'], [t('Taxa de erro'), min && all ? `${(100 * bad / all).toFixed(2)}%` : '—'], [t('Tarefas atrasadas'), count(d.waiting.late)], [t('Espaço dos ficheiros'), bytes(room)]]} /><Text kind="muted">{t('Sem pedidos medidos, os indicadores ficam indisponíveis. O navegador de demonstração não representa capacidade de produção.')}</Text></Panel>}
  </>
}
