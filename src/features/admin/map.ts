// O mapa do painel: as áreas, por ordem do que mais se usa, e o que cada cargo deixa ver.
import { Activity, Archive, BadgeCheck, BellRing, BookOpen, Bug, ChartNoAxesColumn, ClipboardCheck, FileLock2, FileText, Fingerprint, FlaskConical, Gauge, Gavel, Hash, HeartPulse, KeyRound, LayoutDashboard, LifeBuoy, ListChecks, Megaphone, Network, ScanSearch, ScrollText, ShieldAlert, ShieldHalf, SlidersHorizontal, Baby, Flower2, Siren, Settings2, UserRound, UsersRound, type LucideIcon } from 'lucide-react';
import type { Perm, WorkKind } from '../../../core/lista';
import type { Out } from '../../api/backend';

type Any = Out<'getAnyWork'>; type N = (w: Any) => number; const w = (k: WorkKind): N => (d) => d.counts[k];
interface Part { id: string; name: string; icon: LucideIcon; /** Outras palavras com que se procura. */ also: string; need?: readonly Perm[]; n?: N }
export const AREAS = [
  { name: 'Centro', icon: LayoutDashboard, parts: [
    { id: 'inicio', name: 'Visão geral', icon: LayoutDashboard, also: 'numeros graficos movimento horas painel' },
    { id: 'alertas', name: 'Alertas', icon: BellRing, also: 'avisos anomalias urgente', n: w('alerta') },
    { id: 'tarefas', name: 'Tarefas e turnos', icon: ListChecks, also: 'fazer prazos passagem', n: w('tarefa') },
    { id: 'equipa', name: 'Equipa', icon: ShieldHalf, also: 'moderadores administradores convites staff' },
    { id: 'cargos', name: 'Cargos e acessos', icon: KeyRound, also: 'permissoes comparar' }] },
  { name: 'Moderação', icon: Gavel, parts: [
    { id: 'denuncias', name: 'Denúncias', icon: Siren, also: 'casos fila decidir decididas', need: ['conteudo'], n: (d) => d.reports },
    { id: 'triagem', name: 'Triagem assistida', icon: ScanSearch, also: 'sugestoes prioridades ia inteligencia', need: ['conteudo'] },
    { id: 'recursos', name: 'Recursos', icon: Gavel, also: 'contestar decisao rever', need: ['recursos'], n: (d) => d.appeals },
    { id: 'conteudo', name: 'Conteúdos', icon: FileText, also: 'publicacoes comentarios historias videos fotografias sondagens destaques canais desafios encontros diretos salas repeticoes ligacoes contexto parabens mensagens perguntas', need: ['conteudo'] },
    { id: 'comunidades', name: 'Comunidades', icon: UsersRound, also: 'grupos pausa regras', need: ['comunidades'] },
    { id: 'etiquetas', name: 'Etiquetas e tendências', icon: Hash, also: 'hashtags manipulacao', need: ['comunidades'] },
    { id: 'medidas', name: 'Medidas', icon: ShieldAlert, also: 'sancoes suspensoes restricoes levantar', need: ['contas'] },
    { id: 'provas', name: 'Provas guardadas', icon: FileLock2, also: 'evidencia', need: ['conteudo'] },
    { id: 'qualidade', name: 'Qualidade', icon: ClipboardCheck, also: 'amostra revisao consistencia', need: ['qualidade'] },
    { id: 'regras', name: 'Regras e infrações', icon: ScrollText, also: 'catalogo versoes gravidade' }] },
  { name: 'Pessoas', icon: UserRound, parts: [
    { id: 'contas', name: 'Contas', icon: UserRound, also: 'pessoas suspender selo sessoes ficha', need: ['contas'] },
    { id: 'recuperacao', name: 'Recuperação', icon: Fingerprint, also: 'verificar identidade comprometida imitacao', need: ['apoio'], n: w('recuperacao') },
    { id: 'suspeitas', name: 'Contas falsas e spam', icon: Network, also: 'bots investigar coordenada', need: ['contas'], n: w('investigacao') },
    { id: 'menores', name: 'Segurança de menores', icon: Baby, also: 'familias tutela responsaveis idade', need: ['menores'], n: (d) => d.kids },
    { id: 'memoria', name: 'Contas em memória', icon: Flower2, also: 'faleceu recordacoes', need: ['contas'] }] },
  { name: 'Apoio', icon: LifeBuoy, parts: [
    { id: 'apoio', name: 'Pedidos de ajuda', icon: LifeBuoy, also: 'suporte tickets falhas reclamacoes', need: ['apoio'], n: w('apoio') },
    { id: 'privacidade', name: 'Pedidos de privacidade', icon: BadgeCheck, also: 'rgpd dados acesso apagar', need: ['privacidade'], n: w('privacidade') },
    { id: 'comunicados', name: 'Comunicados', icon: Megaphone, also: 'novidades manutencao agendar', need: ['comunicar'] },
    { id: 'manuais', name: 'Manuais', icon: BookOpen, also: 'conhecimento formacao procedimentos emergencia' }] },
  { name: 'Números', icon: ChartNoAxesColumn, parts: [
    { id: 'vida', name: 'A vida do Largo', icon: HeartPulse, also: 'albuns capsulas viagens familias jogos chamadas circulos listas guardados temas aniversarios' },
    { id: 'estatisticas', name: 'Como as pessoas se dão', icon: ChartNoAxesColumn, also: 'estatisticas sociais retencao amizades grupos saude' }] },
  { name: 'Plataforma', icon: Activity, parts: [
    { id: 'sistema', name: 'Serviços', icon: Activity, also: 'servidor espaco memoria logs falhas testar', need: ['sistema'] },
    { id: 'incidentes', name: 'Incidentes', icon: Bug, also: 'interrupcao relatorio', need: ['sistema'], n: w('incidente') },
    { id: 'desempenho', name: 'Desempenho', icon: Gauge, also: 'latencia rapidez erros rotas', need: ['sistema'] },
    { id: 'seguranca', name: 'Segurança', icon: ShieldAlert, also: 'sessoes entradas tentativas dois passos', need: ['seguranca'] },
    { id: 'copias', name: 'Cópias de segurança', icon: Archive, also: 'backup repor restaurar', need: ['copias'] },
    { id: 'controlo', name: 'Avisos e pausas', icon: SlidersHorizontal, also: 'aviso geral travar publicar registos diretos', need: ['comunicar', 'configurar'] },
    { id: 'configuracao', name: 'Configuração', icon: Settings2, also: 'limites funcoes ligar desligar', need: ['configurar'] },
    { id: 'experiencias', name: 'Experiências', icon: FlaskConical, also: 'testes novidades aos poucos', need: ['configurar'] },
    { id: 'registo', name: 'Registo da equipa', icon: ScrollText, also: 'auditoria historico', need: ['registo'] }] },
] as const satisfies readonly { name: string; icon: LucideIcon; parts: readonly Part[] }[];
export type Tab = (typeof AREAS)[number]['parts'][number]['id'];
export interface Area { name: string; icon: LucideIcon; parts: (Part & { id: Tab })[] }
/** Só o que o cargo deixa ver. Áreas vazias desaparecem. */
export const mapOf = (can: readonly Perm[]): Area[] => (AREAS as unknown as Area[]).map((a) => ({ ...a, parts: a.parts.filter((p) => !p.need || p.need.some((k) => can.includes(k))) })).filter((a) => a.parts.length);
/** Os avisos levam o tipo de trabalho; aqui passa a ser o sítio onde se trata. */
export const ALIAS: Record<string, Tab> = { tarefa: 'tarefas', alerta: 'alertas', incidente: 'incidentes', investigacao: 'suspeitas', casos: 'denuncias' };
