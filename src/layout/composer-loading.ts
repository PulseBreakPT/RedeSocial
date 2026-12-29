import { useEffect, useState } from 'react';
import { toast } from '../ui/toast';
import type { ComposerState } from './composer-state';

// Cada clique explícito cria um pedido, mesmo se o módulo anterior falhou.
// Só a abertura atual pode apresentar feedback; o módulo já carregado é reutilizado.
export function useComposerModule<T extends object>(load: () => Promise<T>, request: ComposerState | null) {
  const [module, setModule] = useState<T>();
  useEffect(() => {
    if (!request || module) return;
    let active = true;
    void load().then(value => {
      if (active) setModule(() => value);
    }, () => {
      if (active) toast('Estás sem rede. Tenta outra vez daqui a pouco.');
    });
    return () => { active = false; };
  }, [request, module, load]);
  return request ? module : undefined;
}
