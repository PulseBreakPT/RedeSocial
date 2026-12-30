import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Help from './Help';

const originalScroll = Element.prototype.scrollIntoView;
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); Element.prototype.scrollIntoView = originalScroll; });
const open = (path: string) => {
  vi.stubGlobal('scrollTo', vi.fn());
  Element.prototype.scrollIntoView = vi.fn();
  return render(<MemoryRouter initialEntries={[path]}><Help /></MemoryRouter>);
};
describe('Ajuda sobre a metodologia de localidades', () => {
  it('abre a pergunta real por ligação direta e mostra fontes e autoria factual', () => {
    open('/ajuda#localidade-meteorologia');
    const answer = document.getElementById('localidade-meteorologia') as HTMLDetailsElement;
    expect(answer.open).toBe(true);
    expect(within(answer).getByText(/GeoNames/, { selector: 'a' }).getAttribute('href')).toBe('https://www.geonames.org/about.html');
    expect(within(answer).getByText(/MET Norway/, { selector: 'a' }).getAttribute('href')).toBe('https://api.met.no/weatherapi/locationforecast/2.0/documentation');
    expect(answer.textContent).toContain('Metodologia: Lusorae, 30 de dezembro de 2026');
    expect(answer.textContent).toContain('não é um censo oficial das cidades');
  });
  it('segue a ligação contextual sem bloquear a resposta quando há uma pesquisa ativa', async () => {
    open('/ajuda');
    fireEvent.change(screen.getByRole('searchbox', { name: /procurar na ajuda/i }), { target: { value: 'quem vê o que publico' } });
    const source = document.getElementById('quem-ve')!;
    expect(source).toBeTruthy();
    fireEvent.click(within(source).getByText(/como usamos a localidade na meteorologia/i));
    await waitFor(() => expect((document.getElementById('localidade-meteorologia') as HTMLDetailsElement | null)?.open).toBe(true));
    expect((screen.getByRole('searchbox', {name:/procurar na ajuda/i}) as HTMLInputElement).value).toBe('');
  });
});
