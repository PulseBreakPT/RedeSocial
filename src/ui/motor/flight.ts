// Nada aparece do nada: aquilo em que se carrega cresce até ser a página, e ao voltar a página encolhe para o sítio de onde saiu.
// Viajam três coisas, se existirem: a caixa inteira (`ficha`), a fotografia (`foto`) e a cara (`cara`).
import { still } from '../motion';

type Part = 'ficha' | 'foto' | 'cara';
/** O que levou a cada página, pela posição no histórico. */
interface Trip { path: string; photo?: string | undefined; card: boolean }
const trips = new Map<number, Trip>(), named = new Map<Part, HTMLElement>();
const here = () => (history.state as { idx?: number } | null)?.idx ?? 0, main = () => document.getElementById('conteudo'), quiet = () => still() || document.documentElement.dataset.rumo === 'nada';
let docked = false, was = here(), now: { trip: Trip; way: 'ida' | 'volta' } | undefined, late: ReturnType<typeof setTimeout> | undefined;

const seen = (el: Element | null | undefined, w = 72, h = 40) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width >= w && r.height >= h && r.bottom > 56 && r.top < innerHeight - 40; };
/** A publicação aberta já traz o nome `ficha` no estilo. Quando voa outra caixa, como uma publicação relacionada, ela cede-lho até ao fim. */
let ceded: HTMLElement[] = [];
const drop = (part?: Part) => { if (!part || part === 'ficha') { for (const x of ceded) x.style.viewTransitionName = ''; ceded = []; } for (const [k, el] of named) if (!part || k === part) { el.style.viewTransitionName = ''; named.delete(k); } };
/** Só pode haver um de cada: quem recebe o nome tira-o a quem o tinha. */
const name = (part: Part, el: HTMLElement | null | undefined) => {
  drop(part); if (!el) return; el.style.viewTransitionName = part; named.set(part, el);
  if (part === 'ficha') { ceded = [...document.querySelectorAll<HTMLElement>('[data-ficha]')].filter((x) => x !== el); for (const x of ceded) x.style.viewTransitionName = 'none'; }
};
const deep = (path: string) => path.slice(import.meta.env.BASE_URL.length - 1).split('/').filter(Boolean).length > 1;
const isPost = (path: string) => /\/p\/[^/]+$/.test(path);

/** A primeira fotografia grande e à vista dentro de `box`. As caras têm o seu próprio voo, e o fundo desfocado atrás de uma imagem não é ela. */
export const photoIn = (box: ParentNode, id?: string) => [...box.querySelectorAll<HTMLElement>(id ? `[data-foto="${CSS.escape(id)}"]` : 'img[data-foto]')].find((x) => !x.closest('[data-cara], .l-ecra, .t-luz') && seen(x, 72, 56));
/** O cartão ou a linha à volta da ligação, se tudo o que lá está abrir a mesma página. */
const around = (link: HTMLAnchorElement) => { const el = link.closest<HTMLElement>('article, li'); return el && seen(el, 120) && el.offsetHeight < innerHeight * 0.8 && [...el.querySelectorAll('a')].every((x) => x.pathname === link.pathname || !deep(x.pathname)) ? el : undefined; };
/** A caixa que cresce: a publicação inteira, ou a linha e o quadrado em que se carregou. Uma palavra no meio do texto não é uma caixa. */
export function boxOf(link: HTMLAnchorElement) {
  if (link.closest('nav, aside')) return; const el = (isPost(link.pathname) ? link.closest('article')?.firstElementChild ?? link : around(link) ?? link) as HTMLElement; return seen(el, 120) ? el : undefined;
}
const faceOf = (link: HTMLAnchorElement) => (/\/(perfil|grupos)\/[^/]+$/.test(link.pathname) ? link.querySelector<HTMLElement>('[data-cara]') : null);
/** Onde a caixa assenta na página aberta: a publicação, a conversa ou o topo dela. */
const pageOf = (host: Element) => [host.querySelector<HTMLElement>('[data-corpo] [data-ficha]'), host.querySelector<HTMLElement>('[data-pagina-conversa]'), host.querySelector<HTMLElement>(':scope > header'), host.querySelector<HTMLElement>('[data-corpo]')].find((x) => seen(x, 200));
const root = document.documentElement;
/** Com uma caixa ou uma fotografia a voar, a página à volta não desliza: seriam dois movimentos ao mesmo tempo. */
const start = (trip: Trip, way: 'ida' | 'volta') => { now = { trip, way }; root.toggleAttribute('data-voo', trip.card || !!trip.photo); docked = false; clearTimeout(late); late = setTimeout(() => { now = undefined; delete root.dataset.voo; drop(); document.querySelectorAll<HTMLElement>('[data-parada]').forEach((x) => { x.style.viewTransitionName = x.dataset.parada!; delete x.dataset.parada; }); }, 1200); };

