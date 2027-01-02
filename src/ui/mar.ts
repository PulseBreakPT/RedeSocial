// A água no cimo do site. Uma folha de mar vista de cima, com a luz da hora a partir-se lá no fundo; mexe-se quando o rato passa, quando se toca e quando chega uma novidade.
// Desenha-se em metade do tamanho, a 30 imagens por segundo, e pára assim que não se vê. Sem folga ou com «Menos movimento» fica uma só imagem, parada.
import { still } from './motion';
import { ocupado, rich } from './motor/spring';

const DROPS = 6, LIFE = 2.6, SCALE = .5, STEP = 1000 / 31;
export interface Drop { x: number; y: number; at: number; amp: number }
/** Junta uma gota. Cabem poucas de cada vez: sai a mais antiga, e as que já se acalmaram. */
export const pour = (list: readonly Drop[], d: Drop): Drop[] => [...list.filter((k) => d.at - k.at < LIFE), d].slice(-DROPS);
/** «rgb(1, 2, 3)» ou «color(srgb .1 .2 .3)» em três números de 0 a 1. */
export const channels = (css: string): [number, number, number] => { const n = css.match(/[\d.]+(?:e-?\d+)?/g)?.slice(0, 3).map(Number) ?? [], k = css.startsWith('color(') ? 1 : 255; return [(n[0] ?? 0) / k, (n[1] ?? 0) / k, (n[2] ?? 0) / k]; };

const FRAG = `precision highp float;
uniform vec2 r;uniform float t,s,f;uniform vec3 a,b,l;uniform vec4 p[${DROPS}];
float fundo(vec2 u){vec2 q=mod(u*6.2832,6.2832)-250.,i=q;float c=1.;
for(int n=0;n<4;n++){float k=t*(1.-3.5/float(n+1));i=q+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x));c+=1./length(vec2(q.x/(sin(i.x+k)/.005),q.y/(cos(i.y+k)/.005)));}
c=1.17-pow(c/4.,1.4);return pow(abs(c),8.);}
void main(){vec2 x=vec2(gl_FragCoord.x,r.y-gl_FragCoord.y)/${SCALE.toFixed(1)};vec2 R=r/${SCALE.toFixed(1)};float g=x.y/R.y,w=0.;vec2 u=x;
for(int n=0;n<${DROPS};n++){vec4 d=p[n];if(d.w<=0.)continue;vec2 v=x-d.xy;float m=length(v)+.001,e=m-d.z*190.;float o=sin(e*.085)*exp(-abs(e)*.022)*exp(-d.z*1.5)*d.w;w+=o;u+=v/m*o*15.;}
u/=330.;u+=.11*vec2(sin(u.y*2.3+t*.16),cos(u.x*1.7-t*.13));
float z=.62+.38*sin(u.x*1.13+t*.09)*cos(u.y*1.9-u.x*.6),c=min(fundo(u),1.)*z;
vec3 k=mix(a,b,smoothstep(.0,.95,g+.05*sin(u.x*2.+t*.2)));
float q=exp(-pow(length((x-vec2(R.x*s,-30.))/vec2(R.x*.42+160.,R.y*.9)),2.)*1.7);
k=mix(k,l,q*.34*f);k=mix(k,l,clamp(c*f*(1.-g*.75)+w*.3,0.,.85));
gl_FragColor=vec4(k,1.);}`;
const VERT = 'attribute vec2 v;void main(){gl_Position=vec4(v,0.,1.);}';

