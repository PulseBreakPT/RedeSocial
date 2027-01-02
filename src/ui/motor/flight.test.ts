import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('../motion', () => ({ still: () => false }));
const box = (w: number, top: number) => ({ width: w, height: w, top, bottom: top + w, left: 0, right: w, x: 0, y: top, toJSON() {} }) as DOMRect;
const photo = (id: string, w = 300, top = 200) => { const i = document.createElement('img'); i.dataset.foto = id; i.getBoundingClientRect = () => box(w, top); return i; };
const named = () => [...document.querySelectorAll<HTMLElement>('[data-foto]')].filter((x) => x.style.viewTransitionName === 'foto').map((x) => x.dataset.foto);
let m: typeof import('./flight'), main: HTMLElement, link: HTMLAnchorElement;
beforeEach(async () => { vi.resetModules(); history.replaceState({ idx: 0 }, '', '/'); document.body.innerHTML = '<main id="conteudo"></main>'; main = document.querySelector('main')!; link = document.createElement('a'); link.href = '/p/um'; m = await import('./flight'); });
afterEach(() => { document.body.innerHTML = ''; });

it('a mesma fotografia recebe o nome na página que se abre, e outra vez na grelha ao voltar', () => {
  link.append(photo('x')); main.append(photo('outra'), link); m.leave(link); expect(named()).toEqual(['x']);
  history.pushState({ idx: 1 }, '', '/p/um'); main.replaceChildren(photo('outra'), photo('x', 500, 80)); m.arrive(); expect(named()).toEqual(['x']); expect((main.lastChild as HTMLElement).style.viewTransitionName).toBe('foto');
  history.replaceState({ idx: 0 }, '', '/'); m.back(); expect(named()).toEqual(['x']); main.replaceChildren(photo('x'), photo('outra')); m.arrive(); expect(named()).toEqual(['x']); expect((main.firstChild as HTMLElement).style.viewTransitionName).toBe('foto');
});
it('nunca há duas com o mesmo nome, e o que é pequeno, está fora do ecrã ou é uma cara não voa', () => {
  const face = document.createElement('span'); face.dataset.cara = ''; face.append(photo('cara')); link.append(face, photo('selo', 40), photo('longe', 300, 5000)); main.append(link); m.leave(link); expect(named()).toEqual([]);
  link.append(photo('a'), photo('b')); m.leave(link); expect(named()).toEqual(['a']);
});
it('ao voltar, a página encolhe para o cartão de onde saiu', () => {
  const card = (href: string) => { const a = document.createElement('article'), box = document.createElement('div'), k = document.createElement('a'); k.href = href; box.getBoundingClientRect = () => box300; box.append(k); a.append(box); return a; }, box300 = box(300, 200);
  const one = card('/p/um'); main.append(card('/p/dois'), one); m.leave(one.querySelector('a')!); history.pushState({ idx: 1 }, '', '/p/um'); const top = document.createElement('header'); top.getBoundingClientRect = () => box300; main.replaceChildren(top); m.arrive();
  history.replaceState({ idx: 0 }, '', '/'); m.back(); main.replaceChildren(card('/p/dois'), card('/p/um')); m.arrive();
  expect([...main.querySelectorAll<HTMLElement>('article > div')].map((x) => x.style.viewTransitionName ?? '')).toEqual(['', 'ficha']);
});
it('uma linha cresce até ao topo da página de pessoa, a cara vai com ela, e as duas voltam', () => {
  const row = () => { const a = document.createElement('a'), face = document.createElement('span'); a.href = '/perfil/ana'; face.dataset.cara = ''; a.getBoundingClientRect = () => box(300, 200); face.getBoundingClientRect = () => box(48, 200); a.append(face); return a; };
  const page = () => { const h = document.createElement('header'); h.getBoundingClientRect = () => box(390, 60); return h; }, one = row(), vt = (el: Element | null) => (el as HTMLElement).style.viewTransitionName ?? '';
  main.append(one); m.leave(one); expect([vt(one), vt(one.firstElementChild)]).toEqual(['ficha', 'cara']);
  history.pushState({ idx: 1 }, '', '/perfil/ana'); const top = page(); main.replaceChildren(top); m.arrive(); expect(vt(top)).toBe('ficha'); expect(vt(one)).toBe('');
  history.replaceState({ idx: 0 }, '', '/'); m.back(); expect(vt(top)).toBe('ficha'); const again = row(); main.replaceChildren(again); m.arrive(); expect([vt(again), vt(again.firstElementChild), vt(top)]).toEqual(['ficha', 'cara', '']);
});
it('mudar de zona não faz crescer nada', () => { link.href = '/amigos'; link.getBoundingClientRect = () => box(300, 200); main.append(link); m.leave(link); expect(link.style.viewTransitionName ?? '').toBe(''); });
it('com uma publicação aberta, a que se abre a seguir fica com o nome só para ela', () => {
  const open = document.createElement('div'), a = document.createElement('article'), next = document.createElement('div'), k = document.createElement('a'); open.dataset.ficha = ''; k.href = '/p/dois'; next.getBoundingClientRect = () => box(300, 200); next.append(k); a.append(next); main.append(open, a);
  m.leave(k); expect([open.style.viewTransitionName, next.style.viewTransitionName]).toEqual(['none', 'ficha']);
  link.href = '/amigos'; m.leave(link); expect([open.style.viewTransitionName ?? '', next.style.viewTransitionName ?? '']).toEqual(['', '']);
});