/** Vai-se abrir `link`. */
export function leave(link: HTMLAnchorElement) {
  now = undefined; delete root.dataset.voo; drop(); const path = link.pathname, at = here() + 1; for (const k of trips.keys()) if (k >= at) trips.delete(k); if (path === location.pathname || !deep(path)) return;
  const photo = photoIn(link) ?? (isPost(path) ? photoIn(link.closest('article') ?? link) : undefined), face = faceOf(link), card = innerWidth > 640 || photo || isPost(path) ? boxOf(link) : undefined; /* No telemóvel, uma linha de uma lista não cresce até ser a página: a página chega de lado, como o dedo a levaria. */ if (!card && !photo && !face) return;
  const trip = { path, photo: photo?.dataset.foto, card: !!card }; trips.set(at, trip); if (quiet()) return;
  // Se já se estava numa página com cara, é a da pessoa em quem se carregou que viaja.
  if (face) document.querySelectorAll<HTMLElement>('[data-lead]').forEach((x) => { x.dataset.parada = x.style.viewTransitionName; x.style.viewTransitionName = 'none'; });
  name('ficha', card); name('foto', photo); name('cara', face); start(trip, 'ida');
}
/** Andou-se para trás: a página que ainda se vê prepara-se para encolher. */
export function back() {
  const trip = here() < was ? trips.get(was) : undefined; was = here(); now = undefined; delete root.dataset.voo; drop(); const host = main(); if (!trip || !host || quiet()) return;
  const page = trip.card ? pageOf(host) : undefined; name('ficha', page); name('foto', trip.photo ? photoIn(host, trip.photo) : undefined); start({ ...trip, card: !!page }, 'volta');
}
/** A página nova já está no sítio: o que viajou recebe o nome antes de se tirar a segunda imagem. */
export function arrive() {
  const moved = here() !== was; was = here(); const host = main(); if (!now || !host) return; const { trip, way } = now, gone = (part: Part) => { const el = named.get(part); return !el?.isConnected || !host.contains(el); };
  if (way === 'ida') {
    if (moved) drop(); else if (location.pathname !== trip.path) return;
    if (trip.card && gone('ficha')) name('ficha', pageOf(host)); if (trip.photo && gone('foto')) name('foto', photoIn(host, trip.photo)); return;
  }
  if (docked) return;
  const link = [...host.querySelectorAll<HTMLAnchorElement>('a[href]')].find((x) => x.pathname === trip.path && (boxOf(x) || faceOf(x) && seen(x, 24, 24))); if (!link) { if (trip.photo && gone('foto')) name('foto', photoIn(host, trip.photo)); return; } docked = true;
  if (trip.card) name('ficha', boxOf(link)); const face = faceOf(link); if (face && !host.querySelector('[data-lead]')) name('cara', face); if (trip.photo) name('foto', photoIn(isPost(trip.path) ? link.closest('article') ?? link : link, trip.photo) ?? photoIn(host, trip.photo));
}
