import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Select } from './kit';
import { BirthDay, inWords, readDay, When } from './When';

beforeEach(() => { vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); });
afterEach(cleanup);
const files = import.meta.glob('../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
/** No telemóvel, tudo isto abre um menu do sistema em vez de um do Largo. */
const NATIVE = [/<select[\s>]/, /<datalist[\s>]/, /type=["'{]+(?:date|time|datetime-local|month|week|color)["'}]/, /navigator\.share\b/, /(?:window\.|[^.\w])(?:alert|confirm)\(/, /<(?:video|audio)[^>]*\scontrols/];
it('nenhuma página usa listas, calendários, cores, partilha ou avisos do sistema', () => {
  const found = Object.entries(files).filter(([f]) => !f.includes('.test.')).flatMap(([f, text]) => NATIVE.filter((r) => r.test(text.replace(/^\s*(?:\/\/|\/?\*).*$|\/\*\*.*?\*\//gm, ''))).map((r) => `${f}: ${r}`));
  expect(Object.keys(files).length).toBeGreaterThan(100); expect(found).toEqual([]);
});
it('a lista abre-se no site, marca o que está escolhido e só avisa quando se muda', async () => {
  const change = vi.fn(); render(<Select label="Ordem" value="a" options={[['a', 'Mais recentes'], ['b', 'Mais antigas']]} onChange={change} />);
  const field = screen.getByRole('combobox', { name: 'Ordem' }); expect(field.textContent).toBe('Mais recentes'); fireEvent.click(field);
  expect((await screen.findByRole('option', { name: 'Mais recentes', hidden: true })).getAttribute('aria-selected')).toBe('true');
  fireEvent.click(screen.getByRole('option', { name: 'Mais antigas', hidden: true })); expect(change).toHaveBeenCalledExactlyOnceWith('b');
});
it('diz as datas por palavras e só mostra o ano quando não é este', () => {
  const now = new Date(2026, 11, 26); expect(inWords('2026-12-28T21:30', now)).toBe('28 de dezembro, 21:30'); expect(inWords('2027-01-02', now)).toBe('2 de janeiro de 2027'); expect(inWords('09:05', now)).toBe('09:05'); expect(inWords('', now)).toBe('');
});
it('no calendário, um dia fora do prazo não se escolhe', async () => {
  const pick = vi.fn(); render(<When kind="dia" label="Dia" value="2026-03-10" min="2026-03-05" max="2026-03-20" onChange={pick} />);
  fireEvent.click(screen.getByRole('button', { name: /^Dia: 10 de março/ })); const day = async (n: number) => (await screen.findByRole('button', { name: new RegExp(`, ${n} de março`), hidden: true })) as HTMLButtonElement;
  expect((await day(4)).disabled).toBe(true); expect((await day(21)).disabled).toBe(true); expect((await day(10)).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(await day(12)); expect(pick).toHaveBeenCalledExactlyOnceWith('2026-03-12');
});
it('na data com hora, só fica escolhida ao confirmar', async () => {
  const pick = vi.fn(); render(<When label="Quando" value="2026-03-10T21:30" onChange={pick} />); fireEvent.click(screen.getByRole('button', { name: /^Quando/ }));
  fireEvent.click(await screen.findByRole('button', { name: /, 14 de março/, hidden: true })); fireEvent.keyDown(screen.getByRole('spinbutton', { name: 'Horas', hidden: true }), { key: 'ArrowDown' }); expect(pick).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Escolher', hidden: true })); expect(pick).toHaveBeenCalledExactlyOnceWith('2026-03-14T22:30');
});
it('o dia em que se nasceu escreve-se só com algarismos', () => {
  const set = vi.fn(); render(<BirthDay label="Nascimento" value="" onChange={set} />); const field = screen.getByLabelText<HTMLInputElement>('Nascimento');
  fireEvent.change(field, { target: { value: '01051990' } }); expect(field.value).toBe('01/05/1990'); expect(set).toHaveBeenLastCalledWith('1990-05-01');
  fireEvent.change(field, { target: { value: '31/02/1990' } }); expect(set).toHaveBeenLastCalledWith(''); screen.getByText('Esse dia não existe no calendário.');
  expect(readDay('2990-01-01')).toBe('');
});
it('um campo em falta diz-se num balão do site, um de cada vez', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true })); const { startOwn } = await import('./native'); startOwn(); Element.prototype.scrollIntoView = () => {};
  render(<form><label>Nome<input required /></label><label>Terra<input required /></label><a data-ui-chrome href="#x">Ver</a><strong data-ui-chrome>Histórias</strong><p>Texto <a href="#conteudo">Ligação de conteúdo</a></p><img alt="Fotografia de conteúdo"/><textarea aria-label="Mensagem"/><div data-ui-chrome><div contentEditable="plaintext-only" suppressContentEditableWarning aria-label="Editar">Texto editável</div></div></form>);
  const [a, b] = screen.getAllByRole('textbox').slice(0,2) as HTMLInputElement[], fail = (el: Element) => fireEvent(el, new Event('invalid', { cancelable: true }));
  expect(fail(a!)).toBe(false); expect(fail(b!)).toBe(false); expect(screen.getAllByRole('alert', { hidden: true }).map((k) => k.textContent)).toEqual(['Falta preencheres isto.']); expect(document.activeElement).toBe(a);
  fireEvent.input(a!, { target: { value: 'Rita' } }); expect(screen.queryByRole('alert', { hidden: true })).toBeNull();
  // A mudança CSS não introduz cancelamento global de menus nem altera os gestos anteriores.
  expect(fireEvent.contextMenu(screen.getByRole('link',{name:'Ver'}))).toBe(false);
  expect(fireEvent.contextMenu(screen.getByText('Histórias'))).toBe(true);
  expect(fireEvent.contextMenu(screen.getByRole('link',{name:'Ligação de conteúdo'}))).toBe(false);
  expect(fireEvent.contextMenu(screen.getByRole('img',{name:'Fotografia de conteúdo'}))).toBe(false);
  expect(fireEvent.contextMenu(screen.getByText('Texto',{selector:'p'}))).toBe(true);
  expect(fireEvent.contextMenu(a!)).toBe(true);
  expect(fireEvent.contextMenu(screen.getByRole('textbox',{name:'Mensagem'}))).toBe(true);
  expect(fireEvent.contextMenu(screen.getByText('Texto editável'))).toBe(true);
  vi.stubGlobal('matchMedia',()=>({matches:false}));expect(fireEvent.contextMenu(screen.getByText('Histórias'))).toBe(true);
});
