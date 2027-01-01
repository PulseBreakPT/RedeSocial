import { useEffect, useState } from 'react';
import { backend } from '../api/backend';
import { lightVideo } from '../lib/prefs';
/** Endereço de um ficheiro da rede, ou nada enquanto não chega. Aceita também endereços já prontos (blob:, data:). */
export function useMediaUrl(id: string | undefined): string | undefined {
  const [got, setGot] = useState<{ id?: string; url?: string }>({}), ready = !id ? undefined : /^(?:blob:|data:|\/)/.test(id) ? id : backend().url(id), now = typeof ready === 'string' ? ready : undefined;
  useEffect(() => { if (!id || now) return; let live = true; void Promise.resolve(backend().url(id)).then((url) => { if (live && url) setGot({ id, url }); }); return () => { live = false; }; }, [id, now]);
  return now ?? (got.id === id ? got.url : undefined);
}
/** O mesmo para um vídeo, na qualidade que a rede aguenta. Decide-se ao abrir: mudar a meio fazia-o recomeçar. */
export function useVideoUrl(id: string | undefined): string | undefined {
  const url = useMediaUrl(id), [light] = useState(lightVideo); return light && url && /^(?!blob:|data:).*\/media\//.test(url) ? `${url}${url.includes('?') ? '&' : '?'}q=leve` : url;
}