/** Enche `host` de água. As cores são as dele: `color` o fundo, `background-color` a margem, `outline-color` a luz. */
export function sea(host: HTMLElement) {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) return;
  const build = (kind: number, text: string) => { const k = gl.createShader(kind)!; gl.shaderSource(k, text); gl.compileShader(k); return k; }, pen = gl.createProgram()!;
  gl.attachShader(pen, build(gl.VERTEX_SHADER, VERT)); gl.attachShader(pen, build(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pen); if (!gl.getProgramParameter(pen, gl.LINK_STATUS)) return;
  gl.useProgram(pen); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pen, 0, 'v'); gl.vertexAttribPointer(gl.getAttribLocation(pen, 'v'), 2, gl.FLOAT, false, 0, 0);
  const at = (n: string) => gl.getUniformLocation(pen, n), U = { r: at('r'), t: at('t'), s: at('s'), f: at('f'), a: at('a'), b: at('b'), l: at('l'), p: at('p') };
  /** Entre duas imagens não pede nada ao navegador: pedir já o punha a trabalhar. */
  let espera: ReturnType<typeof setTimeout> | undefined, drops: Drop[] = [], frame = 0,  last = 0, clock = 12, seen = true, over = 0, goal: number[] = [], now: number[] = [], force = 1, sun = .5;
  const tint = () => { const k = getComputedStyle(host); goal = [...channels(k.color), ...channels(k.backgroundColor), ...channels(k.outlineColor)]; if (!now.length) now = [...goal]; force = parseFloat(k.getPropertyValue('--mar-f')) || 1; sun = (parseFloat(k.getPropertyValue('--luz-em')) || 50) / 100; };
  const draw = () => {
    now = now.map((v, i) => v + (goal[i]! - v) * .08); const t = performance.now() / 1000, p = new Float32Array(DROPS * 4); drops = drops.filter((d) => t - d.at < LIFE); drops.forEach((d, i) => p.set([d.x, d.y, t - d.at, d.amp], i * 4));
    gl.uniform2f(U.r, cv.width, cv.height); gl.uniform1f(U.t, clock * .42 + 23); gl.uniform1f(U.s, sun); gl.uniform1f(U.f, force); gl.uniform3f(U.a, now[0]!, now[1]!, now[2]!); gl.uniform3f(U.b, now[3]!, now[4]!, now[5]!); gl.uniform3f(U.l, now[6]!, now[7]!, now[8]!); gl.uniform4fv(U.p, p); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const calm = () => still() || !rich(), run = (ms: number) => { frame = 0; if (!seen || document.hidden) return; if (ocupado()) last = ms; else if (ms - last >= STEP) { clock += Math.min(.1, (ms - last) / 1000); last = ms; draw(); } if (!calm()) espera = setTimeout(() => { espera = undefined; frame = requestAnimationFrame(run); }, STEP - 12); };
  const wake = () => { if (calm()) { now = [...goal]; draw(); } if (!frame && !espera && seen && !calm()) { last = performance.now() - STEP; frame = requestAnimationFrame(run); } };
  const fit = () => { const w = Math.max(1, Math.round(host.clientWidth * SCALE)), h = Math.max(1, Math.round(host.clientHeight * SCALE)); if (cv.width === w && cv.height === h) return; cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); draw(); };
  const ripple = (x: number, y: number, amp = 1) => { if (calm()) return; drops = pour(drops, { x, y, at: performance.now() / 1000, amp }); wake(); };
  const spot = (e: PointerEvent) => { const r = host.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return x >= 0 && y >= 0 && x <= r.width && y <= r.height ? [x, y] as const : undefined; };
  const press = (e: PointerEvent) => { const k = spot(e); if (k && scrollY < host.clientHeight) ripple(...k); }, move = (e: PointerEvent) => { if (e.pointerType !== 'mouse' || e.timeStamp - over < 170 || Math.hypot(e.movementX, e.movementY) < 5) return; const k = spot(e); if (!k || !seen) return; over = e.timeStamp; ripple(...k, .3); };
  // Com a folha por cima já não há água à vista.
  const scrolled = () => { const is = scrollY < host.clientHeight || getComputedStyle(host).position !== 'fixed'; if (is !== seen) { seen = is; if (is) wake(); } }, quiet = { passive: true, capture: true } as const;
  const size = new ResizeObserver(fit), look = new MutationObserver(() => { tint(); wake(); }), gone = (e: Event) => { e.preventDefault(); stop(); };
  function stop() { cancelAnimationFrame(frame); clearTimeout(espera); size.disconnect(); look.disconnect(); removeEventListener('pointerdown', press, quiet); removeEventListener('pointermove', move, quiet); removeEventListener('scroll', scrolled, quiet); document.removeEventListener('visibilitychange', wake); cv.remove(); }
  tint(); host.append(cv); fit(); size.observe(host); look.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-hora', 'data-calmo', 'data-efeitos', 'data-leve'] });
  addEventListener('pointerdown', press, quiet); addEventListener('pointermove', move, quiet); addEventListener('scroll', scrolled, quiet); document.addEventListener('visibilitychange', wake); cv.addEventListener('webglcontextlost', gone); scrolled(); wake();
  return { ripple, stop: () => { stop(); gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
}
