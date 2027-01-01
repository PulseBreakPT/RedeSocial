// Apagar a conta pede sempre o mesmo, venha o toque de onde vier: escrever o nome, confirmar quem é, e só depois acontece.
import type { Me } from '../../core/types';
import { auth } from '../api/backend';
import { t } from '../lib/i18n';
import { clearStoryDrafts } from '../lib/storyDrafts';
import { ask } from '../ui/ask';
import { toast } from '../ui/toast';
import { prove } from './prove';

export async function apagarConta(me: Me) {
  const handle = await ask({ title: t('Apagar a conta de vez?'), text: t('Desaparecem o perfil e as publicações. Se quiseres ficar com os teus dados, leva primeiro uma cópia. Escreve @{handle} para confirmares.', { handle: me.handle }), field: { label: t('Nome de utilizador') }, yes: t('Apagar'), danger: true });
  if (!handle) return; const p = await prove(t('Depois não dá para voltar atrás.')); if (!p) return;
  try { const r = await auth('deleteAccount', { handle, ...p }); if (!r.ok) throw new Error(t('Não foi possível confirmar o apagamento.')); clearStoryDrafts(me.id); location.assign(import.meta.env.BASE_URL); } catch (e) { toast(t((e as Error).message)); }
}
