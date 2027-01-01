// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { clearToast, lastToast, toast } from '../ui/toast';
import { hush, watchLost } from './falhou';

let online = true, hora = Date.now();
const falha = () => window.dispatchEvent(new Event('vite:preloadError')), toca = () => document.body.click(), passa = (ms = 1000) => vi.advanceTimersByTime(ms);
beforeAll(() => watchLost());
beforeEach(() => { vi.useFakeTimers({ now: hora += 60_000 }); online = true; vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online); clearToast(); });
afterEach(() => { clearToast(); vi.useRealTimers(); vi.restoreAllMocks(); });

it('diz que não abriu o que a pessoa pediu e deixa recarregar', () => { toca(); falha(); passa(); expect(lastToast()).toMatchObject({ text: expect.stringContaining('Não deu para abrir isto'), action: { label: 'Recarregar' } }); });
it('cala-se com o que se ia buscar sem ninguém pedir', () => { falha(); passa(); expect(lastToast()).toBeUndefined(); });
it('sem rede, diz isso mesmo', () => { online = false; toca(); falha(); passa(); expect(lastToast()?.text).toContain('sem rede'); });
it('com rede, troca o aviso de falta de rede de quem pediu pelo verdadeiro', () => { toca(); falha(); toast('Estás sem rede. Tenta outra vez daqui a pouco.'); passa(); expect(lastToast()?.text).toContain('Recarrega'); });
it('não repete um aviso que já explica', () => { toca(); falha(); toast('Não deu para abrir o mapa.'); passa(); expect(lastToast()?.text).toBe('Não deu para abrir o mapa.'); });
it('quem tenta outra vez cala a primeira falha, mas não a segunda', () => { toca(); falha(); hush(); passa(500); expect(lastToast()).toBeUndefined(); falha(); passa(); expect(lastToast()?.text).toContain('Não deu'); });
