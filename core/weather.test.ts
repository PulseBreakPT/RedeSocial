import { describe, expect, it, vi } from 'vitest';
import { TERRAS } from './terras';
import { choose, feelsLike, forecaster, parts, skyOf, type Found, type Weather } from './weather';

const T0 = Date.parse('2026-12-24T15:00:00Z'), HOUR = 36e5, MIN = 6e4;
/** Uma previsão da MET Norway com a temperatura a subir um grau por hora. */
const met = (from = T0, base = 10, code = 'fair_day', n = 60) => ({ properties: { timeseries: Array.from({ length: n }, (_, i) => ({ time: new Date(from + i * HOUR).toISOString(), data: { instant: { details: { air_temperature: base + i, relative_humidity: 60, wind_speed: 5 } }, next_1_hours: { summary: { symbol_code: code }, details: { precipitation_amount: i < 3 ? 0.2 : 0 } } } })) } });
const om = () => ({ hourly: { time: Array.from({ length: 60 }, (_, i) => T0 / 1000 + i * 3600), temperature_2m: Array(60).fill(7.6), relative_humidity_2m: Array(60).fill(80), wind_speed_10m: Array(60).fill(3), weather_code: Array(60).fill(61), is_day: Array(60).fill(0), precipitation: Array(60).fill(1) } });
const place = (name: string, country_code: string, population: number | undefined, feature_code = 'PPL', more: Partial<Found> = {}): Found => ({ name, country_code, feature_code, latitude: 1.234, longitude: 2.345, ...(population !== undefined && { population }), ...more });
type Answer = { status?: number; body?: unknown; headers?: Record<string, string> } | Error;
const world = (answer: (url: URL, n: number) => Answer) => { const asked: { url: URL; init: RequestInit }[] = []; return { asked, get: vi.fn(async (u: string, init: RequestInit) => { const url = new URL(u); asked.push({ url, init }); const a = answer(url, asked.length); if (a instanceof Error) throw a; return new Response(a.status === 304 ? null : JSON.stringify(a.body ?? {}), { status: a.status ?? 200, headers: a.headers ?? {} }); }) }; };

describe('onde fica', () => {
  it('conhece os 308 concelhos, cada um uma vez e dentro de Portugal', () => {
    expect(TERRAS).toHaveLength(308); expect(new Set(TERRAS.map((k) => k.name)).size).toBe(308);
    for (const k of TERRAS) { expect(k.lat, k.name).toBeGreaterThan(32); expect(k.lat, k.name).toBeLessThan(42.2); expect(k.lng, k.name).toBeGreaterThan(-31.4); expect(k.lng, k.name).toBeLessThan(-6); }
  });
  it('percebe o que as pessoas escrevem', () => {
    expect(parts('Braga, Portugal')).toEqual({ name: 'Braga', near: '' }); expect(parts('Porto 🇵🇹')).toEqual({ name: 'Porto', near: '' }); expect(parts('Santarém (Brasil)')).toEqual({ name: 'Santarém', near: 'Brasil' });
    expect(parts('V. N. de Gaia').name).toBe('Vila Nova de Gaia'); expect(parts('Esch-sur-Alzette').name).toBe('Esch-sur-Alzette'); expect(parts('S. João da Madeira').name).toBe('São João da Madeira'); expect(parts('🌊').name).toBe('');
  });
  it('escolhe a terra que quase de certeza se quis dizer', () => {
    expect(choose('Benfica', [place('Benfica', 'AO', 191828), place('Benfica', 'PT', 36985, 'PPL', { country: 'Portugal' })])?.name).toBe('Benfica, Portugal');
    expect(choose('Sevilha', [place('Sevilha', 'ES', 686741, 'PPLA', { country: 'Espanha' }), place('Sevilha', 'PT', undefined)])?.name).toBe('Sevilha, Espanha');
    expect(choose('London', [place('Londres', 'GB', 8961989, 'PPLC'), place('London', 'CA', 422324)])?.name).toBe('Londres');
    expect(choose('Sion', [place('Sion', 'FR', 85), place('Sion', 'CH', 27000, 'PPLA', { country: 'Suíça' })])?.name).toBe('Sion, Suíça');
    expect(choose('Orléans', [place('Orleães', 'FR', 116344, 'PPLA'), place('Orléans', 'CA', 125937)])?.name).toBe('Orleães');
    expect(choose('Lião', [place('Liaocheng', 'CN', 1229768)])).toBeNull(); expect(choose('Frankfurt', [place('Frankfurt am Main', 'DE', 650000)])?.name).toBe('Frankfurt am Main');
  });
  it('não dá o tempo de um país inteiro, a não ser que a capital tenha o mesmo nome', () => {
    expect(choose('França', [place('Franca', 'BR', 365494), place('França', 'FR', 68720337, 'PCLI')])).toBeNull();
    expect(choose('Luxemburgo', [place('Luxemburgo', 'LU', 686970, 'PCLI', { latitude: 49.75 }), place('Luxemburgo', 'LU', 76684, 'PPLC', { latitude: 49.61 })])?.lat).toBe(49.61);
  });
});

