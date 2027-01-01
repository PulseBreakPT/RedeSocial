// Que terra é esta e a que distância fica de outra. O mapa dos concelhos pesa, por isso vem com o tempo (`weather.ts`) e entrega-se aqui.
export interface Town { name: string; lat: number; lng: number }
export type TownOf = (city: string) => Town | undefined;
let find: TownOf = () => undefined;
export const setTowns = (f: TownOf) => { find = f; };
/** O concelho português de quem escreveu a terra, também pelo nome do dia a dia: «Gaia» é Vila Nova de Gaia. */
export const townOf: TownOf = (city) => find(city);
/** Quantos quilómetros separam duas terras, em linha reta. */
export function kmApart(a: { lat: number; lng: number }, b: { lat: number; lng: number }) { const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); }
