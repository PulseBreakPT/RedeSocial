// Quem cuida do Largo: cargos, trabalho feito e se a conta está bem protegida. Não é uma tabela de classificação.
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { useGet, useMe } from '../../api/queries';
import { t } from '../../lib/i18n';
import { ago, count, plural } from '../../lib/util';
import { Avatar, GoButton } from '../../ui/controls';
import { Row, Tag, Text } from '../../ui/kit';
import { RowsSkeleton } from '../../ui/Skeleton';
import { Failed } from '../PostList';
import { ROLE } from './accounts';
import { lasted, Panel } from './kit';
import { conta } from './log';

export function Crew() {
  const me = useMe(), { data, error } = useGet('getTeam'); if (error) return <Failed error={error} />; if (!data) return <RowsSkeleton />; const bare = data.filter((k) => k.access && !k.access.two);
  return <><Panel title={t('Equipa')} sub={t('{n} a cuidar do Lusorae. Números dos últimos 30 dias.', { n: plural(data.length, 'pessoa', 'pessoas') })} action={me.role === 'admin' && <GoButton small variant="primary" to="/administracao?ver=cargos">{t('Convidar para a equipa')}</GoButton>}>
    <ul className="ae-list">{data.map((k) => <Row key={k.person.id} to={conta(k.person.id)} lead={<Avatar who={k.person} size={48} presence />} title={k.me ? t('{name} (tu)', { name: k.person.name }) : k.person.name} sub={[plural(k.decided, 'caso decidido', 'casos decididos'), k.median !== null && t('responde em {time}', { time: lasted(k.median).toLowerCase() }), k.open > 0 && t('{n} em mãos', { n: count(k.open) }), k.back > 0 && t('{n} revistas depois de recurso', { n: count(k.back) }), k.access && plural(k.access.sessions,'sessão aberta','sessões abertas'), k.access?.lastAccess && t('atividade de sessão {when}',{when:ago(k.access.lastAccess)}), !k.me && t('esteve cá {when}', { when: ago(k.seen) })].filter(Boolean).join(', ')}><Tag blue={k.role === 'admin'}>{t(ROLE[k.role])}</Tag>{k.access && <Tag icon={k.access.two ? ShieldCheck : ShieldAlert}>{k.access.two ? t('Bem protegida') : t('Falta proteção')}</Tag>}</Row>)}</ul></Panel>
    <div className="ae-two">
      {bare.length > 0 && <Panel calm title={t('Protege as contas da equipa')}><Text>{t('{who} entra só com a palavra-passe. Quem cuida do Lusorae deve ligar a verificação em dois passos ou uma chave de acesso, em Definições, Segurança.', { who: bare.map((k) => k.person.name).join(', ') })}</Text></Panel>}
      <Panel calm title={t('Quem pode o quê')}><Text kind="strong">{t('Moderação')}</Text><ul className="ae-can"><li>{t('Decide denúncias, recursos e contas em memória')}</li><li>{t('Suspende contas e põe comunidades em pausa')}</li><li>{t('Escreve notas internas e lê o registo')}</li></ul><Text kind="strong">{t('Administração, além disso')}</Text><ul className="ae-can"><li>{t('Muda cargos e dá selos')}</li><li>{t('Termina sessões de uma conta')}</li><li>{t('Avisa toda a gente e põe funções em pausa')}</li><li>{t('Vê o estado do sistema')}</li></ul><Text kind="small">{t('Ninguém da equipa lê mensagens privadas a partir daqui. Só vê a mensagem que alguém denunciou.')}</Text></Panel>
    </div></>;
}
