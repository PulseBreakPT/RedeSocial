// Localização em tempo real: enquanto a página estiver aberta, atualiza a mensagem onde foi partilhada.
import { rpc } from '../api/backend';
const on = new Map<string, () => void>();
export function followPlace(id: string, until: number) {
  if (on.has(id) || !navigator.geolocation || until < Date.now()) return; let last = 0;
  const w = navigator.geolocation.watchPosition((p) => { if (Date.now() - last < 15_000) return; last = Date.now(); if (Date.now() > until) return stopPlace(id); void rpc('movePlace', { id, lat: p.coords.latitude, lng: p.coords.longitude }).catch(() => stopPlace(id)); }, () => {}, { enableHighAccuracy: true, maximumAge: 10_000 });
  on.set(id, () => navigator.geolocation.clearWatch(w));
}
export const stopPlace = (id: string) => { on.get(id)?.(); on.delete(id); };
