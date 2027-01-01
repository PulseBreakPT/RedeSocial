// O mapa das definições: cada escolha pelo nome que tem na página, onde está e como está agora. A procura leva até à própria linha.
import { useEffect } from 'react';
import type { Me } from '../../../core/types';
import type { In } from '../../api/backend';
import { t } from '../../lib/i18n';
import type { Prefs } from '../../lib/prefs';
import { fold, minutes } from '../../lib/util';
import { VANISH } from '../chat-lib';

type Now = (me: Me, p: Prefs) => string;
/** Tal e qual o rótulo na página: um teste garante que nenhum fica para trás quando os textos mudam. */
export interface Escolha { sec: string; name: string; /** Outras palavras com que se procura. */ also: string; now?: Now }
const yes = (get: (me: Me, p: Prefs) => unknown): Now => (me, p) => (get(me, p) ? t('Ligado') : t('Desligado'));
const WHO = { todos: 'Toda a gente', amigos: 'Amigos', proximos: 'Amigos próximos', ninguem: 'Ninguém' } as const, MINE = { ...WHO, ninguem: 'Só eu' } as const;
const who = (get: (s: Me['settings']) => keyof typeof WHO | undefined, or: keyof typeof WHO = 'todos', names: Record<keyof typeof WHO, string> = WHO): Now => (me) => t(names[get(me.settings) ?? or]);
const e = (sec: string, name: string, also: string, now?: Now): Escolha => ({ sec, name, also, ...(now && { now }) });
export const ESCOLHAS: Escolha[] = [
  e('conta', 'Data de nascimento', 'idade anos corrigir'), e('conta', 'Fazer uma pausa', 'desativar esconder sair uns tempos'), e('conta', 'Apagar a conta', 'eliminar fechar de vez'),
  e('seguranca', 'Palavra-passe e contactos', 'senha password mudar email telemovel'), e('seguranca', 'Verificação em dois passos', 'codigo 2fa autenticacao'), e('seguranca', 'Sessões abertas', 'aparelhos terminar sair hackeada'),
  e('privacidade', 'Conta privada', 'fechar perfil publico quem ve publicacoes', yes((m) => m.settings.privado)),
  e('privacidade', 'Mostrar quando estás por cá', 'online presenca ultima vez', yes((m) => m.settings.online)),
  e('privacidade', 'Confirmações de leitura', 'visto lido certos mensagens', yes((m) => m.settings.lidas)),
  e('privacidade', 'Esconder o número de reações', 'gostos likes contagem', yes((m) => m.settings.esconderGostos)),
  e('privacidade', 'Contar as minhas novidades aos amigos', 'atividade amizade fotografia comunidade feed', yes((m) => !m.minor && (m.settings.novidades ?? m.settings.verAmigos !== 'ninguem'))),
  e('privacidade', 'Cidade', 'terra localidade onde moro', who((s) => s.campos?.cidade, 'todos', MINE)), e('privacidade', 'Trabalho', 'emprego profissao', who((s) => s.campos?.trabalho, 'todos', MINE)),
  e('privacidade', 'Quem segues e quem te segue', 'seguidores a seguir lista', who((s) => s.seguidores, 'todos', MINE)), e('privacidade', 'Ver a tua lista de amigos', 'amizades', who((s) => s.verAmigos)),
  e('privacidade', 'Escrever-te diretamente', 'mensagens desconhecidos quem pode mandar', who((s) => s.mensagens)),
  e('privacidade', 'Mensagens temporárias nas conversas que começares', 'desaparecem apagar sozinhas', (m) => t(VANISH.find(([k]) => k === String(m.settings.temporarias ?? 0))?.[1] ?? 'Desligadas')),
  e('privacidade', 'Mencionar-te', 'mencoes arroba @ chamar etiquetar', who((s) => s.mencoes)), e('privacidade', 'Aceitar antes de aparecer no meu perfil', 'marcar etiquetar fotografias', yes((m) => m.minor || m.settings.marcas === 'pedir')),
  e('privacidade', 'Dizer aos amigos que também vi', 'historias videos amigos viram', yes((m) => !m.minor && !!m.settings.vistos)),
  e('privacidade', 'Comentar o que publicas', 'comentarios respostas', who((s) => s.comentarios)), e('privacidade', 'Pedir-te amizade', 'pedidos amigos', who((s) => s.pedidos)), e('privacidade', 'Convidar-te', 'convites grupos comunidades eventos', who((s) => s.convites)),
  e('privacidade', 'Ver o dia em que fazes anos', 'aniversario idade', who((s) => s.aniversario, 'ninguem')), e('privacidade', 'Ver-te no mapa', 'localizacao onde estou', who((s) => s.mapa, 'ninguem')),
  e('privacidade', 'Palavras escondidas', 'filtrar bloquear temas ocultar'), e('privacidade', 'Mostrar logo o que pode incomodar, sem aviso', 'sensivel conteudo aviso', yes((m) => m.settings.sensivel)),
  e('privacidade', 'Fazer duetos e usar o teu som', 'videos audio', who((s) => s.dueto)), e('privacidade', 'Guardar o que vejo', 'historico atividade', yes((m) => m.settings.historico !== false)),
  e('avisos', 'Avisar com o Lusorae fechado', 'push notificacoes telemovel'), e('avisos', 'Sons', 'barulho toque som', yes((m) => m.settings.som)), e('avisos', 'Avisar quando chamam @todos', 'mencao grupo', yes((m) => m.settings.todos !== false)),
  e('avisos', 'Juntar gostos e partilhas', 'resumo agrupar menos avisos', (m) => (m.settings.resumoHora ?? -1) < 0 ? t('Logo que chegam') : `${m.settings.resumoHora}h`), e('avisos', 'Só os amigos próximos fazem barulho', 'silenciar vibrar', yes((m) => m.settings.soProximos)),
  e('avisos', 'Avisos importantes', 'email correio', yes((m) => m.settings.email)), e('avisos', 'Resumo diário', 'email correio', yes((m) => m.settings.resumo)),
  e('avisos', 'Horas de silêncio', 'noite dormir incomodar', (m) => m.settings.silencio ? t('Das {a}h às {b}h', { a: m.settings.silencio.de, b: m.settings.silencio.ate }) : t('Desligado')),
  e('feed', 'Vídeos a tocar sozinhos', 'autoplay reproducao', yes((m) => m.settings.autoplay)), e('feed', 'Legendas sempre ligadas', 'videos surdo texto', yes((m) => m.settings.legendas)), e('feed', 'Mostrar o tempo da tua terra', 'meteorologia chuva sol', yes((_, p) => p.weather)), e('feed', 'Assuntos', 'algoritmo interesses temas recomendacoes'),
  e('bem-estar', 'Limite por dia', 'tempo uso minutos horas', (m) => (m.settings.limite ? minutes(m.settings.limite) : t('Sem limite'))), e('bem-estar', 'Lembrar-me de fazer uma pausa', 'descanso tempo', (m) => (m.settings.pausa ? minutes(m.settings.pausa) : t('Nunca'))),
  e('acessibilidade', 'Escurecer sozinho', 'escuro noite tema dark automatico sol', (_, p) => (p.theme === 'sol' ? t('Com o sol') : p.theme === 'auto' ? t('Com o aparelho') : p.theme === 'noite' ? t('A horas certas') : t('Nunca'))), e('acessibilidade', 'Linhas mais afastadas', 'espaco ler dislexia', yes((_, p) => p.airy)), e('acessibilidade', 'Mais contraste', 'ver melhor', yes((_, p) => p.contrast)),
  e('acessibilidade', 'Menos movimento', 'animacoes tonturas', yes((_, p) => p.calm)), e('acessibilidade', 'Vibrar ao tocar', 'vibracao', yes((_, p) => p.feel)), e('acessibilidade', 'Sons ao tocar', 'cliques', yes((_, p) => p.sound)), e('acessibilidade', 'Sublinhar ligações', 'links', yes((_, p) => p.underline)),
  e('dados', 'Os teus dados', 'exportar descarregar copia rgpd'),
];
/** Tantas palavras quantas se escreverem, por qualquer ordem. Primeiro as que têm a palavra no próprio nome. */
export function procurar(q: string) {
  const words = fold(q).split(/\s+/).filter(Boolean); if (!words.length || (words.length === 1 && words[0]!.length < 2)) return [];
  const inName = (k: Escolha) => words.every((w) => fold(t(k.name)).includes(w));
  return ESCOLHAS.filter((k) => { const all = fold(`${t(k.name)} ${k.also}`); return words.every((w) => all.includes(w)); }).sort((a, b) => Number(inName(b)) - Number(inName(a))).slice(0, 8);
}
/** Como está cada parte, para nem ser preciso lá entrar. */
export const ESTADO: Record<string, Now> = {
  privacidade: (m) => (m.settings.privado ? t('Conta privada') : t('Conta aberta')), avisos: (m) => (m.settings.silencio ? t('Silêncio das {a}h às {b}h', { a: m.settings.silencio.de, b: m.settings.silencio.ate }) : ''), feed: (m) => (m.settings.feed === 'recente' ? t('Mais recente') : t('Para ti')),
  'bem-estar': (m) => (m.settings.limite ? t('{n} por dia', { n: minutes(m.settings.limite) }) : t('Sem limite')), acessibilidade: (_, p) => (p.theme === 'dark' ? t('Escuro') : p.theme === 'sol' ? t('Com o sol') : p.theme === 'auto' ? t('Com o aparelho') : p.theme === 'noite' ? t('Escuro à noite') : t('Claro')),
};
/** Vinda da procura, a página abre na escolha certa, com a linha acesa por uns instantes. */
export function useAchado(name: string | null, sec: string | undefined) {
  useEffect(() => {
    if (!name) return; let tries = 0, off = 0, lit: HTMLElement | undefined;
    const look = () => {
      const hit = [...document.querySelectorAll<HTMLElement>('[data-escolhas] :is(h2, h3, strong, span, p)')].find((k) => k.textContent?.trim() === name);
      // Algumas partes esperam pelo servidor: procura-se durante dois segundos e depois deixa-se estar.
      if (!hit) { if (++tries < 20) off = window.setTimeout(look, 100); return; }
      const field = hit.closest<HTMLElement>('label, .ln-linha') ?? hit.closest<HTMLElement>('.flut')?.parentElement ?? hit.closest<HTMLElement>('section') ?? hit; lit = field;
      const calm = document.documentElement.dataset.calmo === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
      field.scrollIntoView?.({ block: field.tagName === 'SECTION' ? 'start' : 'center', behavior: calm ? 'auto' : 'smooth' }); field.dataset.achado = ''; field.querySelector<HTMLElement>('input, [role=combobox], button')?.focus({ preventScroll: true });
      off = window.setTimeout(() => { delete field.dataset.achado; }, 2600);
    };
    look(); return () => { clearTimeout(off); if (lit) delete lit.dataset.achado; };
  }, [name, sec]);
}
/** O que muda, dito antes de mudar. Só para as escolhas que abrem alguma coisa. */
export function efeito(x: In<'updateSettings'>): { title: string; text: string; no: string } | undefined {
  if (x.privado === false) return { title: t('Abrir a tua conta?'), text: t('Quem não é teu amigo passa a ver o que publicaste para toda a gente, o antigo também. O que foi só para amigos continua só para amigos.'), no: t('Continuar privada') };
  if (x.mensagens === 'todos') return { title: t('Receber mensagens de toda a gente?'), text: t('Pessoas que não conheces podem escrever-te. A primeira mensagem fica nos pedidos, até decidires se aceitas.'), no: t('Deixar como está') };
  if (x.pedidos === 'todos') return { title: t('Receber pedidos de toda a gente?'), text: t('Qualquer pessoa te pode pedir amizade. Só passa a ser tua amiga se aceitares.'), no: t('Deixar como está') };
  if (x.lidas) return { title: t('Mostrar que já leste?'), text: t('Quem te escreve fica a saber que abriste a mensagem. Em troca, também vês quando leem as tuas.'), no: t('Não mostrar') };
  if (x.sensivel) return { title: t('Mostrar sem aviso?'), text: t('Imagens e textos que podem incomodar passam a aparecer logo, sem o aviso por cima.'), no: t('Manter o aviso') };
  if (x.esconderGostos === false) return { title: t('Voltar a ver os números?'), text: t('As publicações voltam a mostrar-te quantas reações têm. Só muda para ti.'), no: t('Continuar sem números') };
  if (x.autoplay) return { title: t('Vídeos a tocar sozinhos?'), text: t('Começam sem carregares, à medida que passas por eles, e gastam mais dados.'), no: t('Deixar como está') };
  return undefined;
}
