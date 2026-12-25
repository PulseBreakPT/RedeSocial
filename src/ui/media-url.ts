import { useEffect, useState } from 'react';
import { backend } from '../api/backend';
/** Endereço de um ficheiro da rede, ou nada enquanto não chega. Aceita também endereços já prontos (blob:, data:). */
export function useMediaUrl(id: string | undefined): string | undefined {
  const [got, setGot] = useState<{ id?: string; url?: string }>({}), ready = !id ? undefined : /^(blob|data):/.test(id) ? id : backend().url(id), now = typeof ready === 'string' ? ready : undefined;
  useEffect(() => { if (!id || now) return; let live = true; void Promise.resolve(backend().url(id)).then((url) => { if (live && url) setGot({ id, url }); }); return () => { live = false; }; }, [id, now]);
  return now ?? (got.id === id ? got.url : undefined);
}
/** Guarda no dispositivo um ficheiro que a pessoa pode levar consigo. */
export async function saveMedia(id: string) {
  const url = /^(blob|data):/.test(id) ? id : await backend().url(id); if (!url) return; const blob = await (await fetch(url)).blob(), a = document.createElement('a'), end = URL.createObjectURL(blob);
  a.href = end; a.download = `largo-${id.slice(-8)}.${blob.type.split('/')[1]?.split(';')[0]?.replace('jpeg', 'jpg') ?? 'jpg'}`; a.click(); setTimeout(() => URL.revokeObjectURL(end), 5000);
}
