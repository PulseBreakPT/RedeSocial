// Quem cuida do Largo: cargos, trabalho feito e se a conta está bem protegida. Não é uma tabela de classificação.
import { ShieldAlert, ShieldCheck, UserPlus } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { useDo, useGet, useGetIf, useMe } from '../../api/queries';
import { t } from '../../lib/i18n';
import { ago, count, plural } from '../../lib/util';
import { Avatar, Button } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Row, SearchField, Stack, Tag, Text } from '../../ui/kit';
import { show } from '../../ui/modal';
import { RowsSkeleton } from '../../ui/Skeleton';
import { Failed } from '../PostList';
import { ROLE } from './accounts';
import { lasted, Panel } from './kit';
import { conta } from './log';

function Join({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState(''), text = useDeferredValue(q.trim()), { data } = useGetIf(text.length > 1, 'getAccounts', { q: text, show: 'todas', sort: 'vistas', take: 8 }), go = useDo('setRole', { ok: t('Já faz parte da equipa.'), also: ['mod'], done: onClose });
  return <Dialog title={t('Juntar à equipa')} onClose={onClose}><Stack><SearchField autoFocus label={t('Nome ou @')} value={q} maxLength={60} onChange={setQ} /><Text kind="small">{t('Escolhe alguém em quem confies. Tem de ter mais de 18 anos.')}</Text><ul>{text.length > 1 && data?.items.filter((u) => u.role === 'pessoa' && u.status === 'ativa' && !u.minor).map((u) => <Row key={u.person.id} flat lead={<Avatar who={u.person} size={40} />} title={u.person.name} sub={`@${u.person.handle}`}><Button small variant="primary" disabled={go.isPending} onClick={() => go.mutate({ who: u.person.id, role: 'moderador' })}>{t('Juntar à moderação')}</Button></Row>)}</ul></Stack></Dialog>;
}
export function Crew() {
  const me = useMe(), { data, error } = useGet('getTeam'); if (error) return <Failed error={error} />; if (!data) return <RowsSkeleton />; const bare = data.filter((k) => k.access && !k.access.two);
  return <><Panel title={t('Equipa')} sub={t('{n} a cuidar do Largo. Números dos últimos 30 dias.', { n: plural(data.length, 'pessoa', 'pessoas') })} action={me.role === 'admin' && <Button small variant="primary" icon={UserPlus} onClick={() => show((close) => <Join onClose={close} />)}>{t('Juntar alguém')}</Button>}>
    <ul className="ae-list">{data.map((k) => <Row key={k.person.id} to={conta(k.person.id)} lead={<Avatar who={k.person} size={48} presence />} title={k.me ? t('{name} (tu)', { name: k.person.name }) : k.person.name} sub={[plural(k.decided, 'caso decidido', 'casos decididos'), k.median !== null && t('responde em {time}', { time: lasted(k.median).toLowerCase() }), k.open > 0 && t('{n} em mãos', { n: count(k.open) }), k.back > 0 && t('{n} revistas depois de recurso', { n: count(k.back) }), !k.me && t('esteve cá {when}', { when: ago(k.seen) })].filter(Boolean).join(' · ')}><Tag blue={k.role === 'admin'}>{t(ROLE[k.role])}</Tag>{k.access && <Tag icon={k.access.two ? ShieldCheck : ShieldAlert}>{k.access.two ? t('Bem protegida') : t('Falta proteção')}</Tag>}</Row>)}</ul></Panel>
    <div className="ae-two">
      {bare.length > 0 && <Panel calm title={t('Protege as contas da equipa')}><Text>{t('{who} entra só com a palavra-passe. Quem cuida do Largo deve ligar a verificação em dois passos ou uma chave de acesso, em Definições, Segurança.', { who: bare.map((k) => k.person.name).join(', ') })}</Text></Panel>}
      <Panel calm title={t('Quem pode o quê')}><Text kind="strong">{t('Moderação')}</Text><ul className="ae-can"><li>{t('Decide denúncias, recursos e contas em memória')}</li><li>{t('Suspende contas e põe comunidades em pausa')}</li><li>{t('Escreve notas internas e lê o registo')}</li></ul><Text kind="strong">{t('Administração, além disso')}</Text><ul className="ae-can"><li>{t('Muda cargos e dá selos')}</li><li>{t('Termina sessões de uma conta')}</li><li>{t('Avisa toda a gente e põe funções em pausa')}</li><li>{t('Vê o estado do sistema')}</li></ul><Text kind="small">{t('Ninguém da equipa lê mensagens privadas a partir daqui. Só vê a mensagem que alguém denunciou.')}</Text></Panel>
    </div></>;
}
