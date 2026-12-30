import { backend } from '../api/backend';
import { sessionDraftEpoch } from '../lib/sessionDrafts';
/** Guarda no dispositivo um ficheiro que a pessoa pode levar consigo. */
export async function saveMedia(id: string) {
  const epoch = sessionDraftEpoch();
  try {
    const url = /^(blob|data):/.test(id) ? id : await backend().url(id); if (!url || epoch !== sessionDraftEpoch()) return;
    const response = await fetch(url); if (epoch !== sessionDraftEpoch()) return;
    const blob = await response.blob(); if (epoch !== sessionDraftEpoch()) return;
    const a = document.createElement('a'), end = URL.createObjectURL(blob);
    a.href = end; a.download = `lusorae-${id.slice(-8)}.${blob.type.split('/')[1]?.split(';')[0]?.replace('jpeg', 'jpg') ?? 'jpg'}`; a.click(); setTimeout(() => URL.revokeObjectURL(end), 5000);
  } catch (e) { if (epoch === sessionDraftEpoch()) throw e; }
}
