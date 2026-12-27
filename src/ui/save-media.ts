import { backend } from '../api/backend';
/** Guarda no dispositivo um ficheiro que a pessoa pode levar consigo. */
export async function saveMedia(id: string) {
  const url = /^(blob|data):/.test(id) ? id : await backend().url(id); if (!url) return; const blob = await (await fetch(url)).blob(), a = document.createElement('a'), end = URL.createObjectURL(blob);
  a.href = end; a.download = `lusorae-${id.slice(-8)}.${blob.type.split('/')[1]?.split(';')[0]?.replace('jpeg', 'jpg') ?? 'jpg'}`; a.click(); setTimeout(() => URL.revokeObjectURL(end), 5000);
}
