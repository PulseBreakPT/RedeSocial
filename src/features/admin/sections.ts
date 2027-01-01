import type { Capability } from '../../../core/staffAccess';
import { Radar, FlaskConical, Activity, BellRing, BookOpen, CalendarDays, ClipboardCheck, Database, Eye, FileText, Flag, Gauge, Gavel, Hash, HeartPulse, Image, LayoutDashboard, LifeBuoy, ListTodo, LockKeyhole, Megaphone, MessageCircle, Radio, ScrollText, Settings, Shield, ShieldAlert, ShieldCheck, ShieldHalf, SlidersHorizontal, UserRound, UsersRound, type LucideIcon, MessageCircleQuestion } from 'lucide-react';

// A ficha individual é uma sub-rota da pesquisa de contas (conta=ID). Não duplica dados.
export type Section = { id: string; label: string; icon: LucideIcon; permission: Capability; description: string };
export type SectionGroup = { label: string; items: readonly Section[] };
const item = (id: string, label: string, icon: LucideIcon, permission: Capability, description: string): Section => ({ id, label, icon, permission, description });
export const ADMIN_GROUPS: readonly SectionGroup[] = [
  { label: 'Operações', items: [
    item('inicio','Visão geral',LayoutDashboard,'overview','Acompanhar o estado da rede e o trabalho prioritário.'),
    item('alertas','Central de alertas',BellRing,'operations','Detetar, atribuir e resolver situações que exigem intervenção.'),
    item('tarefas','Tarefas e turnos',ListTodo,'operations','Organizar responsáveis, prazos e passagem de turno.'),
  ] },
  { label: 'Pessoas', items: [
    item('contas','Contas e fichas',UserRound,'accountsRead','Consultar contas, histórico e medidas autorizadas.'),
    item('verificacoes','Verificação e recuperação',ShieldCheck,'accountsRead','Acompanhar pedidos de identidade e recuperação de acesso.'),
    item('contas-suspeitas','Contas suspeitas',ShieldAlert,'accountsRead','Investigar sinais de fraude e abuso, sem decisões automáticas.'),
    item('menores','Proteção de menores',Shield,'minors','Encaminhar casos sensíveis para especialistas autorizados.'),
  ] },
  { label: 'Moderação', items: [
    item('denuncias','Denúncias',Flag,'casesRead','Fila unificada de casos e evidências denunciadas.'),
    item('publicacoes','Publicações',FileText,'casesRead','Intervenções sobre conteúdo publicado.'),
    item('comentarios','Comentários',MessageCircle,'casesRead','Denúncias em comentários e respostas.'),
    item('historias','Histórias',Eye,'casesRead','Casos associados a histórias.'),
    item('media','Fotografias, vídeo e áudio',Image,'casesRead','Denúncias sobre conteúdo multimédia.'),
    item('comunidades','Comunidades',UsersRound,'communityRead','Gerir comunidades, regras e pausas.'),
    item('perguntas','Pergunta do dia',MessageCircleQuestion,'communityRead','Escolher entre as perguntas propostas por quem cá anda.'),
    item('eventos','Eventos',CalendarDays,'casesRead','Denúncias e medidas sobre eventos.'),
    item('diretos','Diretos e salas',Radio,'casesRead','Tratar incidentes em transmissões.'),
    item('mensagens','Mensagens denunciadas',MessageCircle,'casesRead','Apenas evidência voluntariamente denunciada.'),
    item('tendencias','Tendências e hashtags',Hash,'casesRead','Investigar manipulação e abuso de tendências.'),
    item('sancoes','Sanções e restrições',Gavel,'casesRead','Consultar medidas aplicadas e revisões.'),
    item('recursos','Recursos',ClipboardCheck,'appealsRead','Revisão independente de decisões contestadas.'),
    item('regras','Regras da comunidade',BookOpen,'casesRead','Consultar procedimentos e versões das regras.'),
    item('qualidade','Qualidade de moderação',Gauge,'overview','Avaliar consistência, tempos, recursos e amostras.'),
    item('memoria','Contas em memória',HeartPulse,'casesRead','Avaliar pedidos de memorialização e correções.'),
  ] },
  { label: 'Suporte e segurança', items: [
    item('support','Suporte',LifeBuoy,'support','Resolver pedidos e dificuldades dos utilizadores.'),
    item('privacidade','Privacidade e direitos',LockKeyhole,'privacy','Gestão de pedidos de dados e conservação justificada.'),
    item('seguranca','Segurança',ShieldHalf,'security','Acompanhar incidentes e acessos comprometidos.'),
    item('incidentes','Incidentes',ShieldAlert,'operations','Coordenar ocorrências, mitigação e resolução.'),
  ] },
  { label: 'Plataforma', items: [
    item('sistema','Saúde dos serviços',Activity,'systemRead','Estado técnico e disponibilidade medida.'),
    item('desempenho','Desempenho',Gauge,'systemRead','Latência, erros e capacidade.'),
    item('backups','Cópias de segurança',Database,'systemRead','Verificar cópias e organizar recuperações autorizadas.'),
    item('configuracao','Configuração',Settings,'siteRead','Parâmetros operacionais e alterações protegidas.'),
    item('experiencias','Experiências',FlaskConical,'operations','Testar novas funcionalidades com controlo e reversão.'),
    item('comunicacao','Comunicação oficial',Megaphone,'siteRead','Publicar avisos claros para os utilizadores.'),
    item('estatisticas','Estatísticas sociais',Activity,'insights','Métricas agregadas da saúde da rede.'),
    item('inteligencia','Inteligência operacional',Radar,'insights','Análise de sinais, prioridades e evidência.'),
    item('conhecimento','Conhecimento interno',BookOpen,'training','Procedimentos, formação e manuais da equipa.'),
  ] },
  { label: 'Administração', items: [
    item('equipa','Equipa',UsersRound,'staffRead','Gerir pessoas e responsabilidades.'),
    item('cargos','Cargos e permissões',ShieldCheck,'staffRead','Controlar acessos e atribuições.'),
    item('controlo','Avisos e pausas',SlidersHorizontal,'siteRead','Controlos de emergência e estado de avisos.'),
    item('registo','Auditoria',ScrollText,'auditRead','Registo protegido das intervenções administrativas.'),
  ] },
];
export const ADMIN_SECTIONS = ADMIN_GROUPS.flatMap((group) => group.items.map((section) => ({...section, group: group.label})));
export const NORMAL_ADMIN = new Set(['inicio', 'contas', 'comunidades', 'perguntas', 'equipa', 'controlo', 'registo', 'denuncias', 'publicacoes', 'comentarios', 'historias', 'media', 'eventos', 'diretos', 'mensagens', 'tendencias', 'sancoes', 'recursos', 'regras', 'qualidade', 'memoria', 'estatisticas', 'alertas', 'tarefas', 'support', 'conhecimento', 'inteligencia', 'contas-suspeitas']);
export const searchAdminSections = (sections: readonly Section[], query: string) => {
  const normalize = (s: string) => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const words = normalize(query.trim()).split(/\s+/).filter(Boolean);
  return sections.filter(s => words.every(w => normalize(`${s.label} ${s.description} ${s.id}`).includes(w)));
};
export const adminHref = (id: string) => id === 'inicio' ? '/administracao' : `/administracao?ver=${encodeURIComponent(id)}`;
