export const plural = (k: number, one: string, many: string) => `${k.toLocaleString('pt-PT')} ${k === 1 ? one : many}`;

export function ago(ts: number, now = Date.now()): string {
  const m = Math.max(0, Math.round((now - ts) / 60000));
  if (m < 1) return 'agora';
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  if (d < 7) return d === 1 ? 'há 1 dia' : `há ${d} dias`;
  return new Date(ts).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' });
}

export const clock = (ts: number) =>
  new Date(ts).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });

const dayKey = (ts: number) => new Date(ts).toDateString();
export const sameDay = (a: number, b: number) => dayKey(a) === dayKey(b);
export function dayLabel(ts: number, now = Date.now()): string {
  if (sameDay(ts, now)) return 'Hoje';
  if (sameDay(ts, now - 864e5)) return 'Ontem';
  return new Date(ts).toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });
}

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Compara sem acentos nem maiúsculas: "cafe" encontra "Café". */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export const initials = (name: string) => {
  const w = name.trim().split(/\s+/);
  return ((w[0]?.[0] ?? '') + (w.length > 1 ? w.at(-1)![0] : '')).toUpperCase();
};
export const firstName = (name: string) => name.split(' ')[0]!;

/** Reduz a fotografia antes de a guardar: no máximo `max` px de lado, em JPEG. */
export async function readPhoto(file: File, max = 1080): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Escolhe um ficheiro de imagem.');
  const bmp = await createImageBitmap(file).catch(() => { throw new Error('Não foi possível abrir essa imagem.'); });
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const cv = document.createElement('canvas');
  cv.width = Math.round(bmp.width * k);
  cv.height = Math.round(bmp.height * k);
  cv.getContext('2d')!.drawImage(bmp, 0, 0, cv.width, cv.height);
  bmp.close();
  return cv.toDataURL('image/jpeg', 0.82);
}
