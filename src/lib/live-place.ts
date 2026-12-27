// Localização em tempo real: enquanto a página estiver aberta, atualiza a mensagem onde foi partilhada.
import { rpc } from '../api/backend';
const on = new Map<string, () => void>();
export function followPlace(id: string, until: number) {
  if (on.has(id) || !navigator.geolocation || until <= Date.now()) return; let last = 0;
  const timer=setTimeout(()=>stopPlace(id),Math.max(0,until-Date.now()));
  const w = navigator.geolocation.watchPosition((p) => { if(!on.has(id))return; if (Date.now() >= until) return stopPlace(id);if(document.visibilityState!=='visible')return;if(Date.now() - last < 15_000) return; last = Date.now(); void rpc('movePlace', { id, lat: p.coords.latitude, lng: p.coords.longitude }).catch(() => stopPlace(id)); }, () => stopPlace(id), { enableHighAccuracy: true, maximumAge: 10_000 });
  const hide=()=>{if(document.visibilityState==='hidden'){stopPlace(id);void rpc('movePlace',{id,stop:true}).catch(()=>{});}};document.addEventListener('visibilitychange',hide);on.set(id, () => {clearTimeout(timer);navigator.geolocation.clearWatch(w);document.removeEventListener('visibilitychange',hide);});
}
export const stopPlace = (id: string) => { on.get(id)?.(); on.delete(id); };