describe('como está', () => {
  it('traduz os nomes e os códigos das duas fontes', () => {
    expect(['clearsky_night', 'partlycloudy_day', 'cloudy', 'fog', 'lightrainshowers_day', 'heavyrain', 'lightsleet', 'rainandthunder', 'nome novo'].map(skyOf)).toEqual(['limpo', 'poucas', 'nublado', 'nevoeiro', 'chuviscos', 'chuva', 'neve', 'trovoada', 'nublado']);
    expect([0, 2, 3, 45, 53, 63, 73, 81, 86, 95].map(skyOf)).toEqual(['limpo', 'poucas', 'nublado', 'nevoeiro', 'chuviscos', 'chuva', 'neve', 'chuva', 'neve', 'trovoada']);
  });
  it('o vento arrefece, a humidade aquece, e no meio sente-se o que está', () => {
    expect(feelsLike(0, 80, 30)).toBeCloseTo(-6.5, 1); expect(feelsLike(18, 90, 40)).toBe(18); expect(feelsLike(32, 70, 5)).toBeCloseTo(40.4, 0); expect(feelsLike(9.8, 50, 5)).toBeLessThanOrEqual(9.8);
  });
});

describe('previsão', () => {
  it('um concelho pede-se uma vez, sem perguntar onde fica nem dizer quem pergunta', async () => {
    const w = world(() => ({ body: met(), headers: { expires: new Date(T0 + 40 * MIN).toUTCString() } })), ask = forecaster({ get: w.get });
    const [a, b] = await Promise.all([ask('Lagos', T0 + 30 * MIN), ask('  lagos ', T0 + 30 * MIN)]) as [Weather, Weather]; await ask('Lagos', T0 + 39 * MIN);
    expect(w.asked).toHaveLength(1); expect(w.asked[0]!.url.host).toBe('api.met.no'); expect(w.asked[0]!.url.search).toBe('?lat=37.1&lon=-8.67'); expect(w.asked[0]!.init.headers).toEqual({});
    // Às 15h30, entre os 10° das 15h e os 11° das 16h.
    expect(a).toMatchObject({ city: 'Lagos', place: 'Lagos, Portugal', temp: 11, sky: 'poucas', night: false, wind: 18, humidity: 60, by: 'MET Norway' }); expect(b.temp).toBe(11);
    expect(a.low).toBe(11); expect(a.high).toBe(34); expect(a.slots).toHaveLength(8); expect(a.slots[0]).toMatchObject({ temp: 11, rain: 0.6 }); expect(a.slots[1]).toMatchObject({ at: T0 + 3 * HOUR, temp: 13, rain: 0 });
  });
  it('mostra o que tem e atualiza por trás quando já há dados novos', async () => {
    const w = world((_, n) => ({ body: met(T0, n === 1 ? 10 : 20), headers: { expires: new Date(T0 + 30 * MIN).toUTCString() } })), ask = forecaster({ get: w.get });
    await ask('Porto', T0); expect((await ask('Porto', T0 + HOUR) as Weather).temp).toBe(11); await new Promise((r) => setTimeout(r)); expect((await ask('Porto', T0 + HOUR + 1) as Weather).temp).toBe(21); expect(w.asked).toHaveLength(2);
  });
  it('no servidor diz quem é e não volta a descarregar o que não mudou', async () => {
    const w = world((_, n): Answer => (n === 1 ? { body: met(), headers: { 'last-modified': 'ontem' } } : { status: 304, headers: { expires: new Date(T0 + 5 * HOUR).toUTCString() } })), ask = forecaster({ get: w.get, agent: 'Largo/1.0 (+https://largo.test)' });
    await ask('Faro', T0); const later = await ask('Faro', T0 + 4 * HOUR) as Weather;
    expect(w.asked[1]!.init.headers).toEqual({ 'user-agent': 'Largo/1.0 (+https://largo.test)', 'if-modified-since': 'ontem' }); expect(later.temp).toBe(14);
  });
  it('se a primeira fonte falhar usa a segunda, e diz qual foi', async () => {
    const w = world((u) => (u.host === 'api.met.no' ? { status: 503 } : { body: om() })), a = await forecaster({ get: w.get })('Viseu', T0) as Weather;
    expect(a).toMatchObject({ temp: 8, sky: 'chuva', night: true, by: 'Open-Meteo' }); expect(a.slots[0]!.rain).toBe(3);
  });
  it('sem rede vale a última previsão; sem nenhuma não inventa e deixa descansar', async () => {
    let up = true; const w = world(() => (up ? { body: met() } : new Error('sem rede'))), ask = forecaster({ get: w.get });
    await ask('Évora', T0); up = false; expect((await ask('Évora', T0 + 6 * HOUR) as Weather).temp).toBe(16); expect(await ask('Évora', T0 + 60 * HOUR)).toBeUndefined();
    const n = w.asked.length; expect(await ask('Beja', T0)).toBeUndefined(); expect(await ask('Beja', T0 + MIN)).toBeUndefined(); expect(w.asked.length - n).toBe(2);
  });
  it('desconfia de respostas estragadas', async () => {
    for (const body of [{}, met(T0, 900), met(T0, 10, 'fair_day', 3), met(T0 - 100 * HOUR)]) expect(await forecaster({ get: world(() => ({ body })).get })('Guarda', T0)).toBeUndefined();
  });
  it('procura fora o que não é concelho, e avisa quando a terra não existe', async () => {
    const w = world((u) => (u.host.startsWith('geocoding') ? { body: u.searchParams.get('name')!.startsWith('Newark') ? { results: [place('Newark', 'US', 281944, 'PPLA2', { admin1: 'Nova Jersey', country: 'Estados Unidos' })] } : {} } : { body: met() })), ask = forecaster({ get: w.get });
    expect(await ask('Newark, NJ', T0)).toMatchObject({ city: 'Newark', place: 'Newark, Nova Jersey, Estados Unidos' }); expect(w.asked[1]!.url.search).toBe('?lat=1.23&lon=2.35');
    expect(await ask('Xpto qualquer', T0)).toEqual({ city: 'Xpto qualquer', lost: true }); const n = w.asked.length; await ask('Xpto qualquer', T0); expect(w.asked).toHaveLength(n);
  });
  it('guarda entre visitas e aguenta o que estiver estragado', async () => {
    let saved = '{estragado'; const keep = { get: () => saved, set: (v: string) => { saved = v; } }, w = world(() => ({ body: met() })); await forecaster({ get: w.get, keep })('Aveiro', T0); await forecaster({ get: w.get, keep })('Aveiro', T0 + MIN); expect(w.asked).toHaveLength(1);
  });
});

