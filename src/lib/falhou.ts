// Quase todas as janelas e menus chegam ao primeiro toque. Se não chegarem, diz-se: um botão que não faz nada parece avariado.
import { clearToast, lastToast, toast } from '../ui/toast';
import { t } from './i18n';

const OFF = 'Estás sem rede. Tenta outra vez daqui a pouco.';
let touched = -Infinity, late: ReturnType<typeof setTimeout> | undefined;
/** Só conta o que a pessoa pediu agora. O que se vai buscar por conta própria falha em silêncio e tenta-se depois. */
function lost() {
  if (Date.now() - touched > 8000) return;
  const before = lastToast()?.key; clearTimeout(late);
  // Espera-se um instante: quem pediu pode tentar outra vez ou já ter o seu próprio aviso.
  late = setTimeout(() => {
    const now = lastToast(), own = now && now.key !== before; if (!navigator.onLine) { if (!own) toast(t(OFF)); return; }
    if (own) { if (now.text !== t(OFF)) return; clearToast(now.key); }
    toast(t('Não deu para abrir isto. Recarrega a página e tenta outra vez.'), { action: { label: t('Recarregar'), run: () => location.reload() } });
  }, 900);
}
/** Quem vai tentar outra vez cala o aviso desta falha; se voltar a falhar, ele aparece. */
export const hush = () => clearTimeout(late);
export function watchLost() {
  for (const k of ['click', 'keydown'] as const) addEventListener(k, () => { touched = Date.now(); }, { capture: true, passive: true });
  addEventListener('vite:preloadError', lost);
}
