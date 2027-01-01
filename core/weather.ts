// O tempo que faz numa terra. Corre no servidor e, na demonstração, no navegador, com as mesmas regras:
//   - daqui só sai o nome da terra escrita no perfil e o ponto dela, arredondado a um quilómetro; nunca quem pergunta nem onde está;
//   - cada terra pede-se uma vez para toda a gente, e só se volta a pedir quando o serviço diz que já há dados novos;
//   - guarda-se a previsão hora a hora, e a temperatura de agora tira-se dela: se a rede falhar, continua certa durante horas.
import { TERRAS } from './terras';
import { fold, HOUR, MIN } from './text';
import type { REVIEW_WEATHER_SOURCE } from './weatherSource';

export type Sky = 'limpo' | 'poucas' | 'nublado' | 'nevoeiro' | 'chuviscos' | 'chuva' | 'neve' | 'trovoada';
/** Três horas de cada vez: como está o céu no princípio e quanto chove até ao fim, em milímetros. */
/** `at` é o meio do dia. `good`: sem chuva, sem vento forte e com calor que chegue para estar na rua. */
export interface Day { at: number; low: number; high: number; sky: Sky; rain: number; good: boolean }
export interface Slot { at: number; temp: number; sky: Sky; night: boolean; rain: number }
export interface Weather {
  /** Como a pessoa a escreveu. */ city: string; /** O sítio que encontrámos, por extenso. */ place: string; lost?: undefined;
  temp: number; feels: number; sky: Sky; night: boolean; /** km/h */ wind: number; /** % */ humidity: number;
  /** Nas próximas 24 horas. */ low: number; high: number; slots: Slot[]; /** De hoje em diante, dia a dia. */ days: Day[]; /** À hora que se perguntou. */ hour?: Slot; /** Quando chegou a previsão. */ at: number; by: Source;
}
/** Uma terra que não está em mapa nenhum, ou um país inteiro. */
export interface Lost { city: string; lost: true }
type ProviderSource = 'MET Norway' | 'Open-Meteo';
// The isolated review workspace supplies only explicitly labelled demonstration data.
export type Source = ProviderSource | typeof REVIEW_WEATHER_SOURCE;
export interface Spot { name: string; lat: number; lng: number }
/** Uma hora de previsão: instante, °C, humidade em %, vento em km/h, céu, se é noite, chuva em mm. */
type Step = [at: number, temp: number, hum: number, wind: number, sky: Sky, night: boolean, rain: number];
interface Series { steps: Step[]; at: number; until: number; by: ProviderSource; mod?: string }