describe('recuperação da geocodificação e cache opcional', () => {
  it('pausa a geocodificação falhada sem marcar a terra como inexistente e recupera depois', async () => {
    let up = false;
    const w = world(u => u.host.startsWith('geocoding') ? up ? { body: { results: [place('Exemplópolis', 'FR', 5000)] } } : { status: 503 } : { body: met() });
    const ask = forecaster({ get: w.get });
    expect(await ask('Exemplópolis', T0)).toBeUndefined();
    expect(await ask('Exemplópolis', T0 + MIN)).toBeUndefined();
    expect(w.asked).toHaveLength(1);
    expect(await ask('Lagos', T0 + MIN)).toMatchObject({ city: 'Lagos', by: 'MET Norway' });
    up = true;
    expect(await ask('Exemplópolis', T0 + 5 * MIN)).toMatchObject({ city: 'Exemplópolis', by: 'MET Norway' });
    expect(w.asked).toHaveLength(4);
  });
  it('uma pesquisa sem resultado pode recuperar após o prazo da cache negativa', async () => {
    let found = false;
    const w = world(u => u.host.startsWith('geocoding') ? { body: { results: found ? [place('Exemplópolis', 'FR', 5000)] : [] } } : { body: met() });
    const ask = forecaster({ get: w.get });
    expect(await ask('Exemplópolis', T0)).toEqual({ city: 'Exemplópolis', lost: true });
    found = true;
    expect(await ask('Exemplópolis', T0 + MIN)).toEqual({ city: 'Exemplópolis', lost: true });
    expect(w.asked).toHaveLength(1);
    expect(await ask('Exemplópolis', T0 + 30 * MIN)).toMatchObject({ city: 'Exemplópolis', by: 'MET Norway' });
    expect(w.asked).toHaveLength(3);
  });
  it('cache de armazenamento indisponível não impede previsão nem lança fallback desnecessário', async () => {
    const w = world(() => ({ body: met() }));
    const keep = { get: () => { throw new Error('cache indisponível'); }, set: vi.fn(() => { throw new Error('quota'); }) };
    const ask = forecaster({ get: w.get, keep });
    expect(await ask('Lagos', T0)).toMatchObject({ city: 'Lagos', by: 'MET Norway' });
    expect(await ask('Lagos', T0 + MIN)).toMatchObject({ city: 'Lagos', by: 'MET Norway' });
    expect(w.asked).toHaveLength(1);
  });
});
