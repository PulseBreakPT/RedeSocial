import { mapPosts, queryClient, touch } from '../api/queries';
import { toast } from '../ui/toast';
import { t } from './i18n';
/** Faz-se já no ecrã e a sério daí a seis segundos, para dar tempo de voltar atrás. Sair da página, ou mudar de aplicação, não o deixa por fazer. */
export function later(text: string, run: () => void, undo: () => void) {
  let over = false; const finish = () => { over = true; clearTimeout(wait); removeEventListener('pagehide', go); document.removeEventListener('visibilitychange', away); }, go = () => { if (!over) { finish(); run(); } }, away = () => { if (document.hidden) go(); }, wait = setTimeout(go, 6000);
  addEventListener('pagehide', go); document.addEventListener('visibilitychange', away);
  toast(text, { raw: true, action: { label: t('Voltar atrás'), run: () => { if (over) return toast(t('Já não dá para voltar atrás.')); finish(); undo(); } } });
}
/** Tira a publicação de todas as listas, mesmo que entretanto cheguem outra vez, e devolve a maneira de a pôr no mesmo sítio. */
export function hidePost(id: string) {
  const was = queryClient.getQueriesData({ predicate: (x) => x.queryKey[0] === 'posts' }), hide = () => mapPosts((p) => (p.id === id ? null : p)); hide();
  const stop = queryClient.getQueryCache().subscribe((e) => { if (e.type === 'updated' && e.action.type === 'success' && !e.action.manual) queueMicrotask(hide); }), end = setTimeout(stop, 12000);
  return () => { clearTimeout(end); stop(); for (const [k, d] of was) queryClient.setQueryData(k, d); touch('posts'); };
}