// ---------- onde fica ----------
/** Nomes do dia a dia que não vêm assim nas listas: abreviados, ilhas e regiões pela cidade principal, e cidades de fora como se escrevem cá. */
const ALSO: Record<string, string> = {
  gaia: 'Vila Nova de Gaia', feira: 'Santa Maria da Feira', famalicao: 'Vila Nova de Famalicão', povoa: 'Póvoa de Varzim', viana: 'Viana do Castelo', caldas: 'Caldas da Rainha', figueira: 'Figueira da Foz', angra: 'Angra do Heroísmo', marco: 'Marco de Canaveses', vrsa: 'Vila Real de Santo António', lisbon: 'Lisboa', oporto: 'Porto',
  madeira: 'Funchal', 'ilha da madeira': 'Funchal', acores: 'Ponta Delgada', 'sao miguel': 'Ponta Delgada', 'ilha de sao miguel': 'Ponta Delgada', terceira: 'Angra do Heroísmo', 'ilha terceira': 'Angra do Heroísmo', pico: 'Madalena', 'ilha do pico': 'Madalena', faial: 'Horta', 'ilha do faial': 'Horta', 'sao jorge': 'Velas', 'santa maria': 'Vila do Porto', graciosa: 'Santa Cruz da Graciosa', flores: 'Santa Cruz das Flores', algarve: 'Faro',
  amesterdao: 'Amsterdam', haia: 'The Hague', 'den haag': 'The Hague', francoforte: 'Frankfurt', liao: 'Lyon', bruxelles: 'Bruxelas', andorra: 'Andorra-a-Velha', praia: 'Cidade da Praia', sidney: 'Sydney', 'st. gallen': 'Sankt Gallen', 'sao galo': 'Sankt Gallen', sion: 'Sitten', martigny: 'Martigny-Ville', jersey: 'Saint Helier', alverca: 'Alverca do Ribatejo',
};
const known = new Map(TERRAS.map((k) => [fold(k.name), k]));
/** «V. N. de Gaia 🇵🇹, Portugal» → o nome e o que o distingue de outros iguais. */
export function parts(city: string) {
  const [name = '', near = ''] = city.replace(/[^\p{L}\p{M}\p{N}\s'’.,/()|·–—-]/gu, ' ').split(/\s*[,/()|·]\s*|\s+[-–—]\s+/).map((k) => k.replace(/\s+/g, ' ').trim()).filter(Boolean);
  return { name: name.replace(/^v\.? ?n\.? (?=\S)/i, 'Vila Nova ').replace(/(^|\s)sto\.? /i, '$1Santo ').replace(/(^|\s)sta\.? /i, '$1Santa ').replace(/(^|\s)s\. /i, '$1São '), near: /^(portugal|pt)$/i.test(near) ? '' : near };
}
const exact = (name: string) => known.get(fold(name).trim());
export const weatherCityName = (city:string) => exact(city)?.name ?? parts(city).name;
/** Uma escolha do catálogo português é resolvida no próprio produto, sem geocodificação externa. */
export const canonicalWeatherCity = async (city:string) => exact(city) ?? (await import('./localidades')).lookupWeatherCity(city);
const local = (name: string) => { const k = fold(name), hit = known.get(fold(ALSO[k] ?? name)); return hit && { name: `${hit.name}, Portugal`, lat: hit.lat, lng: hit.lng }; };

/** O concelho português de quem escreveu a terra, também pelo nome do dia a dia: «Gaia» é Vila Nova de Gaia. */
export const townOf = (city: string) => { const k = fold(parts(city).name); return known.get(fold(ALSO[k] ?? k)); };
/** Quantos quilómetros separam duas terras, em linha reta. */
export function kmApart(a: { lat: number; lng: number }, b: { lat: number; lng: number }) { const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); }

export interface Found { name: string; latitude: number; longitude: number; feature_code: string; country_code?: string; country?: string; admin1?: string; population?: number }
/** Onde vivem mais portugueses fora de Portugal: entre Orléans de França e a do Ontário, ganha a de França. */
const ABROAD = new Set(['FR', 'CH', 'LU', 'DE', 'BE', 'GB', 'ES', 'AD']);
/** Entre terras com o mesmo nome fica a que quase de certeza se quis dizer: a portuguesa, a não ser que haja lá fora uma muito maior. */
export function choose(asked: string, list: Found[]): Spot | null {
  const want = fold(asked), same = (r: Found) => fold(r.name) === want;
  // Quem escreve «Lião» não quer Liaocheng: o nome pode continuar com outra palavra, mas não a meio desta.
  const fits = list.filter((r) => Number.isFinite(r.latitude) && Number.isFinite(r.longitude) && !new RegExp(`^${want.replace(/[^\p{L}\p{N}]/gu, '.')}\\p{L}`, 'u').test(fold(r.name)));
  const towns = fits.filter((r) => /^PPL(?!H|Q|W)/.test(r.feature_code)), weight = (r: Found) => (r.country_code === 'PT' ? (r.population || 700) * 10 : (r.population ?? 0) * (ABROAD.has(r.country_code ?? '') ? 3 : 1));
  let best: Found | undefined = towns.filter((r, i) => i === 0 || same(r)).sort((a, b) => weight(b) - weight(a))[0];
  // Um país não tem um tempo só. Vale a capital, se tiver o mesmo nome (Luxemburgo, Macau).
  const land = fits.find((r) => /^PCL/.test(r.feature_code) && same(r)); if (land) { const capital = towns.find((r) => r.country_code === land.country_code && r.feature_code === 'PPLC'); if (capital) best = capital; else if (!best || weight(best) < (land.population ?? 0)) return null; }
  best ??= fits.find((r) => /^(ISL|MT|ADM|RGN)/.test(r.feature_code));
  return best ? { name: [...new Set([best.name, best.admin1?.replace(/^Distrito d[eoa] /, ''), best.country].filter(Boolean))].join(', '), lat: about(best.latitude), lng: about(best.longitude) } : null;
}
const about = (n: number) => Math.round(n * 100) / 100;

// ---------- como está ----------
/** Dos nomes da MET Norway («lightrainshowers_day») e dos códigos da Organização Meteorológica Mundial para os nossos oito. */
export const skyOf = (code: string | number): Sky => {
  if (typeof code === 'number') return code < 2 ? 'limpo' : code === 2 ? 'poucas' : code === 3 ? 'nublado' : code < 50 ? 'nevoeiro' : code < 60 ? 'chuviscos' : code < 70 || (code > 79 && code < 85) ? 'chuva' : code < 90 ? 'neve' : 'trovoada';
  return /thunder/.test(code) ? 'trovoada' : /snow|sleet/.test(code) ? 'neve' : /^lightrain/.test(code) ? 'chuviscos' : /rain/.test(code) ? 'chuva' : /^fog/.test(code) ? 'nevoeiro' : /^clearsky/.test(code) ? 'limpo' : /^(fair|partlycloudy)/.test(code) ? 'poucas' : 'nublado';
};
/** O que o corpo sente: com frio conta o vento, com calor conta a humidade (fórmulas do serviço de meteorologia dos EUA). */
export function feelsLike(t: number, hum: number, wind: number) {
  if (t <= 10 && wind > 4.8) { const v = wind ** 0.16; return Math.min(t, 13.12 + 0.6215 * t - 11.37 * v + 0.3965 * t * v); }
  if (t < 27 || hum < 40) return t;
  const f = t * 1.8 + 32, h = hum, i = -42.379 + 2.04901523 * f + 10.14333127 * h - 0.22475541 * f * h - 0.00683783 * f * f - 0.05481717 * h * h + 0.00122874 * f * f * h + 0.00085282 * f * h * h - 0.00000199 * f * f * h * h; return Math.max(t, (i - 32) / 1.8);
}
interface Met { properties: { timeseries: { time: string; data: { instant: { details: { air_temperature: number; relative_humidity: number; wind_speed: number } }; next_1_hours?: Next; next_6_hours?: Next } }[] } }
interface Next { summary: { symbol_code: string }; details?: { precipitation_amount?: number } }
const fromMet = (j: Met): Step[] => j.properties.timeseries.flatMap(({ time, data }) => { const n = data.next_1_hours ?? data.next_6_hours, d = data.instant.details, code = n?.summary.symbol_code; return code ? [[Date.parse(time), d.air_temperature, d.relative_humidity, d.wind_speed * 3.6, skyOf(code), code.endsWith('_night'), n.details?.precipitation_amount ?? 0] satisfies Step] : []; });
interface Om { hourly: Record<'time' | 'temperature_2m' | 'relative_humidity_2m' | 'wind_speed_10m' | 'weather_code' | 'is_day' | 'precipitation', number[]> }
const fromOm = ({ hourly: h }: Om): Step[] => h.time.map((s, i) => [s * 1000, h.temperature_2m[i]!, h.relative_humidity_2m[i]!, h.wind_speed_10m[i]!, skyOf(h.weather_code[i]!), !h.is_day[i], h.precipitation[i] ?? 0]);
const sane = (steps: Step[], now: number) => { const ok = steps.filter((k) => k[0] > now - HOUR && k.slice(0, 4).every((n) => Number.isFinite(n)) && Math.abs(k[1]) < 65).filter((k, i) => i < 44 || new Date(k[0]).getUTCHours() % 6 === 0).slice(0, 80); if (ok.length < 12) throw new Error('previsão incompleta'); return ok; };

/** O que se mostra, tirado da previsão para este minuto. Nada, se ela já não chega até aqui. */
export function view({ steps, at, by }: Series, now: number): Omit<Weather, 'city' | 'place'> | undefined {
  const i = Math.max(0, steps.findLastIndex((k) => k[0] <= now)), a = steps[i], b = steps[i + 1]; if (!a || !b || now > b[0] || now < a[0] - HOUR) return;
  const part = Math.min(1, Math.max(0, (now - a[0]) / (b[0] - a[0]))), mix = (k: 1 | 2 | 3) => a[k] + (b[k] - a[k]) * part, temp = mix(1), day = [temp, ...steps.filter((k) => k[0] > now && k[0] <= now + 24 * HOUR).map((k) => k[1])];
  const slots: Slot[] = []; for (let k = i; k < steps.length && slots.length < 8; k += 3) { const s = steps[k]!; slots.push({ at: s[0], temp: Math.round(k === i ? temp : s[1]) + 0, sky: s[4], night: s[5], rain: Math.round(steps.slice(k, k + 3).reduce((n, x) => n + x[6], 0) * 10) / 10 }); }
  const whole = (n: number) => Math.round(n) + 0; // sem «-0»
  const byDay = new Map<string, Step[]>(); for (const k of steps) if (k[0] >= now - HOUR) { const d = new Date(k[0]).toDateString(); byDay.set(d, [...byDay.get(d) ?? [], k]); }
  // Um dia só conta se a previsão lhe chegar à tarde; se já for de noite, hoje também já não diz nada.
  const days = [...byDay.values()].filter((l) => l.some((k) => { const h = new Date(k[0]).getHours(); return h >= 11 && h <= 19; })).slice(0, 7).map((l): Day => {
    const noon = new Date(l[0]![0]).setHours(14, 0, 0, 0), light = l.filter((k) => { const h = new Date(k[0]).getHours(); return h >= 9 && h < 21; }), mid = l.reduce((p, k) => (Math.abs(k[0] - noon) < Math.abs(p[0] - noon) ? k : p)), worst = light.reduce((p, k) => (k[6] > p[6] ? k : p), light[0] ?? mid), rain = Math.round(light.reduce((n, k) => n + k[6], 0) * 10) / 10, high = Math.max(...l.map((k) => k[1]));
    return { at: noon, low: whole(Math.min(...l.map((k) => k[1]))), high: whole(high), sky: rain >= 1 ? worst[4] : mid[4], rain, good: rain < 0.5 && high >= 14 && high < 34 && light.every((k) => k[3] < 38) };
  });
  return { temp: whole(temp), feels: whole(feelsLike(temp, mix(2), mix(3))), sky: a[4], night: a[5], wind: whole(mix(3)), humidity: whole(mix(2)), low: whole(Math.min(...day)), high: whole(Math.max(...day)), slots, days, at, by };
}

/** A terra que vem escrita no sítio de um encontro: «Rua do Anjo, Braga» fica em Braga. Só as que conhecemos, para não adivinhar. */
export function townIn(place: string) {
  for (const part of place.split(/[,;()–-]/).reverse()) { const f = fold(part).replace(/^[\d\s-]+/, '').trim(), hit = f && TERRAS.filter(({ name }) => f === fold(name) || f.endsWith(` ${fold(name)}`)).sort((a, b) => b.name.length - a.name.length)[0]; if (hit) return hit.name; }
  return;
}

// ---------- pedir ----------
export interface Options { get?: (url: string, init: RequestInit) => Promise<Response>; /** Só no servidor: quem pede, como a MET Norway quer saber. */ agent?: string; /** Onde guardar entre visitas. */ keep?: { get(): string; set(v: string): void } }
export function forecaster({ get = (u, i) => fetch(u, i), agent, keep }: Options = {}) {
  const spots = new Map<string, Spot>(), skies = new Map<string, Series>(), busy = new Map<string, Promise<unknown>>(), rest = new Map<string, number>();
  const misses = new Map<string, { until: number; lost: boolean }>();
  try { const old = JSON.parse(keep?.get() || '{}') as { spots?: [string, Spot][]; skies?: [string, Series][] }; old.spots?.forEach(([k, v]) => spots.set(k, v)); old.skies?.forEach(([k, v]) => skies.set(k, v)); } catch { /* guardado por outra versão: começa-se de novo */ }
  const remember = <V>(m: Map<string, V>, k: string, v: V) => { m.delete(k); m.set(k, v); if (m.size > 2000) m.delete(m.keys().next().value!); };
  const put = <V>(m: Map<string, V>, k: string, v: V) => {
    remember(m, k, v);
    // A persistência é opcional: uma quota esgotada não invalida a previsão em memória.
    try { keep?.set(JSON.stringify({ spots: [...spots].slice(-6), skies: [...skies].slice(-4) })); } catch { /* continua em memória */ }
  };
  /** Muita gente da mesma terra ao mesmo tempo dá um só pedido. */
  const single = <T>(key: string, run: () => Promise<T>) => { let p = busy.get(key) as Promise<T> | undefined; if (!p) busy.set(key, p = run().finally(() => busy.delete(key))); return p; };
  const ask = async (url: string, more: Record<string, string> = {}) => { const r = await get(url, { signal: AbortSignal.timeout(8000), headers: agent ? { 'user-agent': agent, ...more } : {} }); if (!r.ok && r.status !== 304) throw new Error(`tempo: ${r.status}`); return r; };
  const search = async (name: string) => ((await (await ask(`https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name, count: '30', language: 'pt' })}`)).json()) as { results?: Found[] }).results ?? [];

  async function find(city: string): Promise<Spot | null> {
    const { name, near: which } = parts(city); if (name.length < 2) return null;
    // «Santarém, Brasil» não é a nossa: quando a pessoa distingue, procura-se primeiro com a distinção.
    if (which) { const hit = choose(name, await search(`${name}, ${which}`)); if (hit) return hit; }
    return local(name) ?? choose(ALSO[fold(name)] ?? name, await search(ALSO[fold(name)] ?? name));
  }
  async function load(key: string, { lat, lng }: Spot, now: number): Promise<Series | undefined> {
    const old = skies.get(key); if ((rest.get(key) ?? 0) > now) return old;
    try {
      const r = await ask(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat}&lon=${lng}`, old?.mod ? { 'if-modified-since': old.mod } : {}), mod = r.headers.get('last-modified'), fresh = Date.parse(r.headers.get('expires') ?? '');
      // O serviço diz até quando valem os dados. Uns minutos ao acaso por cima, para os pedidos não caírem todos ao mesmo tempo.
      const until = Math.min(Math.max(fresh || 0, now + 10 * MIN), now + 2 * HOUR) + Math.random() * 3 * MIN;
      const s: Series = r.status === 304 && old ? { ...old, until } : { steps: sane(fromMet(await r.json() as Met), now), at: now, until, by: 'MET Norway', ...(agent && mod && { mod }) }; put(skies, key, s); return s;
    } catch { /* segue para a segunda fonte */ }
    try {
      const j = await (await ask(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,weather_code,is_day&timeformat=unixtime&forecast_days=9`)).json() as Om;
      const s: Series = { steps: sane(fromOm(j), now), at: now, until: now + 30 * MIN, by: 'Open-Meteo' }; put(skies, key, s); return s;
    } catch { rest.set(key, now + 5 * MIN); if (rest.size > 2000) rest.clear(); return old; }
  }
  /** Nada quando não se conseguiu saber: quem mostra, não mostra. */
  return async (home: string, now: number, on?: { at: number; place: string }): Promise<Weather | Lost | undefined> => {
    const city = (on && townIn(on.place)) ?? home; if (!city) return;
    const id = fold(city).trim(); let entry:Awaited<ReturnType<typeof canonicalWeatherCity>>;
    try { entry=await canonicalWeatherCity(city); } catch { return; /* catálogo indisponível: não enviar texto a terceiros */ }
    const said = entry?.name ?? (weatherCityName(city) || city); let spot = entry ? {name:`${entry.name}, Portugal`,lat:entry.lat,lng:entry.lng} : spots.get(id);
    if (!spot) {
      const miss = misses.get(id);
      if (miss && miss.until > now) return miss.lost ? { city: said, lost: true } : undefined;
      // Falha transitória não significa que a terra não existe. Ambas expiram;
      // a primeira pausa curta protege o fornecedor sem bloquear outras terras.
      let found: Spot | null;
      try { found = await single(`onde:${id}`, () => find(city)); }
      catch { remember(misses, id, { until: now + 5 * MIN, lost: false }); return; }
      if (!found) { remember(misses, id, { until: now + 30 * MIN, lost: true }); return { city: said, lost: true }; }
      misses.delete(id); spot = found; put(spots, id, spot);
    }
    const key = `${spot.lat},${spot.lng}`, had = skies.get(key), due = !had || had.until < now, next = due ? single(key, () => load(key, spot, now)) : undefined;
    // O que já se sabe mostra-se logo e atualiza-se por trás. Só se espera quando já passou tempo de mais.
    const s = had && had.until > now - 2 * HOUR ? had : await next, v = s && view(s, now), k = on && s?.steps.reduce((p, q) => (Math.abs(q[0] - on.at) < Math.abs(p[0] - on.at) ? q : p)), near = k && Math.abs(k[0] - on.at) <= 3 * HOUR; return v && { city: said, place: spot.name, ...v, ...(near && { hour: { at: k[0], temp: Math.round(k[1]) + 0, sky: k[4], night: k[5], rain: k[6] } }) };
  };
}
