// O menu do site, líquido: nasce do botão em que se carrega, na mesma peça, e a forma cresce ou encolhe com o que tem dentro.
// Toca-se, ou arrasta-se com o dedo que o abriu e larga-se em cima do que se quer.
import { ArrowLeft, Check, ChevronDown, ChevronRight, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { fold } from '../../core/text';
import { t } from '../lib/i18n';
import { feel } from '../lib/touch';
import { Go, Icon } from './controls';
import { comEtiqueta, ETIQUETA, etiqueta, forma, lugar, type Caixa, type Onda, type Sitio } from './liquido-contas';
import type { Item, Items, Quick, Seat } from './Menu';
import { still, verte } from './motion';
import { escolheu, passagem } from './bloom';
import { ocupa, rich, rubber, tick } from './motor/spring';
import './liquido.css';

const some = (l: Items) => l.filter((i): i is Item => !!i);
/** O estado da forma: as medidas, as velocidades (`v…`), para onde vai (`g…`) e a superfície (o balanço, a inclinação, e o que o dedo puxa). */
type Corpo = Record<'a' | 'b' | 'h' | 'va' | 'vb' | 'vh' | 'ga' | 'gb' | 'gh' | 'l' | 'r' | 't' | 'vl' | 'vr' | 'vt' | 'gl' | 'gr' | 'gt' | 'o' | 'vo' | 'q' | 'vq' | 'pl' | 'vpl' | 'pr' | 'vpr' | 'pt' | 'vpt' | 'gpl' | 'gpr' | 'gpt' | 'u' | 'v' | 'raf', number> & { s: Sitio; /** Onde o conteúdo fica, com tudo aberto. */ fim: Caixa; tela: { c: CanvasRenderingContext2D; x: number; y: number; w: number; h: number } | undefined };
/** O menu da barra que se está a ir embora: se dela sair outro logo a seguir, é a mesma peça que muda de forma. */
let passa: { el: HTMLElement; k: { a: number; b: number; h: number }; lado: string; end: () => void } | undefined;
/** Enquanto houver um menu colado, a barra fica da cor dele. */
const juntas = new WeakMap<HTMLElement, number>(), junta = (el: HTMLElement | undefined, n: 1 | -1) => { if (!el) return; const now = (juntas.get(el) ?? 0) + n; juntas.set(el, now); el.toggleAttribute('data-junta', now > 0); };
/** Se o botão está na barra de baixo ou na tira do lado, a forma sai da barra toda. */
function barra(at: Seat): { el: HTMLElement; box: Caixa & { lado: 'cima' | 'direita' } } | undefined {
  const x = at.x + at.w / 2, y = at.y + at.h / 2; if (!at.w) return; for (const [q, lado] of [['[data-abas]', 'cima'], ['[data-tira]', 'direita']] as const) { const el = document.querySelector<HTMLElement>(q), r = el?.getBoundingClientRect(); if (el && r?.width && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return { el, box: { x: r.left, y: r.top, w: r.width, h: r.height, lado } }; }
}
const nivel = (i: Item) => (Array.isArray(i.more) ? some(i.more) : []);
export function Liquido({ at, label, items, quick, pick, pares, onClose }: { at: Seat; label: string; items: Items | (() => Items); quick?: Quick; /** Em vez de ações, uma lista de onde se escolhe uma coisa. */ pick?: boolean | undefined; /** Os ícones grandes vêm dois a dois, com o nome ao lado. */ pares?: boolean; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), tela = useRef<HTMLCanvasElement>(null), janela = useRef<HTMLDivElement>(null), janela2 = useRef<HTMLDivElement>(null), folha = useRef<HTMLDivElement>(null), caixa = useRef<HTMLDivElement>(null), realce = useRef<HTMLElement>(null), sombra = useRef<HTMLElement>(null), rows = useRef<HTMLDivElement>(null), nome = useRef<HTMLElement>(null), voltas = useRef<{ n: number; y: number }[]>([]), vem = useRef<{ dentro: boolean; y: number }>(undefined), colada = useRef(false), pingou = useRef(false), [agua] = useState(() => rich() && !still());
  const [antes] = useState(() => document.activeElement as HTMLElement | null), [first] = useState(() => some(typeof items === 'function' ? items() : items)), [deep, setDeep] = useState<Item[]>([]), up = deep.at(-1), list = up ? nivel(up) : first, caras = up ? [] : quick || [];
  const gente = list.filter((i) => i.cara), big = list.filter((i) => i.tile), tiles = big.length > 2 ? big : [], rest = [...list.filter((i) => !i.danger && !i.cara && !tiles.includes(i)), ...list.filter((i) => i.danger && !tiles.includes(i))];
  const [bar] = useState(() => barra(at)), topo = quick && quick.length && !at.w && !bar ? ETIQUETA : 0, largo = pick ? Math.max(at.w, 232) : caras.length || bar || list.some((i) => i.note) ? 320 : 264, [s, setS] = useState<Sitio>(() => lugar(at, { w: innerWidth, h: innerHeight }, largo, 320, bar?.box, topo)), [herda] = useState(() => (passa && passa.el === bar?.el ? passa : undefined));
  const m = useRef<Corpo>({ a: herda?.k.a ?? s.s0, b: herda?.k.b ?? s.s1, h: herda?.k.h ?? 0, l: 0, r: 0, t: 0, vl: 0, vr: 0, vt: 0, gl: 0, gr: 0, gt: 0, va: 0, vb: 0, vh: 0, ga: s.a, gb: s.b, gh: 0, raf: 0, s, fim: { x: 0, y: 0, w: 0, h: 0 }, tela: undefined, o: 0, vo: 0, q: 0, vq: 0, pl: 0, vpl: 0, pr: 0, vpr: 0, pt: 0, vpt: 0, gpl: 0, gpr: 0, gpt: 0, u: 0, v: 0 }), gone = useRef(false), done = useRef(false), typed = useRef({ text: '', at: 0 });
  /** A forma é pintada numa tela só dela, e tudo o resto anda com transformações: a página por baixo, o texto e os ícones não se voltam a pintar. Recortar o menu pela forma obrigava a pintá-lo inteiro em cada fotograma, e era isso que prendia. */
  /** Como está a superfície neste instante. */
  const pele = (k: Corpo): Onda => ({ l: k.pl - k.o * .45 - k.q, r: k.pr - k.o * .45 + k.q, t: k.pt + k.o, u: k.u || (k.a + k.b) / 2 + k.q * 6, v: k.v || k.h * .55 });
  /** Para onde vão, neste instante, as duas janelas, a folha e a sombra. */
  const sitios = (k: Corpo): [string, string, string, string] => {
    const { lado, linha } = k.s, de = lado === 'direita', onda = pele(k), h = Math.max(0, k.h), x = de ? linha : k.a, y = de ? k.a : lado === 'cima' ? linha - h : linha, w = de ? h : k.b - k.a, t = de ? k.b - k.a : h, f = k.fim;
    // Duas janelas, uma dentro da outra: a primeira tapa à esquerda e em cima, a segunda à direita e em baixo. O que está dentro vem agarrado ao canto de cima da forma: cada linha descobre-se pelo ícone, e nunca a meio de uma palavra.
    const e = Math.max(0, x - f.x), c = Math.max(0, y - f.y), r = Math.min(0, x + w - f.x - f.w), b = Math.min(0, y + t - f.y - f.h), vai = (n: number, v: number) => `translate(${n.toFixed(1)}px, ${v.toFixed(1)}px)`;
    // Onde a superfície entra para dentro, a janela entra com ela: nenhuma letra fica de fora da forma.
    const mete = (n: number) => Math.max(0, -n), [mc, md, mb, me] = de ? [mete(onda.l), mete(onda.t), mete(onda.r), 0] : lado === 'cima' ? [mete(onda.t), mete(onda.r), 0, mete(onda.l)] : [0, mete(onda.r), mete(onda.t), mete(onda.l)], e1 = e + me, c1 = c + mc, r1 = r - md, b1 = b - mb;
    // A sombra acompanha a forma: nunca se volta a desfocar.
    return [vai(e1, c1), vai(r1 - e1, b1 - c1), vai(e - r1, c - b1), `${vai(x - f.x, y - f.y)} scale(${Math.max(.01, w / (f.w || 1)).toFixed(4)}, ${Math.max(.01, t / (f.h || 1)).toFixed(4)})`];
  };
  const draw = () => {
    const k = m.current, { lado, linha } = k.s, onda = pele(k), d = k.t > .5 ? comEtiqueta(k.s, k.a, k.b, k.h, k.l, k.r, k.t, onda) : forma(k.s, k.a, k.b, k.h, false, onda);
    const g = k.tela; if (g) { const p = new Path2D(d); g.c.clearRect(g.x, g.y, g.w, g.h); g.c.fill(p); g.c.stroke(k.s.tipo === 'barra' ? new Path2D(forma(k.s, k.a, k.b, k.h, true, onda)) : p); }
    if (nome.current) { nome.current.style.opacity = k.t > .5 ? String(Math.min(1, k.t / ETIQUETA)) : '0'; if (k.t > .5) nome.current.style.transform = `translate(${((k.l + k.r) / 2).toFixed(1)}px, ${((lado === 'cima' ? linha - k.h : linha) - ETIQUETA).toFixed(1)}px) translateX(-50%)`; }
    const onde = sitios(k); [janela.current, janela2.current, folha.current, sombra.current].forEach((el, n) => { if (el) el.style.transform = onde[n]!; });
  };
  /** A tela tem só o tamanho por onde a forma vai passar. */
  const estende = () => {
    const k = m.current, el = tela.current; if (!el || typeof Path2D === 'undefined') return; const de = k.s.lado === 'direita', a = Math.min(k.a, k.ga, k.s.tipo === 'barra' ? k.ga : k.s.b0), b = Math.max(k.b, k.gb, k.s.tipo === 'barra' ? k.gb : k.s.b1), v = Math.max(k.h, k.gh), /* A forma é lisa: com dois pontos por ponto a margem já é fina, e pinta-se menos de metade do que com três. */ dpr = Math.min(2, devicePixelRatio || 1);
    const [x0, y0, x1, y1] = de ? [k.s.linha, a, k.s.linha + v, b] : k.s.lado === 'cima' ? [a, k.s.linha - v, b, k.s.linha + k.s.t] : [a, k.s.linha - k.s.t, b, k.s.linha + v], x = Math.floor((x0 - 56) * dpr) / dpr, y = Math.floor((y0 - 56) * dpr) / dpr, W = Math.ceil((x1 + 56 - x) * dpr), H = Math.ceil((y1 + 56 - y) * dpr);
    const c = el.getContext('2d'); if (!c) return; if (el.width !== W) el.width = W; if (el.height !== H) el.height = H; Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${W / dpr}px`, height: `${H / dpr}px` }); const cor = getComputedStyle(el); c.setTransform(dpr, 0, 0, dpr, -x * dpr, -y * dpr); c.fillStyle = cor.color; c.strokeStyle = cor.outlineColor; c.lineWidth = 1; k.tela = { c, x, y, w: W / dpr, h: H / dpr };
  };
  /** O painel sobe um pouco antes de alargar; é isso que lhe dá o pescoço. */
  const avanca = (k: Corpo, dt: number, fora: boolean): boolean => {
    const lim = (n: number, x: number) => Math.max(-x, Math.min(x, n));
    [k.h, k.vh] = tick(k.h, k.vh, k.gh, dt, fora ? { stiff: 620, damp: 50 } : { stiff: 330, damp: 31 }); [k.a, k.va] = tick(k.a, k.va, k.ga, dt, fora ? { stiff: 520, damp: 46 } : { stiff: 270, damp: 28 }); [k.b, k.vb] = tick(k.b, k.vb, k.gb, dt, fora ? { stiff: 520, damp: 46 } : { stiff: 270, damp: 28 });
    const mola = { stiff: 560, damp: 36 }; [k.l, k.vl] = tick(k.l, k.vl, k.gl, dt, mola); [k.r, k.vr] = tick(k.r, k.vr, k.gr, dt, mola); [k.t, k.vt] = tick(k.t, k.vt, k.gt, dt, mola);
    // A forma trava, mas a matéria ainda vem com balanço: o topo enche, abate uma vez e assenta, e os lados fazem o contrário.
    if (agua) { const bal = { stiff: 200, damp: 17 }, tira = { stiff: 320, damp: 25 }; [k.o, k.vo] = tick(k.o, k.vo, lim(k.vh * .008, 16), dt, bal); [k.q, k.vq] = tick(k.q, k.vq, lim((k.va + k.vb) * .003, 8), dt, bal); [k.pl, k.vpl] = tick(k.pl, k.vpl, k.gpl, dt, tira); [k.pr, k.vpr] = tick(k.pr, k.vpr, k.gpr, dt, tira); [k.pt, k.vpt] = tick(k.pt, k.vpt, k.gpt, dt, tira); }
    const quieta = Math.abs(k.o) + Math.abs(k.q) + Math.abs(k.gpl - k.pl) + Math.abs(k.gpr - k.pr) + Math.abs(k.gpt - k.pt) < .5 && Math.abs(k.vo) + Math.abs(k.vq) + Math.abs(k.vpl) + Math.abs(k.vpr) + Math.abs(k.vpt) < 12;
    if (!quieta || Math.abs(k.gl - k.l) + Math.abs(k.gr - k.r) + Math.abs(k.gt - k.t) >= .4 || Math.abs(k.gh - k.h) + Math.abs(k.ga - k.a) + Math.abs(k.gb - k.b) >= .4 || Math.abs(k.vh) + Math.abs(k.va) + Math.abs(k.vb) >= 8) return false;
    k.a = k.ga; k.b = k.gb; k.h = k.gh; k.l = k.gl; k.r = k.gr; k.t = k.gt; k.pl = k.gpl; k.pr = k.gpr; k.pt = k.gpt; if (!k.pl && !k.pr && !k.pt) k.u = k.v = 0; k.o = k.vo = k.q = k.vq = k.vpl = k.vpr = k.vpt = k.va = k.vb = k.vh = k.vl = k.vr = k.vt = 0; return true;
  };
  const run = () => {
    const k = m.current; if (still()) { k.l = k.gl; k.r = k.gr; k.t = k.gt; k.a = k.ga; k.b = k.gb; k.h = k.gh; draw(); return; } if (k.raf) return; let last = 0;
    const passo = (now: number) => {
      const dt = last ? Math.min(.05, Math.max(0, now - last) / 1000) : 1 / 60; last = now; ocupa();
      const fim = avanca(k, dt, gone.current); k.raf = 0; draw(); if (!fim) k.raf = requestAnimationFrame(passo);
    }; k.raf = requestAnimationFrame(passo);
  };
  /** O dedo perto de uma borda puxa-a para si, e um pouco para lá dela ainda a traz agarrada; mais longe, a película solta-se e volta com balanço. */
  const atrai = (p?: readonly [x: number, y: number]) => {
    const k = m.current; if (!agua || gone.current) return; const puxava = `${k.gpl} ${k.gpr} ${k.gpt}`; let { u: bicoU, v: bicoV } = k; k.gpl = k.gpr = k.gpt = 0; if (p) {
      const side = k.s.lado === 'direita', u = side ? p[1] : p[0], v = side ? p[0] - k.s.linha : k.s.lado === 'cima' ? k.s.linha - p[1] : p[1] - k.s.linha, forca = (d: number) => (d > 96 || d < -40 ? 0 : d > 0 ? 8 + rubber(d, 28) : 8 * (1 + d / 40)), dentro = (n: number, x: number) => n > -24 && n < x + 24;
      if (dentro(v, k.gh)) { k.gpl = forca(k.ga - u); k.gpr = forca(u - k.gb); } if (dentro(u - k.ga, k.gb - k.ga) && !k.gt) k.gpt = forca(v - k.gh); if (k.gpl || k.gpr) bicoV = v; if (k.gpt) bicoU = u;
    }
    // Longe das bordas não há nada a puxar: o que vai a caminho segue sem se lhe mexer.
    if (puxava === '0 0 0' && !k.gpl && !k.gpr && !k.gpt) return; k.u = bicoU; k.v = bicoV; run();
  };
  /** Um toque na superfície: abana-a a partir de onde está. */
  const abana = (o: number, q = 0) => { if (!agua) return; m.current.vo += o; m.current.vq += q; run(); };
  const k0 = () => { const k = m.current; k.gpl = k.gpr = k.gpt = 0; };
  const end = () => { if (done.current) return; done.current = true; if (passagem.menu?.end === end) passagem.menu = undefined; onClose(); };
  /** Se o que se escolheu abrir uma janela, é esta forma que se estica até ela. */
  const onde = () => { const k = m.current, w = k.b - k.a; return k.s.lado === 'direita' ? { x: k.s.linha, y: k.a, w: k.h, h: w } : { x: k.a, y: k.s.lado === 'cima' ? k.s.linha - k.h : k.s.linha, w, h: k.h }; };
  const solta = () => { if (colada.current) { colada.current = false; junta(bar?.el, -1); } };
  /** O que se escolheu sai do menu como uma gota azul e volta a entrar no botão de onde tudo nasceu. */
  const pinga = (row: HTMLElement) => {
    const host = box.current, r = row.getBoundingClientRect(); if (!host || !agua || still() || !r.width || !host.animate || row.closest('[data-caras]')) return; const g = document.createElement('i'), w = Math.min(28, at.w || 28), x = at.x + at.w / 2, y = at.w ? at.y + at.h / 2 : m.current.s.linha; g.className = 'lm-pinga'; g.setAttribute('aria-hidden', 'true'); host.append(g);
    const i = row.firstElementChild?.getBoundingClientRect() ?? r, l = Math.min(40, r.height); verte(g, [Math.min(i.left + i.width / 2, r.left + 24) - l / 2, i.top + i.height / 2 - l / 2, l, l], true); verte(g, [x - w / 2, y - w / 2, w, w], false, 300); g.animate([{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 1, offset: .75 }, { opacity: 0 }], 300); pingou.current = true;
  };
  const close = () => { if (gone.current) return; k0(); gone.current = true; const el = box.current, k = m.current; solta(); k.gt = 0; if (el) el.dataset.sai = ''; if (still() || !el?.showPopover) { el?.hidePopover?.(); return end(); } k.ga = k.s.s0; k.gb = k.s.s1; k.gh = 0; run(); setTimeout(() => { if (el.matches(':popover-open')) el.hidePopover(); end(); }, pingou.current ? 300 : 240); };
  const all = () => [...caixa.current!.querySelectorAll<HTMLElement>('.lm-nivel:not([data-vai]) :is(button, a)')];
  /** O que estava dentro sai para o lado enquanto o que chega entra pelo outro; a linha em que se carregou sobe e passa a ser o título. */
  const troca = (dentro: boolean, y = 0) => { vem.current = { dentro, y }; const old = rows.current, host = caixa.current; if (!old || !host?.animate || still()) return; const puxado = parseFloat(old.style.translate) || 0, g = old.cloneNode(true) as HTMLElement; g.dataset.vai = ''; g.setAttribute('aria-hidden', 'true'); g.inert = true; Object.assign(g.style, { top: `${8 - host.scrollTop}px`, width: `${old.offsetWidth}px` }); host.append(g); g.animate([{}, { opacity: 0, translate: `${puxado + (dentro ? -32 : 32)}px 0` }], { duration: 140, easing: 'cubic-bezier(.3,.3,.1,1)', fill: 'forwards' }).onfinish = () => { g.remove(); beiras(); }; };
  const dive = (i: Item): void => { if (typeof i.more === 'function') { void i.more().then((more) => { if (!gone.current && some(more).length) dive({ ...i, more }); }); return; } feel('toque'); const l = all(), n = l.indexOf(document.activeElement as HTMLElement), el = l.find((k) => k.dataset.nome === i.label) ?? l[n]; voltas.current.push({ n: el ? l.indexOf(el) : 0, y: caixa.current!.scrollTop }); troca(true, el ? el.getBoundingClientRect().top - caixa.current!.getBoundingClientRect().top - 8 : 0); abana(60, 150); setDeep([...deep, i]); }, back = () => { feel('toque'); abana(-60, -150); troca(false); setDeep(deep.slice(0, -1)); };
  /** O que se escolheu acende-se em azul enquanto a peça se recolhe. */
  const does = (i: Item | Exclude<Quick, false | undefined>[number], el?: HTMLElement) => { if (gone.current) return; if (el) lights(el); if (el) pinga(el); if (realce.current) realce.current.dataset.escolhi = ''; close(); if (!done.current) escolheu(at, { box: onde, end }); i.run?.(); };
  const beiras = () => { const c = caixa.current, r = rows.current; if (!c || !r) return; c.toggleAttribute('data-acima', c.scrollTop > 2); c.toggleAttribute('data-abaixo', c.scrollTop + parseFloat(c.style.height) < r.offsetHeight + 14); };
  const now = useRef({ close, back, deep }); now.current = { close, back, deep };
  /** A luz por baixo do que se aponta é uma só, e corre de linha em linha. */
  const vivo = useRef<HTMLElement>(undefined), lights = (el: HTMLElement | undefined, tap = false, p0?: readonly [x: number, y: number]) => {
    const p = realce.current, k = m.current; if (vivo.current === el || !p) return; delete vivo.current?.dataset.vivo; vivo.current = el; const cara = !!topo && !!el?.closest('[data-caras]'), tag = nome.current; if (cara && tag) { const r = el!.getBoundingClientRect(); tag.textContent = el!.getAttribute('aria-label'); const [l, d] = etiqueta(k.ga, k.gb, r.left + r.width / 2, tag.offsetWidth); if (k.t < 1) { k.l = l + (d - l) * .2; k.r = d - (d - l) * .2; } k.gl = l; k.gr = d; k.gt = ETIQUETA; run(); } else if (k.gt) { k.gt = 0; run(); }
    if (!el) { p.style.opacity = '0'; return; } el.dataset.vivo = ''; if (tap) feel('toque'); if (el.closest('[data-caras]')) { p.style.opacity = '0'; return; }
    const was = p.style.opacity === '1'; p.style.opacity = '1'; verte(p, [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight], !was);
    // A primeira luz nasce debaixo do dedo e enche a linha.
    if (!was && p0 && p.animate && !still()) { const r = el.getBoundingClientRect(), x = p0[0] - r.left, y = p0[1] - r.top, far = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y)) + 2; p.animate({ clipPath: [`circle(12px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 340, easing: 'cubic-bezier(.16,1,.3,1)' }); }
  };
  // Mede-se o que está dentro e a forma vai até lá. Trocar de nível muda só o tamanho: a peça é a mesma.
  useLayoutEffect(() => {
    const el = box.current!, k = m.current, c = caixa.current!; if (!el.matches(':popover-open')) el.showPopover?.(); if (!colada.current && bar) { colada.current = true; junta(bar.el, 1); } if (herda && passa === herda) { passa = undefined; herda.end(); }
    const side = s.lado === 'direita'; c.style.width = `${side ? s.max : s.b - s.a}px`; c.style.height = 'auto'; const alto = rows.current!.offsetHeight + 16, n = lugar(at, { w: innerWidth, h: innerHeight }, largo, alto, bar?.box, topo); if (bar || k.h) n.lado = s.lado; if (k.h && !bar) { n.linha = s.linha; n.max = s.max; }
    c.style.width = `${n.lado === 'direita' ? n.max : n.b - n.a}px`; const h = Math.min(rows.current!.offsetHeight + 16, n.lado === 'direita' ? innerHeight - 48 : n.max); c.style.height = `${h}px`; c.toggleAttribute('data-rola', rows.current!.offsetHeight + 16 > h + 1); const ida = vem.current, volta = ida && !ida.dentro ? voltas.current.pop() : undefined; c.scrollTop = volta?.y ?? 0; beiras();
    k.s = n; k.ga = n.a; k.gb = n.b; k.gh = n.lado === 'direita' ? n.max : h; const x = n.lado === 'direita' ? n.linha : n.a, y = n.lado === 'direita' ? n.a : n.lado === 'cima' ? n.linha - h : n.linha, w = n.lado === 'direita' ? n.max : n.b - n.a; Object.assign(janela.current!.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` }); k.fim = { x, y, w, h }; Object.assign(sombra.current!.style, { left: `${x + 3}px`, top: `${y + 3}px`, width: `${w - 6}px`, height: `${h - 6}px` }); setS(n); estende(); draw(); run();
    vivo.current = undefined; if (realce.current) realce.current.style.opacity = '0'; const on = pick && c.querySelector<HTMLElement>('[aria-selected=true]'); const l = all(); (on || l[volta?.n ?? 0])?.focus({ preventScroll: true });
    if (ida?.dentro && ida.y && !still()) l[0]?.animate?.([{ translate: `0 ${Math.min(ida.y, 24)}px` }, {}], { duration: 340, easing: 'cubic-bezier(.16,1,.3,1)' }); if (on) c.scrollTop = on.offsetTop - (h - on.offsetHeight) / 2;
  }, [deep.length]);
  useEffect(() => {
    const k = m.current, el = box.current!, before = antes;
    // O gesto de voltar atrás fecha o menu, e não a página.
    type Vigia = { oncancel: ((e: Event) => void) | null; onclose: (() => void) | null; destroy(): void }; const Make = (globalThis as { CloseWatcher?: new () => Vigia }).CloseWatcher; let vigia: Vigia | undefined; try { vigia = Make && new Make(); if (vigia) vigia.onclose = () => now.current.close(); } catch { /* fica a tecla Esc */ }
    return () => { cancelAnimationFrame(k.raf); k.raf = 0; vigia?.destroy(); solta(); if (passa?.k === k) passa = undefined; if (before?.isConnected && (el.contains(document.activeElement) || document.activeElement === document.body)) before.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    // Ouve-se na janela: o dedo que abriu o menu pode nunca ter chegado a tocar nele.
    let from: { id: number; x: number; y: number; moved: boolean; own: boolean; /** O dedo foi de lado, dentro de um segundo nível: é para recuar. */ recua?: number } | undefined; const nivel = (x: number, volta = false) => { const r = rows.current; if (!r) return; r.style.translate = x ? `${x}px 0` : ''; r.style.opacity = x ? String(1 - Math.min(.5, Math.abs(x) / 240)) : ''; if (volta && x === 0) r.animate?.([{ translate: `${rubber(from?.recua ?? 0, 120)}px 0` }, {}], { duration: 240, easing: 'cubic-bezier(.16,1,.3,1)' }); }; const inside = (e: Event) => e.target instanceof Node && !!caixa.current?.contains(e.target), mine = (e: Event) => e.target instanceof Node && !!box.current?.contains(e.target);
    // Ao toque, o dedo fica preso à linha onde começou: para saber se saiu, conta onde ele está.
    const dentro = (e: PointerEvent) => { const r = caixa.current!.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
    const row = (x: number, y: number) => document.elementFromPoint?.(x, y)?.closest<HTMLElement>('.lm-l, .lm-q') ?? undefined;
    // O gesto já decidiu tudo: o clique que o navegador manda a seguir não carrega noutra coisa, nem na página por baixo.
    const eat = () => { const stop = (k: Event) => { if (k.isTrusted) { k.preventDefault(); k.stopPropagation(); } }; addEventListener('click', stop, true); setTimeout(() => removeEventListener('click', stop, true), 320); };
    const down = (e: PointerEvent) => { if (!e.isPrimary || e.button) return; if (!mine(e)) return; e.stopPropagation(); from = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, own: true }; if (inside(e)) { lights(row(e.clientX, e.clientY), false, [e.clientX, e.clientY]); abana(-70); } atrai([e.clientX, e.clientY]); };
    const move = (e: PointerEvent) => {
      if (gone.current) return; if (e.pointerType === 'mouse' && !e.buttons) { atrai(mine(e) ? [e.clientX, e.clientY] : undefined); return lights(mine(e) ? row(e.clientX, e.clientY) : undefined, false, [e.clientX, e.clientY]); } if (!e.isPrimary) return;
      from ??= { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, own: false }; if (from.id !== e.pointerId) return; if (mine(e)) e.stopPropagation(); const dx = e.clientX - from.x, dy = e.clientY - from.y; if (from.recua !== undefined) { from.recua = Math.max(0, dx); nivel(rubber(from.recua, 120)); atrai([e.clientX, e.clientY]); return; }
      if (!from.moved) { if (from.own && e.pointerType === 'touch' && now.current.deep.length && inside(e) && dx > 14 && dx > Math.abs(dy) * 1.6) { from.moved = true; from.recua = dx; return lights(undefined); } if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < 12) return; from.moved = true; } lights(row(e.clientX, e.clientY), true, [e.clientX, e.clientY]); atrai([e.clientX, e.clientY]);
    };
    /** Tocar noutro sítio da barra, com um menu dela aberto, é já o passo seguinte: vai-se para lá, ou a peça muda para o outro menu. */
    const outro = (x: number, y: number) => {
      const el = bar?.el, to = el && document.elementsFromPoint?.(x, y).find((k) => el.contains(k) && k !== el)?.closest<HTMLElement>('button, a'), r = to?.getBoundingClientRect(), own = r && at.x + at.w / 2 >= r.left && at.x + at.w / 2 <= r.right && at.y + at.h / 2 >= r.top && at.y + at.h / 2 <= r.bottom;
      if (to && !own) passa = { el: el!, k: m.current, lado: s.lado, end }; now.current.close(); if (to && !own) to.click();
    };
    const lift = (e: PointerEvent) => {
      const f = from; if (f?.recua !== undefined && f.id === e.pointerId) { eat(); e.stopPropagation(); atrai(); if (f.recua > 64) now.current.back(); else nivel(0, true); from = undefined; return; } from = undefined; atrai(); if (gone.current || f && f.id !== e.pointerId) return;
      // O dedo que abriu o menu ainda está em cima do botão: levantá-lo não escolhe nada nem o fecha.
      if (!f || !f.own && !f.moved) return eat(); if (f.own) e.stopPropagation(); if (!f.moved) { if (mine(e) && !inside(e)) { eat(); outro(e.clientX, e.clientY); } return; }
      const el = row(e.clientX, e.clientY); eat(); if (el) el.click(); else if (f.own ? !dentro(e) : Math.hypot(e.clientX - f.x, e.clientY - f.y) > 40) now.current.close();
    };
    const drop = (e: PointerEvent) => { if (from?.id === e.pointerId) { if (from.recua !== undefined) nivel(0, true); from = undefined; lights(undefined); atrai(); } }, hold = (e: TouchEvent) => { if (e.cancelable && !(inside(e) && caixa.current?.hasAttribute('data-rola'))) e.preventDefault(); }, resize = () => now.current.close();
    addEventListener('pointerdown', down, true); addEventListener('pointermove', move, true); addEventListener('pointerup', lift, true); addEventListener('pointercancel', drop, true); addEventListener('touchmove', hold, { passive: false, capture: true }); addEventListener('resize', resize);
    return () => { removeEventListener('pointerdown', down, true); removeEventListener('pointermove', move, true); removeEventListener('pointerup', lift, true); removeEventListener('pointercancel', drop, true); removeEventListener('touchmove', hold, true); removeEventListener('resize', resize); };
  }, []);
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return deep.length ? back() : close(); }
    const l = all(), i = l.indexOf(document.activeElement as HTMLElement), fila = l[i]?.closest<HTMLElement>('.lm-grelha'), go = (k: number) => { e.preventDefault(); e.stopPropagation(); l[k]?.focus(); l[k]?.scrollIntoView?.({ block: 'nearest' }); };
    // Nas grelhas, para baixo e para cima salta-se de fila em fila.
    if (fila && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { const d = e.key === 'ArrowDown' ? 1 : -1, y = l[i]!.offsetTop, x = l[i]!.offsetLeft, next = l.filter((k) => (k.offsetTop - y) * d > 0), top = next.length ? (d > 0 ? next[0]! : next.at(-1)!).offsetTop : undefined, to = next.filter((k) => k.offsetTop === top).sort((p, q) => Math.abs(p.offsetLeft - x) - Math.abs(q.offsetLeft - x))[0]; if (to) return go(l.indexOf(to)); }
    if (e.key === 'ArrowRight' && !fila && l[i]?.getAttribute('aria-haspopup')) { e.preventDefault(); return l[i]!.click(); } if (e.key === 'ArrowLeft' && deep.length && !fila) { e.preventDefault(); return back(); }
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) return go((i + d + l.length) % l.length); if (e.key === 'Home') return go(0); if (e.key === 'End') return go(l.length - 1);
    // Escrever as primeiras letras leva à linha que começa assim.
    if (e.key.length > 1 || e.key === ' ' && !typed.current.text || e.ctrlKey || e.metaKey || e.altKey) return; const k = typed.current; k.text = e.timeStamp - k.at > 700 ? e.key : k.text + e.key; k.at = e.timeStamp; const n = l.findIndex((x) => fold(x.textContent ?? '').startsWith(fold(k.text))); if (n >= 0) go(n); else { e.preventDefault(); e.stopPropagation(); }
  };
  const role = pick ? 'option' : 'menuitem', bits = (i: Item) => ({ 'data-on': i.on ? '' : undefined, 'data-perigo': i.danger ? '' : undefined, onFocus: (e: { currentTarget: HTMLElement }) => { if (e.currentTarget.matches(':focus-visible')) lights(e.currentTarget); } }), say = (i: Item) => [!!i.n && i.n, i.note].filter(Boolean).join(' ');
  const part = (i: Item, className: string, inner: ReactNode, n: number, corta?: boolean) => { const all = { className, 'data-nome': i.label, ...bits(i), ...(corta && { 'data-corta': '' }) }, ground = { '--i': Math.min(n, 9) } as React.CSSProperties; return i.to ? <Go key={`${i.label}${n}`} to={i.to} role={role} {...all} aria-label={say(i) ? `${i.label}, ${say(i)}` : undefined} ground={ground} onClick={(e: React.MouseEvent<HTMLElement>) => { if (!gone.current) { lights(e.currentTarget); pinga(e.currentTarget); if (realce.current) realce.current.dataset.escolhi = ''; } close(); }}>{inner}</Go>
    : <button key={`${i.label}${n}`} type="button" role={role} {...all} style={ground} aria-label={i.n ? `${i.label}, ${say(i)}` : undefined} {...(pick && { 'aria-selected': !!i.on })} {...(i.more && { 'aria-haspopup': 'menu' as const, 'aria-expanded': false })} onClick={(e) => (i.more ? dive(i) : does(i, e.currentTarget))}>{inner}</button>; };
  const linha = (i: Item, n: number, prev?: Item) => { const v = nivel(i).find((k) => k.on)?.label; return part(i, 'lm-l', <>{i.rosto ?? (i.icon && <Icon as={i.icon} size={20} />)}<span>{i.label}{i.note && !i.n && <small>{i.note}</small>}</span>{v && !i.note && <em>{v}</em>}{!!i.n && <i className="lm-n">{Math.min(i.n, 99)}</i>}{i.on && <Check aria-hidden size={18} strokeWidth={2.4} className="lm-certo" />}{i.more && <ChevronRight aria-hidden size={18} className="lm-mais" />}</>, vez(n + 3), !!i.danger && n > 0 && !prev?.danger); };
  /** Uma lista que continua para lá da borda esbate-se aí. */
  const so = at.w <= 64, baixo = s.lado !== 'cima', vez = (n: number) => (baixo ? n : rest.length + 3 - n), chosen = pick ? first.find((i) => i.on)?.label : undefined, buraco = bar ? `path(evenodd, 'M0 0H${innerWidth}V${innerHeight}H0Z${furo(bar.box)}')` : undefined;
  return (
    <div ref={box} popover="manual" className="lm" data-herda={herda && ''} onKeyDown={key} onClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()}>
      <i aria-hidden className="lm-veu" style={{ clipPath: buraco }} /><i ref={sombra} aria-hidden className="lm-sombra" style={{ clipPath: bar ? bar.box.lado === 'cima' ? 'inset(-80px -80px 0)' : 'inset(-80px -80px -80px 0)' : undefined }} />
      <div className="lm-corpo">
        <canvas ref={tela} aria-hidden className="lm-forma" />
        {s.tipo === 'aba' && <button type="button" tabIndex={-1} aria-label={t('Fechar')} className="lm-aba" data-so={so || undefined} style={{ left: at.x, top: at.y, width: at.w, height: at.h }} onClick={close}>{!so && <span>{chosen ?? label}</span>}<Icon as={so ? X : ChevronDown} size={so ? 20 : 18} /></button>}
        {topo > 0 && <b ref={nome} aria-hidden className="lm-etiqueta" />}
        <div ref={janela} className="lm-janela"><div ref={janela2} className="lm-janela"><div ref={folha} className="lm-folha"><div ref={caixa} className="lm-caixa" onScroll={beiras} role={pick ? 'listbox' : 'menu'} aria-label={up?.label ?? label}>
          <div ref={rows} key={deep.length} className="lm-nivel" data-vem={vem.current ? vem.current.dentro ? 'dentro' : 'fora' : undefined} data-denso={rest.length + (tiles.length ? 2 : 0) > 8 || undefined}><i ref={realce} aria-hidden className="lm-realce" />
            {up && <button type="button" role="menuitem" className="lm-l lm-volta" aria-label={t('Voltar')} onClick={back}><Icon as={ArrowLeft} size={20} /><span>{up.label}</span></button>}
            {caras.length > 0 && <div role="group" aria-label={t('Reagir')} className="lm-grelha" data-caras>{caras.map((q) => <button key={q.label} type="button" role="menuitemradio" aria-checked={q.on} aria-label={q.label} className="lm-q" data-on={q.on ? '' : undefined} onClick={(e) => does(q, e.currentTarget)}><Icon as={q.icon} size={28} /></button>)}</div>}
            {pares && !up && linha(rest[0]!, 0)}
            {gente.length > 0 && <div role="group" aria-label={t('Estão por cá')} className="lm-grelha" data-gente>{gente.map((i) => part(i, 'lm-q', <>{i.rosto}<span>{i.label}</span></>, vez(1)))}</div>}
            {tiles.length > 0 && <div role="group" aria-label={pares ? t('Sítios') : t('Mais usadas')} className="lm-grelha" data-pares={pares || undefined}>{tiles.map((i) => part(i, 'lm-q', <>{i.icon && <Icon as={i.icon} size={22} filled={!!i.on} />}<span>{i.label}</span>{!!i.n && <i className="lm-n">{Math.min(i.n, 99)}</i>}</>, vez(2)))}</div>}
            {rest.slice(pares && !up ? 1 : 0).map((i, n) => linha(i, n, rest[pares && !up ? n : n - 1]))}
          </div>
        </div></div></div></div>
      </div>
    </div>
  );
}
/** O lugar da barra, que fica de fora do véu. */
const furo = ({ x, y, w, h, lado }: Caixa & { lado: string }) => { const r = lado === 'cima' ? h / 2 : 0; return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`; };
