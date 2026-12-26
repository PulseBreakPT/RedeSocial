import { DeadEnd } from '../features/society';
import { SearchX } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';
import {  } from '../layout/Page';
import { t } from '../lib/i18n';
import { closest } from '../lib/sense';
import { Button, GoButton } from '../ui/controls';
import { Line } from '../ui/kit';

const KNOWN: Record<string, string> = { videos: 'Vídeos', explorar: 'Explorar', pesquisa: 'Pesquisar', amigos: 'Amigos', aniversarios: 'Aniversários', guardados: 'Guardados', memorias: 'Recordações', notificacoes: 'Notificações', grupos: 'Comunidades', comunidades: 'Comunidades', eventos: 'Eventos', mensagens: 'Mensagens', diretos: 'Diretos', atividade: 'A tua atividade', definicoes: 'Definições', ajuda: 'Ajuda' };
/** Quem se engana no endereço recebe a página mais parecida; se nenhuma for, fica a pesquisa. */
export default function NotFound() {
  const { pathname, key } = useLocation(), navigate = useNavigate(), hit = closest(pathname, Object.keys(KNOWN));
  return <DeadEnd page={t('Página não encontrada')} icon={SearchX} title={t('Esta rua não tem saída')} action={<Line gap={8} wrap>{hit ? <GoButton to={hit === 'comunidades' ? '/grupos' : `/${hit}`} variant="primary">{t('Querias {page}?', { page: t(KNOWN[hit]!) })}</GoButton> : <GoButton to="/pesquisa" variant="primary">{t('Pesquisar')}</GoButton>}{key !== 'default' && <Button onClick={() => void navigate(-1)}>{t('Voltar atrás')}</Button>}<GoButton to="/">{t('Ir para o início')}</GoButton></Line>}>{t('Ou a página já não existe, ou o endereço tem um engano.')}</DeadEnd>;
}
